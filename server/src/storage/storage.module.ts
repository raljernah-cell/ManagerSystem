import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import { createHash, randomUUID } from 'crypto';
import { mkdir, readFile, unlink, writeFile } from 'fs/promises';
import { dirname, join } from 'path';
import { FileObject } from '@prisma/client';
import { config } from '../config';
import {
  AnyPermission,
  AuthUser,
  Ctx,
  CurrentUser,
  Public,
  RequestContext,
} from '../common/auth-context';
import { AuditService } from '../common/audit.service';
import { CrudConfig } from '../common/crud.service';
import {
  ARCHIVE_CONFIG,
  CORRESPONDENCE_CONFIG,
  EMPLOYEE_CONFIG,
  MEETING_CONFIG,
  QUALITY_RECORD_CONFIG,
  RISK_CONFIG,
  TASK_CONFIG,
} from '../common/crud-configs';
import { ScopeService } from '../common/scope.service';
import { PrismaService } from '../prisma/prisma.service';

interface EntityTarget {
  cfg: CrudConfig;
  /** Overrides the config's org columns when the scope columns differ (employees). */
  orgFields?: string[];
  /**
   * A child row (a task comment) inherits the scope of its parent record: the
   * attachment carries the child id, but visibility follows the parent.
   */
  parent?: { model: string; field: string };
}

/**
 * Entity types an attachment may point at. The owning CRUD config supplies both
 * the RBAC module and the scope columns, so a file inherits exactly the
 * visibility of the record it is attached to — module permission alone never
 * grants access to a record outside the caller's data scope.
 */
const ENTITY_TARGETS: Record<string, EntityTarget> = {
  task: { cfg: TASK_CONFIG },
  task_comment: { cfg: TASK_CONFIG, parent: { model: 'taskComment', field: 'taskId' } },
  correspondence: { cfg: CORRESPONDENCE_CONFIG },
  meeting: { cfg: MEETING_CONFIG },
  risk: { cfg: RISK_CONFIG },
  quality: { cfg: QUALITY_RECORD_CONFIG },
  archive: { cfg: ARCHIVE_CONFIG },
  employee: { cfg: EMPLOYEE_CONFIG, orgFields: ['orgEntityId'] },
};

/** Rendered in the browser; everything else is served as a download. */
const INLINE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'application/pdf']);

/**
 * Upload allowlist. HTML and SVG are excluded on purpose: the download route
 * serves bytes from the API origin, and an inline HTML/SVG file would run there.
 */
