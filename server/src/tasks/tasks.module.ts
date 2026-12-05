import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  AuthUser,
  Ctx,
  CrudModule,
  CurrentUser,
  RequestContext,
} from '../common/auth-context';
import { BaseCrudController } from '../common/crud.controller';
import { TASK_CONFIG } from '../common/crud-configs';
import { CrudService } from '../common/crud.service';
import { AuditService } from '../common/audit.service';
import { ScopeService } from '../common/scope.service';
import { NotificationsModule, NotificationsService } from '../notifications/notifications.module';
import { PrismaService } from '../prisma/prisma.service';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class TasksService extends CrudService {
  constructor(
    prisma: PrismaService,
    audit: AuditService,
    scope: ScopeService,
    private readonly notifications: NotificationsService,
  ) {
    super(prisma, audit, scope, TASK_CONFIG);
  }

  /** Alerts the assignee's login account, unless they assigned it to themselves. */
  private async notifyAssignment(
    ctx: RequestContext,
    task: { id: string; title?: string | null; assigneeEmployeeId?: string | null },
    isNew: boolean,
  ) {
    await this.notifications.notify({
      recipientEmployeeId: task.assigneeEmployeeId,
      actorUserId: ctx.user.id,
      title: isNew ? 'تكليف بمهمة جديدة' : 'تم إسناد مهمة إليك',
      body: `تم إسناد مهمة «${task.title ?? ''}» إليك من ${ctx.user.fullName}.`,
      module: 'tasks',
      entityId: task.id,
    });
  }

  /**
   * A task always has a status. The client may send one, otherwise the server
   * applies the "pending" lookup; a missing default is a clear 400, not a 500.
   */
  override async create(ctx: RequestContext, body: Record<string, unknown>) {
    const requested = typeof body?.statusId === 'string' ? body.statusId.trim() : '';

    if (requested) {
      const known = UUID_PATTERN.test(requested)
        ? await this.prisma.lookupItem.findFirst({ where: { id: requested, domain: 'task_status' }, select: { id: true } })
        : null;
      if (!known) {
        throw new BadRequestException({
          code: 'INVALID_TASK_STATUS',
          message: 'حالة المهمة غير معروفة: أرسل statusId صالحاً من قوائم المهام المرجعية.',
          field: 'statusId',
        });
      }
      const created = await super.create(ctx, body);
      await this.notifyAssignment(ctx, created, true);
      return created;
    }

    const fallback = await this.prisma.lookupItem.findFirst({
      where: { domain: 'task_status', code: 'pending', isActive: true },
      orderBy: { sortOrder: 'asc' },
      select: { id: true },
    });
    if (!fallback) {
      throw new BadRequestException({
        code: 'TASK_STATUS_REQUIRED',
        message: 'حقل statusId مطلوب: لا توجد حالة افتراضية "pending" في القوائم المرجعية.',
        field: 'statusId',
      });
    }
    const created = await super.create(ctx, { ...body, statusId: fallback.id });
    await this.notifyAssignment(ctx, created, true);
    return created;
  }

  /** A task reassigned to someone else alerts the new assignee only. */
  override async update(ctx: RequestContext, id: string, body: Record<string, unknown>) {
    const before = await this.findVisible(ctx, id);
    const updated = await super.update(ctx, id, body);
    if (updated.assigneeEmployeeId && updated.assigneeEmployeeId !== before.assigneeEmployeeId) {
      await this.notifyAssignment(ctx, updated, false);
    }
    return updated;
  }

  async addComment(ctx: RequestContext, taskId: string, body: string, attachmentFileIds: string[] = []) {
    await this.getOne(ctx, taskId);
    const text = String(body ?? '').trim();
    const fileIds = [...new Set(attachmentFileIds)].slice(0, 10);

    // Only files this user may already open can be attached: an id alone must
    // never publish someone else's upload to everyone who can see the task.
    if (fileIds.length) {
      const files = await this.prisma.fileObject.findMany({
        where: { id: { in: fileIds } },
        select: { id: true, uploadedByUserId: true },
      });
      if (files.length !== fileIds.length) {
        throw new BadRequestException({
          code: 'INVALID_ATTACHMENT',
          message: 'أحد ملفات التعليق غير موجود',
          field: 'attachmentFileIds',
        });
      }
      const foreign = files.find(
        (file) => !ctx.user.isSystemAdmin && file.uploadedByUserId !== ctx.user.id,
      );
      if (foreign) {
        throw new ForbiddenException({
          code: 'ATTACHMENT_FORBIDDEN',
          message: 'لا تملك صلاحية إرفاق ملف رفعه مستخدم آخر',
          field: 'attachmentFileIds',
        });
      }
    }

    const comment = await this.prisma.taskComment.create({
      data: { taskId, authorUserId: ctx.user.id, body: text.slice(0, 5000) },
      include: { author: { select: { id: true, fullName: true } } },
    });

    if (fileIds.length) {
      await this.prisma.entityAttachment.createMany({
        data: fileIds.map((fileId) => ({
          entityType: 'task_comment',
          entityId: comment.id,
          fileId,
        })),
      });
    }

    await this.audit.record(ctx, {
      module: 'tasks',
      action: 'UPDATE',
      entityType: 'تعليق مهمة',
      entityId: comment.id,
      entityName: 'تعليق',
      description: 'إضافة تعليق على مهمة',
      changes: { attachments: fileIds.length },
    });
    return comment;
  }

  async addSubtask(ctx: RequestContext, taskId: string, title: string) {
    await this.getOne(ctx, taskId);
    const clean = String(title ?? '').trim();
    if (!clean) throw new BadRequestException({ code: 'INVALID_BODY', message: 'عنوان المهمة الفرعية مطلوب' });
    const subtask = await this.prisma.subTask.create({
      data: { taskId, title: clean.slice(0, 300), sortOrder: 0 },
    });
    await this.audit.record(ctx, {
      module: 'tasks',
      action: 'UPDATE',
      entityType: 'مهمة فرعية',
      entityId: subtask.id,
      entityName: subtask.title,
      description: 'إضافة مهمة فرعية',
    });
    return subtask;
  }

  async setSubtask(ctx: RequestContext, taskId: string, subtaskId: string, isCompleted: boolean) {
    await this.getOne(ctx, taskId);
    const subtask = await this.prisma.subTask.findFirst({ where: { id: subtaskId, taskId } });
    if (!subtask) throw new BadRequestException({ code: 'NOT_FOUND', message: 'المهمة الفرعية غير موجودة' });
    const updated = await this.prisma.subTask.update({
      where: { id: subtaskId },
      data: { isCompleted: Boolean(isCompleted) },
    });
    await this.audit.record(ctx, {
      module: 'tasks',
      action: 'UPDATE',
      entityType: 'مهمة فرعية',
      entityId: subtaskId,
      entityName: updated.title,
      description: isCompleted ? 'إنجاز مهمة فرعية' : 'إعادة فتح مهمة فرعية',
    });
    return updated;
  }
}

