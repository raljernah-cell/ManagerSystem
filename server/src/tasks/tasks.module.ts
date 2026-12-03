import {
  BadRequestException,
  Body,
  Controller,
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
import { PrismaService } from '../prisma/prisma.service';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class TasksService extends CrudService {
  constructor(prisma: PrismaService, audit: AuditService, scope: ScopeService) {
    super(prisma, audit, scope, TASK_CONFIG);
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
      return super.create(ctx, body);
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
    return super.create(ctx, { ...body, statusId: fallback.id });
  }

  async addComment(ctx: RequestContext, taskId: string, body: string) {
    await this.getOne(ctx, taskId);
    const text = String(body ?? '').trim();
    const comment = await this.prisma.taskComment.create({
      data: { taskId, authorUserId: ctx.user.id, body: text.slice(0, 5000) },
      include: { author: { select: { id: true, fullName: true } } },
    });
    await this.audit.record(ctx, {
      module: 'tasks',
      action: 'UPDATE',
      entityType: 'تعليق مهمة',
      entityId: comment.id,
      entityName: 'تعليق',
      description: 'إضافة تعليق على مهمة',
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
    return { items, total: items.length };
  }

  @Post(':id/comments')
  addComment(@Ctx() ctx: RequestContext, @Param('id') id: string, @Body() body: { body?: string }) {
    // Attachments are not uploaded yet, so a comment without text would store
    // nothing readable.
    if (!body?.body?.trim()) {
      throw new BadRequestException({
        code: 'EMPTY_COMMENT',
        message: 'نص التعليق مطلوب: المرفقات لا تُرفع بعد، فلا يمكن حفظ تعليق بلا نص.',
        field: 'body',
      });
    }
    return this.tasks.addComment(ctx, id, body.body);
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
  providers: [TasksService],
  exports: [TasksService],
})
export class TasksModule {}