const ALLOWED_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
  'application/pdf',
  'text/plain',
  'text/csv',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/zip',
]);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface UploadedBlob {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

function extensionOf(name: string): string {
  const match = /\.[A-Za-z0-9]{1,8}$/.exec(name);
  return match ? match[0].toLowerCase() : '';
}

function toJson(file: FileObject) {
  return {
    id: file.id,
    originalName: file.originalName,
    mimeType: file.mimeType,
    sizeBytes: Number(file.sizeBytes),
    sha256: file.sha256,
    isConfidential: file.isConfidential,
    createdAt: file.createdAt,
    url: `/files/${file.id}`,
  };
}

@Injectable()
export class StorageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: ScopeService,
  ) {}

  async upload(ctx: RequestContext, file: UploadedBlob | undefined, isConfidential: boolean) {
    if (!file?.buffer?.length) {
      throw new BadRequestException({ code: 'FILE_REQUIRED', message: 'لم يصل أي ملف في الحقل file.' });
    }
    if (!ALLOWED_TYPES.has(file.mimetype)) {
      throw new BadRequestException({
        code: 'FILE_TYPE_NOT_ALLOWED',
        message: 'نوع الملف غير مدعوم للرفع.',
        field: 'file',
        allowedTypes: [...ALLOWED_TYPES],
      });
    }

    // Multipart filenames arrive latin1-decoded by busboy; re-read them as UTF-8
    // so an Arabic filename is stored (and downloaded) readable.
    const originalName = Buffer.from(file.originalname, 'latin1').toString('utf8');
    const sha256 = createHash('sha256').update(file.buffer).digest('hex');
    const now = new Date();
    const storageKey = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, '0')}/${randomUUID()}${extensionOf(originalName)}`;
    const target = join(config.storage.dir, storageKey);

    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, file.buffer);

    try {
      const row = await this.prisma.fileObject.create({
        data: {
          storageBucket: config.storage.bucket,
          storageKey,
          originalName: originalName.slice(0, 255) || 'ملف',
          mimeType: file.mimetype,
          sizeBytes: BigInt(file.size || file.buffer.length),
          sha256,
          uploadedByUserId: ctx.user.id,
          isConfidential,
        },
      });
      await this.audit.record(ctx, {
        module: 'files',
        action: 'CREATE',
        entityType: 'ملف',
        entityId: row.id,
        entityName: row.originalName,
        description: 'رفع ملف إلى مخزن النظام',
        changes: { mimeType: row.mimeType, sizeBytes: Number(row.sizeBytes), isConfidential },
      });
      return toJson(row);
    } catch (error) {
      await unlink(target).catch(() => undefined);
      throw error;
    }
  }

  /** The bytes of an uploaded file, with the download rules applied. */
  async read(user: AuthUser, id: string) {
    const file = await this.find(id);
    await this.assertCanView(user, file);
    return { file, bytes: await this.bytesOf(file) };
  }

  /** Public branding logo: the file configured in settings, nothing else. */
  async brandLogo() {
    const settings = await this.prisma.systemSettings.findUnique({
      where: { id: 1 },
      select: { logoFileId: true },
    });
    if (!settings?.logoFileId) return null;
    const file = await this.prisma.fileObject.findUnique({ where: { id: settings.logoFileId } });
    if (!file) return null;
    return { file, bytes: await this.bytesOf(file) };
  }

  async list(user: AuthUser, entityType?: string, entityId?: string) {
    const target = this.targetFor(entityType, entityId);
    const permission = user.permissions[target.cfg.moduleId];
    if (!user.isSystemAdmin && !permission?.canView) {
      throw new ForbiddenException({ code: 'PERMISSION_DENIED', message: 'لا تملك صلاحية عرض مرفقات هذا السجل' });
    }
    await this.assertInScope(user, target, entityId as string);

    const rows = await this.prisma.entityAttachment.findMany({
      where: { entityType: entityType as string, entityId },
      include: { file: true },
      orderBy: { createdAt: 'asc' },
    });
    const items = rows
      .filter((row) => user.isSystemAdmin || !row.file.isConfidential || permission?.canViewConf)
      .map((row) => ({ attachmentId: row.id, ...toJson(row.file) }));
    return { items, total: items.length };
  }

  async link(user: AuthUser, fileId: string, entityType?: string, entityId?: string) {
    const target = this.targetFor(entityType, entityId);
    if (!user.isSystemAdmin && !user.permissions[target.cfg.moduleId]?.canEdit) {
      throw new ForbiddenException({ code: 'PERMISSION_DENIED', message: 'لا تملك صلاحية إرفاق ملف بهذا السجل' });
    }
    const file = await this.find(fileId);
    await this.assertCanView(user, file);
    await this.assertInScope(user, target, entityId as string);

    const existing = await this.prisma.entityAttachment.findFirst({
      where: { fileId, entityType: entityType as string, entityId },
      select: { id: true },
    });
    const row = existing
      ? existing
      : await this.prisma.entityAttachment.create({
          data: { fileId, entityType: entityType as string, entityId: entityId as string },
          select: { id: true },
        });

    await this.audit.record(
      { user, ip: '', userAgent: 'file-attach' },
      {
        module: target.cfg.moduleId,
        action: 'UPDATE',
        entityType: 'مرفق',
        entityId: entityId as string,
        description: 'إرفاق ملف بسجل',
        changes: { fileId, entityType },
      },
    );
    return { attachmentId: row.id, fileId };
  }

  async unlink(user: AuthUser, fileId: string, entityType?: string, entityId?: string) {
    const target = this.targetFor(entityType, entityId);
    if (!user.isSystemAdmin && !user.permissions[target.cfg.moduleId]?.canEdit) {
      throw new ForbiddenException({ code: 'PERMISSION_DENIED', message: 'لا تملك صلاحية فصل ملف عن هذا السجل' });
    }
    await this.assertInScope(user, target, entityId as string);
    const removed = await this.prisma.entityAttachment.deleteMany({
      where: { fileId, entityType: entityType as string, entityId },
    });
    return { removed: removed.count };
  }

  async remove(user: AuthUser, id: string) {
    const file = await this.find(id);
    if (!user.isSystemAdmin && file.uploadedByUserId !== user.id) {
      throw new ForbiddenException({ code: 'PERMISSION_DENIED', message: 'لا تملك صلاحية حذف هذا الملف' });
    }
    const attachments = await this.prisma.entityAttachment.count({ where: { fileId: id } });
    if (attachments > 0) {
      throw new BadRequestException({
        code: 'FILE_IN_USE',
        message: 'الملف مرفق بسجل; افصله عن السجل قبل حذفه.',
        attachments,
      });
    }
    await this.prisma.fileObject.delete({ where: { id } });
    await unlink(join(config.storage.dir, file.storageKey)).catch(() => undefined);
    return { id, deleted: true };
  }

  private targetFor(entityType?: string, entityId?: string): EntityTarget {
    const target = entityType ? ENTITY_TARGETS[entityType] : undefined;
    if (!target) {
      throw new BadRequestException({
        code: 'INVALID_ENTITY_TYPE',
        message: `نوع السجل غير مدعوم للمرفقات. الأنواع المتاحة: ${Object.keys(ENTITY_TARGETS).join(', ')}`,
        field: 'entityType',
      });
    }
    if (!entityId || !UUID_PATTERN.test(entityId)) {
      throw new BadRequestException({ code: 'INVALID_ENTITY_ID', message: 'معرّف السجل غير صالح', field: 'entityId' });
    }
    return target;
  }

  /** A module permission is not enough: the record itself must be in scope. */
  private async assertInScope(user: AuthUser, target: EntityTarget, entityId: string): Promise<void> {
    if (await this.inScope(user, target, entityId)) return;
    throw new ForbiddenException({
      code: 'OUT_OF_SCOPE',
      message: 'السجل المطلوب خارج نطاق بياناتك',
      module: target.cfg.moduleId,
    });
  }

  private async inScope(user: AuthUser, target: EntityTarget, entityId: string): Promise<boolean> {
    if (user.isSystemAdmin) return true;

    let recordId = entityId;
    if (target.parent) {
      const parent = await (this.prisma as any)[target.parent.model].findUnique({
        where: { id: entityId },
        select: { [target.parent.field]: true },
      });
      if (!parent) return false;
      recordId = parent[target.parent.field];
    }

    const where = await this.scope.buildWhere(user, target.cfg.moduleId, {
      orgFields: target.orgFields ?? target.cfg.orgFields,
      assigneeField: target.cfg.assigneeField,
      creatorField: target.cfg.creatorField,
    });
    const row = await (this.prisma as any)[target.cfg.model].findFirst({
      where: { id: recordId, ...(target.cfg.softDelete ? { deletedAt: null } : {}), ...where },
      select: { id: true },
    });
    return Boolean(row);
  }

  private async find(id: string): Promise<FileObject> {
    if (!UUID_PATTERN.test(id)) {
      throw new BadRequestException({ code: 'INVALID_FILE_ID', message: 'معرّف الملف غير صالح', field: 'id' });
    }
    const file = await this.prisma.fileObject.findUnique({ where: { id } });
    if (!file) throw new NotFoundException({ code: 'FILE_NOT_FOUND', message: 'الملف غير موجود' });
    return file;
  }

  /**
   * A file is visible to its uploader, to a viewer of any record it is attached
   * to, and to system administrators. A confidential file additionally needs
   * `canViewConf` on that record's module.
   */
  private async assertCanView(user: AuthUser, file: FileObject): Promise<void> {
    if (user.isSystemAdmin) return;
    if (file.uploadedByUserId && file.uploadedByUserId === user.id) return;

    const links = await this.prisma.entityAttachment.findMany({
      where: { fileId: file.id },
      select: { entityType: true, entityId: true },
    });
    for (const link of links) {
      const target = ENTITY_TARGETS[link.entityType];
      if (!target) continue;
      const permission = user.permissions[target.cfg.moduleId];
      if (!permission?.canView) continue;
      if (file.isConfidential && !permission.canViewConf) continue;
      if (await this.inScope(user, target, link.entityId)) return;
    }
    throw new ForbiddenException({ code: 'FILE_FORBIDDEN', message: 'لا تملك صلاحية الوصول لهذا الملف' });
  }

  /**
   * Drops a file nothing points at any more (a replaced or removed logo). Any
   * remaining reference — an attachment, avatar, photo, signature — keeps it.
   */
  async discardUnreferenced(fileId: string): Promise<void> {
    const attachments = await this.prisma.entityAttachment.count({ where: { fileId } });
    if (attachments > 0) return;
    const file = await this.prisma.fileObject.findUnique({
      where: { id: fileId },
      select: { id: true, storageKey: true },
    });
    if (!file) return;
    try {
      await this.prisma.fileObject.delete({ where: { id: fileId } });
    } catch {
      return; // still referenced by a profile photo, avatar or signature
    }
    await unlink(join(config.storage.dir, file.storageKey)).catch(() => undefined);
  }

  private async bytesOf(file: FileObject): Promise<Buffer> {
    const bytes = await readFile(join(config.storage.dir, file.storageKey)).catch(() => null);
    if (!bytes) {
      throw new NotFoundException({ code: 'FILE_CONTENT_MISSING', message: 'محتوى الملف غير موجود على الخادم' });
    }
    return bytes;
  }
}

function sendFile(res: Response, file: FileObject, bytes: Buffer): void {
  const disposition = INLINE_TYPES.has(file.mimeType) ? 'inline' : 'attachment';
  res.setHeader('content-type', file.mimeType);
  res.setHeader('content-length', String(bytes.length));
  res.setHeader('content-disposition', `${disposition}; filename*=UTF-8''${encodeURIComponent(file.originalName)}`);
  res.setHeader('cache-control', 'private, max-age=300');
  res.end(bytes);
}

@Controller('files')
export class StorageController {
  constructor(private readonly storage: StorageService) {}

  /** Public so the signed-out login screen can show the facility logo. */
  @Public()
  @Get('branding/logo')
  async branding(@Res() res: Response): Promise<void> {
    const logo = await this.storage.brandLogo();
    if (!logo) throw new NotFoundException({ code: 'LOGO_NOT_SET', message: 'لا يوجد شعار محفوظ' });
    sendFile(res, logo.file, logo.bytes);
  }

  @Post()
  @AnyPermission(
    'tasks',
    'correspondence',
    'meetings',
    'risks',
    'quality',
    'archive',
    'employees',
    'system_settings',
  )
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: config.storage.maxUploadBytes } }))
  upload(
    @Ctx() ctx: RequestContext,
    @UploadedFile() file: UploadedBlob,
    @Body('isConfidential') isConfidential?: string,
  ) {
    return this.storage.upload(ctx, file, isConfidential === 'true' || isConfidential === '1');
  }

  @Get()
  list(
    @CurrentUser() user: AuthUser,
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
  ) {
    return this.storage.list(user, entityType, entityId);
  }

  @Get(':id')
  async download(@CurrentUser() user: AuthUser, @Param('id') id: string, @Res() res: Response): Promise<void> {
    const { file, bytes } = await this.storage.read(user, id);
    sendFile(res, file, bytes);
  }

  @Post(':id/link')
  link(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { entityType?: string; entityId?: string },
  ) {
    return this.storage.link(user, id, body?.entityType, body?.entityId);
  }

  @Delete(':id/link')
  unlink(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
  ) {
    return this.storage.unlink(user, id, entityType, entityId);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.storage.remove(user, id);
  }
}

@Module({
  controllers: [StorageController],
  providers: [StorageService],
  exports: [StorageService],
})
export class StorageModule {}