@CrudModule('tasks')
@Controller('tasks')
export class TasksController extends BaseCrudController {
  constructor(private readonly tasks: TasksService) {
    super(tasks);
  }

  @Get(':id/comments')
  async comments(@Ctx() ctx: RequestContext, @Param('id') id: string) {
    await this.tasks.getOne(ctx, id);
    const items = await this.tasks['prisma'].taskComment.findMany({
      where: { taskId: id },
      orderBy: { createdAt: 'asc' },
      include: { author: { select: { id: true, fullName: true } } },
    });

    // Comment files are generic attachments, not a relation of the comment row.
    const links = await this.tasks['prisma'].entityAttachment.findMany({
      where: { entityType: 'task_comment', entityId: { in: items.map((item) => item.id) } },
      include: { file: true },
      orderBy: { createdAt: 'asc' },
    });
    const attachmentsByComment = new Map<string, unknown[]>();
    for (const link of links) {
      const list = attachmentsByComment.get(link.entityId) ?? [];
      list.push({
        attachmentId: link.id,
        id: link.file.id,
        originalName: link.file.originalName,
        mimeType: link.file.mimeType,
        sizeBytes: Number(link.file.sizeBytes),
        isConfidential: link.file.isConfidential,
        createdAt: link.file.createdAt,
        url: `/files/${link.file.id}`,
      });
      attachmentsByComment.set(link.entityId, list);
    }

    const withAttachments = items.map((item) => ({
      ...item,
      attachments: attachmentsByComment.get(item.id) ?? [],
    }));
    return { items: withAttachments, total: withAttachments.length };
  }

  @Post(':id/comments')
  addComment(
    @Ctx() ctx: RequestContext,
    @Param('id') id: string,
    @Body() body: { body?: string; attachmentFileIds?: unknown },
  ) {
    const fileIds = Array.isArray(body?.attachmentFileIds)
      ? body.attachmentFileIds.filter((value): value is string => typeof value === 'string' && UUID_PATTERN.test(value))
      : [];
    // A comment needs text or at least one stored file; otherwise it stores nothing.
    if (!body?.body?.trim() && fileIds.length === 0) {
      throw new BadRequestException({
        code: 'EMPTY_COMMENT',
        message: 'اكتب نص التعليق أو أرفق ملفاً واحداً على الأقل.',
        field: 'body',
      });
    }
    return this.tasks.addComment(ctx, id, String(body?.body ?? ''), fileIds);
  }

  @Post(':id/subtasks')
  addSubtask(@Ctx() ctx: RequestContext, @Param('id') id: string, @Body() body: { title?: string }) {
    return this.tasks.addSubtask(ctx, id, String(body?.title ?? ''));
  }

  @Patch(':id/subtasks/:subtaskId')
  setSubtask(
    @Ctx() ctx: RequestContext,
    @Param('id') id: string,
    @Param('subtaskId') subtaskId: string,
    @Body() body: { isCompleted?: boolean },
  ) {
    return this.tasks.setSubtask(ctx, id, subtaskId, Boolean(body?.isCompleted));
  }
}

@Module({
  controllers: [TasksController],
  imports: [NotificationsModule],
  providers: [TasksService],
  exports: [TasksService],
})
export class TasksModule {}
