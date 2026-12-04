import {
  BadRequestException,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  Patch,
  Body,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  Ctx,
  CrudModule,
  CurrentUser,
  AuthUser,
  RequestContext,
} from '../common/auth-context';
import { BaseCrudController } from '../common/crud.controller';
import { LOOKUP_CONFIG, ROOM_CONFIG } from '../common/crud-configs';
import { CrudService } from '../common/crud.service';
import { TASK_STATUS_PHASES, isTaskStatusPhase } from '../common/lookups';
import { AuditService } from '../common/audit.service';
import { ScopeService } from '../common/scope.service';
import { PrismaService } from '../prisma/prisma.service';
import { StorageModule, StorageService } from '../storage/storage.module';

const SETTINGS_FIELDS = [
  'facilityName',
  'facilityNameEn',
  'affiliatedEntity',
  'countryName',
  'primaryColor',
  'secondaryColor',
  'language',
  'isAnnouncementOn',
  'announcementText',
  'reportHrManagerName',
  'reportExecDirector',
  'logoFileId',
  'preferences',
] as const;

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly storage: StorageService,
  ) {}

  async get() {
    const settings = await this.prisma.systemSettings.findUnique({
      where: { id: 1 },
      include: { logoFile: true },
    });
    // Task lists are served by `GET /reference/lookups` only; returning a
    // second copy here let the two drift apart.
    const [riskStatuses, corrStatuses] = await Promise.all([
      this.prisma.lookupItem.findMany({ where: { domain: 'risk_status', isActive: true }, orderBy: { sortOrder: 'asc' } }),
      this.prisma.lookupItem.findMany({ where: { domain: 'corr_status', isActive: true }, orderBy: { sortOrder: 'asc' } }),
    ]);
    return { settings, lookups: { riskStatuses, corrStatuses } };
  }

  async update(ctx: RequestContext, body: Record<string, unknown>) {
    if (
      'preferences' in body &&
      body.preferences !== null &&
      (typeof body.preferences !== 'object' || Array.isArray(body.preferences))
    ) {
      throw new BadRequestException({
        code: 'INVALID_PREFERENCES',
        message: 'إعدادات الواجهة (preferences) يجب أن تكون كائن JSON.',
        field: 'preferences',
      });
    }
    const data: Record<string, unknown> = {};
    for (const field of SETTINGS_FIELDS) {
      if (field in body) data[field] = body[field];
    }
    if (!Object.keys(data).length) {
      throw new ForbiddenException({ code: 'EMPTY_PAYLOAD', message: 'لا توجد حقول صالحة للتعديل' });
    }
    const previousLogoId =
      'logoFileId' in body
        ? (await this.prisma.systemSettings.findUnique({ where: { id: 1 }, select: { logoFileId: true } }))?.logoFileId ??
          null
        : null;
    const settings = await this.prisma.systemSettings.upsert({
      where: { id: 1 },
      create: { id: 1, facilityName: String(body.facilityName ?? 'مستشفى'), ...data },
      update: data,
    });
    await this.audit.record(ctx, {
      module: 'setting_general',
      action: 'UPDATE',
      entityType: 'إعدادات النظام',
      entityId: '1',
      entityName: settings.facilityName,
      description: 'تحديث إعدادات الهوية العامة',
      changes: { fields: Object.keys(data) },
    });
    // A replaced or removed logo leaves its old file unreferenced; drop it then.
    if (previousLogoId && previousLogoId !== settings.logoFileId) {
      await this.storage.discardUnreferenced(previousLogoId);
    }
    return settings;
  }
}

@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  get(@CurrentUser() _user: AuthUser) {
    return this.settings.get();
  }

  @CrudModule('setting_general')
  @Patch()
  update(@Ctx() ctx: RequestContext, @Body() body: Record<string, unknown>) {
    return this.settings.update(ctx, body);
  }
}

/**
 * A task status may carry `metadata.phase`. Anything that is not a JSON object
 * could never hold a phase, and a phase outside `TASK_STATUS_PHASES` could not
 * be bucketed by the screens, so both are rejected before the write. A missing
 * phase (or an explicit `null`) means "no phase", which the settings tab shows.
 */
function assertStatusMetadata(domain: unknown, metadata: unknown): void {
  if (domain !== 'task_status' || metadata === undefined || metadata === null) return;
  if (typeof metadata !== 'object' || Array.isArray(metadata)) {
    throw new BadRequestException({
      code: 'INVALID_STATUS_METADATA',
      message: 'بيانات الحالة (metadata) يجب أن تكون كائن JSON يحمل الطور في الحقل phase.',
      field: 'metadata',
      expected: 'object',
      received: Array.isArray(metadata) ? 'array' : typeof metadata,
    });
  }
  const phase = (metadata as Record<string, unknown>).phase;
  if (phase === undefined || phase === null || isTaskStatusPhase(phase)) return;
  throw new BadRequestException({
    code: 'UNKNOWN_STATUS_PHASE',
    message: `الطور «${String(phase)}» غير معروف لحالات المهام. الأطوار المتاحة: ${TASK_STATUS_PHASES.join('، ')}.`,
    allowedPhases: TASK_STATUS_PHASES,
  });
}

@Injectable()
export class LookupsService extends CrudService {
  constructor(prisma: PrismaService, audit: AuditService, scope: ScopeService) {
    super(prisma, audit, scope, LOOKUP_CONFIG);
  }

  override async create(ctx: RequestContext, body: Record<string, unknown>, serverData: Record<string, any> = {}) {
    assertStatusMetadata(body?.domain, body?.metadata);
    return super.create(ctx, body, serverData);
  }

  /** `metadata` is replaced whole on update, so only a sent one is checked. */
  override async update(ctx: RequestContext, id: string, body: Record<string, unknown>) {
    if (body && 'metadata' in body) {
      const row = await this.prisma.lookupItem.findUnique({ where: { id }, select: { domain: true } });
      assertStatusMetadata(body.domain ?? row?.domain, body.metadata);
    }
    return super.update(ctx, id, body);
  }

  /** A lookup referenced by real records is disabled, not deleted. */
  override async remove(ctx: RequestContext, id: string) {
    try {
      return await super.remove(ctx, id);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new BadRequestException({
          code: 'LOOKUP_IN_USE',
          message: 'لا يمكن حذف هذا العنصر لأنه مستخدم في سجلات قائمة. عطّله بدل حذفه.',
        });
      }
      throw error;
    }
  }
}

@Injectable()
export class RoomsService extends CrudService {
  constructor(prisma: PrismaService, audit: AuditService, scope: ScopeService) {
    super(prisma, audit, scope, ROOM_CONFIG);
  }
}

@CrudModule('system_settings')
@Controller('lookups')
export class LookupsController extends BaseCrudController {
  constructor(service: LookupsService) {
    super(service);
  }
}

@CrudModule('setting_meetings')
@Controller('meeting-rooms')
export class RoomsController extends BaseCrudController {
  constructor(service: RoomsService) {
    super(service);
  }
}

@Module({
  imports: [StorageModule],
  controllers: [SettingsController, LookupsController, RoomsController],
  providers: [SettingsService, LookupsService, RoomsService],
  exports: [SettingsService],
})
export class SettingsModule {}
