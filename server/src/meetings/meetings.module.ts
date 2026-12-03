import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { Ctx, RequestContext, CrudModule } from '../common/auth-context';
import { BaseCrudController } from '../common/crud.controller';
import { MEETING_CONFIG } from '../common/crud-configs';
import { CrudService } from '../common/crud.service';
import { AuditService } from '../common/audit.service';
import { ScopeService } from '../common/scope.service';
import { PrismaService } from '../prisma/prisma.service';

const ACTION_INCLUDE = {
  assignee: { select: { fullName: true } },
  executingOrg: { select: { name: true } },
  followUp: { select: { fullName: true } },
} as const;

@Injectable()
export class MeetingsService extends CrudService {
  constructor(prisma: PrismaService, audit: AuditService, scope: ScopeService) {
    super(prisma, audit, scope, MEETING_CONFIG);
  }

  private async assertRoomFree(
    roomId: string,
    meetingDate: Date,
    startTime: string,
    endTime: string,
    excludeId?: string,
  ): Promise<void> {
    if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) {
      throw new BadRequestException({ code: 'INVALID_TIME', message: 'صيغة الوقت يجب أن تكون HH:MM' });
    }
    if (endTime <= startTime) {
      throw new BadRequestException({ code: 'INVALID_RANGE', message: 'وقت النهاية يجب أن يكون بعد وقت البداية' });
    }
    const clash = await this.prisma.meeting.findFirst({
      where: {
        roomId,
        meetingDate,
        deletedAt: null,
        status: { not: 'cancelled' },
        ...(excludeId ? { id: { not: excludeId } } : {}),
        AND: [{ startTime: { lt: endTime } }, { endTime: { gt: startTime } }],
      },
      select: { id: true, title: true, startTime: true, endTime: true },
    });
    if (clash) {
      throw new ConflictException({
        code: 'ROOM_BOOKED',
        message: `القاعة محجوزة في هذا الوقت (${clash.startTime} - ${clash.endTime}: ${clash.title})`,
      });
    }
  }

  override async create(ctx: RequestContext, body: Record<string, unknown>) {
    const roomId = String(body.roomId ?? '');
    const date = new Date(String(body.meetingDate ?? ''));
    if (!roomId || Number.isNaN(date.getTime())) {
      throw new BadRequestException({ code: 'INVALID_MEETING', message: 'القاعة والتاريخ مطلوبان' });
    }
    await this.assertRoomFree(roomId, date, String(body.startTime ?? ''), String(body.endTime ?? ''));
    return super.create(ctx, body);
  }

  override async update(ctx: RequestContext, id: string, body: Record<string, unknown>) {
    const existing = await this.getOne(ctx, id);
    const roomId = String(body.roomId ?? existing.roomId);
    const date = new Date(String(body.meetingDate ?? existing.meetingDate));
    await this.assertRoomFree(
      roomId,
      date,
      String(body.startTime ?? existing.startTime),
      String(body.endTime ?? existing.endTime),
      id,
    );
    return super.update(ctx, id, body);
  }

  /** Child rows are reachable only through a meeting the caller can see. */
  private async notFoundIfMissing<T>(row: Promise<T | null>, label: string): Promise<T> {
    const found = await row;
    if (!found) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: `${label} غير موجود في هذا الاجتماع` });
    }
    return found;
  }

  private optionalText(value: unknown): string | null {
    const text = value === undefined || value === null ? '' : String(value).trim();
    return text || null;
  }

  // ---------------------------------------------------------------------------
  // Attendees
  // ---------------------------------------------------------------------------

  async addAttendee(ctx: RequestContext, meetingId: string, body: Record<string, unknown>) {
    const meeting = await this.getOne(ctx, meetingId);
    const attendeeName = String(body.attendeeName ?? '').trim();
    if (!attendeeName) {
      throw new BadRequestException({ code: 'INVALID_ATTENDEE', message: 'اسم المشارك مطلوب' });
    }
    const attendee = await this.prisma.meetingAttendee.create({
      data: {
        meetingId,
        attendeeName,
        roleLabel: this.optionalText(body.roleLabel),
        orgEntityId: this.optionalText(body.orgEntityId),
        employeeId: this.optionalText(body.employeeId),
        isPresent: Boolean(body.isPresent),
        isRequired: body.isRequired === undefined ? true : Boolean(body.isRequired),
      },
      include: { orgEntity: { select: { name: true } } },
    });
    await this.audit.record(ctx, {
      module: 'meetings',
      action: 'UPDATE',
      entityType: 'مشارك اجتماع',
      entityId: attendee.id,
      entityName: attendeeName,
      description: `إضافة مشارك إلى اجتماع "${meeting.title}"`,
      orgEntityId: meeting.orgEntityId ?? ctx.user.orgId,
    });
    return attendee;
  }

  async updateAttendee(
    ctx: RequestContext,
    meetingId: string,
    attendeeId: string,
    body: Record<string, unknown>,
  ) {
    await this.getOne(ctx, meetingId);
    const attendee = await this.notFoundIfMissing(
      this.prisma.meetingAttendee.findFirst({ where: { id: attendeeId, meetingId } }),
      'المشارك',
    );
    const data: Record<string, unknown> = {};
    if ('isPresent' in body) data.isPresent = Boolean(body.isPresent);
    if ('isRequired' in body) data.isRequired = Boolean(body.isRequired);
    if ('roleLabel' in body) data.roleLabel = this.optionalText(body.roleLabel);
    if ('orgEntityId' in body) data.orgEntityId = this.optionalText(body.orgEntityId);
    if (!Object.keys(data).length) {
      throw new BadRequestException({ code: 'EMPTY_PAYLOAD', message: 'لا توجد حقول صالحة للتعديل' });
    }
    const updated = await this.prisma.meetingAttendee.update({
      where: { id: attendee.id },
      data,
      include: { orgEntity: { select: { name: true } } },
    });
    await this.audit.record(ctx, {
      module: 'meetings',
      action: 'UPDATE',
      entityType: 'مشارك اجتماع',
      entityId: attendee.id,
      entityName: attendee.attendeeName,
      description: `تحديث حضور "${attendee.attendeeName}"`,
    });
    return updated;
  }

  async removeAttendee(ctx: RequestContext, meetingId: string, attendeeId: string) {
    await this.getOne(ctx, meetingId);
    const attendee = await this.notFoundIfMissing(
      this.prisma.meetingAttendee.findFirst({ where: { id: attendeeId, meetingId } }),
      'المشارك',
    );
    await this.prisma.meetingAttendee.delete({ where: { id: attendee.id } });
    await this.audit.record(ctx, {
      module: 'meetings',
      action: 'DELETE',
      entityType: 'مشارك اجتماع',
      entityId: attendee.id,
      entityName: attendee.attendeeName,
      description: `حذف مشارك من الاجتماع`,
      severity: 'warning',
    });
    return { id: attendeeId, deleted: true };
  }

  // ---------------------------------------------------------------------------
  // Agenda
  // ---------------------------------------------------------------------------

  async addAgendaItem(ctx: RequestContext, meetingId: string, body: Record<string, unknown>) {
    const meeting = await this.getOne(ctx, meetingId);
    const title = String(body.title ?? '').trim();
    if (!title) {
      throw new BadRequestException({ code: 'INVALID_AGENDA', message: 'عنوان البند مطلوب' });
    }
    const duration = Number(body.durationMinutes ?? 0);
    const sortOrder = await this.prisma.meetingAgendaItem.count({ where: { meetingId } });
    const item = await this.prisma.meetingAgendaItem.create({
      data: {
        meetingId,
        title,
        durationMinutes: Number.isFinite(duration) ? Math.max(0, Math.trunc(duration)) : 0,
        presenterName: this.optionalText(body.presenterName),
        sortOrder,
      },
    });
    await this.audit.record(ctx, {
      module: 'meetings',
      action: 'UPDATE',
      entityType: 'بند محاور',
      entityId: item.id,
      entityName: title,
      description: `إضافة بند إلى محاور اجتماع "${meeting.title}"`,
      orgEntityId: meeting.orgEntityId ?? ctx.user.orgId,
    });
    return item;
  }

  async removeAgendaItem(ctx: RequestContext, meetingId: string, itemId: string) {
    await this.getOne(ctx, meetingId);
    const item = await this.notFoundIfMissing(
      this.prisma.meetingAgendaItem.findFirst({ where: { id: itemId, meetingId } }),
      'البند',
    );
    await this.prisma.meetingAgendaItem.delete({ where: { id: item.id } });
    await this.audit.record(ctx, {
      module: 'meetings',
      action: 'DELETE',
      entityType: 'بند محاور',
      entityId: item.id,
      entityName: item.title,
      description: 'حذف بند من محاور الاجتماع',
      severity: 'warning',
    });
    return { id: itemId, deleted: true };
  }

  // ---------------------------------------------------------------------------
  // Action items (recommendations)
  // ---------------------------------------------------------------------------

  async addActionItem(ctx: RequestContext, meetingId: string, body: Record<string, unknown>) {
    const meeting = await this.getOne(ctx, meetingId);
    const taskTitle = String(body.taskTitle ?? '').trim();
    if (!taskTitle) {
      throw new BadRequestException({ code: 'INVALID_ACTION', message: 'نص التوصية أو القرار مطلوب' });
    }
    const dueDate = this.parseDate(body.dueDate);
    if (!dueDate) {
      throw new BadRequestException({ code: 'INVALID_DATE', message: 'تاريخ الاستحقاق مطلوب بصيغة تاريخ صحيحة' });
    }
    const progress = Number(body.progress ?? 0);
    const action = await this.prisma.meetingActionItem.create({
      data: {
        meetingId,
        taskTitle,
        assigneeEmployeeId: this.optionalText(body.assigneeEmployeeId),
        executingOrgEntityId: this.optionalText(body.executingOrgEntityId),
        followUpEmployeeId: this.optionalText(body.followUpEmployeeId),
        dueDate,
        actualCompletionDate: this.parseDate(body.actualCompletionDate),
        status: this.optionalText(body.status) ?? 'pending',
        priority: this.optionalText(body.priority),
        progress: Number.isFinite(progress) ? Math.min(100, Math.max(0, Math.trunc(progress))) : 0,
      },
      include: ACTION_INCLUDE,
    });
    await this.audit.record(ctx, {
      module: 'meetings',
      action: 'UPDATE',
      entityType: 'توصية اجتماع',
      entityId: action.id,
      entityName: taskTitle,
      description: `إضافة توصية إلى اجتماع "${meeting.title}"`,
      orgEntityId: meeting.orgEntityId ?? ctx.user.orgId,
    });
    return action;
  }

  async updateActionItem(
    ctx: RequestContext,
    meetingId: string,
    actionId: string,
    body: Record<string, unknown>,
  ) {
    await this.getOne(ctx, meetingId);
    const action = await this.notFoundIfMissing(
      this.prisma.meetingActionItem.findFirst({ where: { id: actionId, meetingId } }),
      'التوصية',
    );
    const data: Record<string, any> = {};
    if ('taskTitle' in body) {
      const title = String(body.taskTitle ?? '').trim();
      if (!title) {
        throw new BadRequestException({ code: 'INVALID_ACTION', message: 'نص التوصية أو القرار مطلوب' });
      }
      data.taskTitle = title;
    }
    if ('assigneeEmployeeId' in body) data.assigneeEmployeeId = this.optionalText(body.assigneeEmployeeId);
    if ('executingOrgEntityId' in body) data.executingOrgEntityId = this.optionalText(body.executingOrgEntityId);
    if ('followUpEmployeeId' in body) data.followUpEmployeeId = this.optionalText(body.followUpEmployeeId);
    if ('dueDate' in body) {
      const dueDate = this.parseDate(body.dueDate);
      if (!dueDate) {
        throw new BadRequestException({ code: 'INVALID_DATE', message: 'تاريخ الاستحقاق غير صالح' });
      }
      data.dueDate = dueDate;
    }
    if ('actualCompletionDate' in body) data.actualCompletionDate = this.parseDate(body.actualCompletionDate);
    if ('status' in body) data.status = this.optionalText(body.status) ?? 'pending';
    if ('priority' in body) data.priority = this.optionalText(body.priority);
    if ('progress' in body) {
      const progress = Number(body.progress ?? 0);
      data.progress = Number.isFinite(progress) ? Math.min(100, Math.max(0, Math.trunc(progress))) : 0;
    }
    if (!Object.keys(data).length) {
      throw new BadRequestException({ code: 'EMPTY_PAYLOAD', message: 'لا توجد حقول صالحة للتعديل' });
    }
    const updated = await this.prisma.meetingActionItem.update({
      where: { id: action.id },
      data,
      include: ACTION_INCLUDE,
    });
    await this.audit.record(ctx, {
      module: 'meetings',
      action: 'UPDATE',
      entityType: 'توصية اجتماع',
      entityId: action.id,
      entityName: updated.taskTitle,
      description: 'تحديث توصية اجتماع',
      changes: { fields: Object.keys(data) },
    });
    return updated;
  }

  async removeActionItem(ctx: RequestContext, meetingId: string, actionId: string) {
    await this.getOne(ctx, meetingId);
    const action = await this.notFoundIfMissing(
      this.prisma.meetingActionItem.findFirst({ where: { id: actionId, meetingId } }),
      'التوصية',
    );
    await this.prisma.meetingActionItem.delete({ where: { id: action.id } });
    await this.audit.record(ctx, {
      module: 'meetings',
      action: 'DELETE',
      entityType: 'توصية اجتماع',
      entityId: action.id,
      entityName: action.taskTitle,
      description: 'حذف توصية من اجتماع',
      severity: 'warning',
    });
    return { id: actionId, deleted: true };
  }

  private parseDate(value: unknown): Date | null {
    if (value === undefined || value === null || value === '') return null;
    const date = new Date(String(value));
    return Number.isNaN(date.getTime()) ? null : date;
  }

  /** Turns an approved minute's action item into a real tracked task. */
  async convertActionToTask(ctx: RequestContext, meetingId: string, actionId: string) {
    const meeting = await this.getOne(ctx, meetingId);
    const action = await this.prisma.meetingActionItem.findFirst({
      where: { id: actionId, meetingId },
    });
    if (!action) {
      throw new BadRequestException({ code: 'NOT_FOUND', message: 'بند المتابعة غير موجود' });
    }
    if (action.taskId) {
      return this.prisma.task.findUnique({ where: { id: action.taskId } });
    }
    const status = await this.prisma.lookupItem.findFirst({
      where: { domain: 'task_status', code: 'pending', isActive: true },
    });
    if (!status) {
      throw new BadRequestException({
        code: 'LOOKUP_MISSING',
        message: 'لم يتم تهيئة حالة المهام "pending" في القوائم المرجعية',
      });
    }

    const task = await this.prisma.task.create({
      data: {
        title: action.taskTitle,
        description: `مهمة متابعة مولدة من اجتماع: ${meeting.title}`,
        statusId: status.id,
        priority: 'medium',
        assigneeEmployeeId: action.assigneeEmployeeId,
        orgEntityId: action.executingOrgEntityId ?? meeting.orgEntityId ?? ctx.user.orgId!,
        createdByUserId: ctx.user.id,
        dueDate: action.dueDate,
        progress: 0,
      },
    });
    await this.prisma.meetingActionItem.update({ where: { id: actionId }, data: { taskId: task.id } });
    await this.audit.record(ctx, {
      module: 'meetings',
      action: 'CREATE',
      entityType: 'مهمة متابعة اجتماع',
      entityId: task.id,
      entityName: task.title,
      description: `تحويل توصية اجتماع "${meeting.title}" إلى مهمة`,
      orgEntityId: task.orgEntityId,
    });
    return task;
  }
}

@CrudModule('meetings')
@Controller('meetings')
export class MeetingsController extends BaseCrudController {
  constructor(private readonly meetings: MeetingsService) {
    super(meetings);
  }

  @Post(':id/attendees')
  addAttendee(@Ctx() ctx: RequestContext, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.meetings.addAttendee(ctx, id, body);
  }

  @Patch(':id/attendees/:attendeeId')
  updateAttendee(
    @Ctx() ctx: RequestContext,
    @Param('id') id: string,
    @Param('attendeeId') attendeeId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.meetings.updateAttendee(ctx, id, attendeeId, body);
  }

  @Delete(':id/attendees/:attendeeId')
  removeAttendee(
    @Ctx() ctx: RequestContext,
    @Param('id') id: string,
    @Param('attendeeId') attendeeId: string,
  ) {
    return this.meetings.removeAttendee(ctx, id, attendeeId);
  }

  @Post(':id/agenda')
  addAgenda(@Ctx() ctx: RequestContext, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.meetings.addAgendaItem(ctx, id, body);
  }

  @Delete(':id/agenda/:itemId')
  removeAgenda(@Ctx() ctx: RequestContext, @Param('id') id: string, @Param('itemId') itemId: string) {
    return this.meetings.removeAgendaItem(ctx, id, itemId);
  }

  @Post(':id/actions')
  addAction(@Ctx() ctx: RequestContext, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.meetings.addActionItem(ctx, id, body);
  }

  @Patch(':id/actions/:actionId')
  updateAction(
    @Ctx() ctx: RequestContext,
    @Param('id') id: string,
    @Param('actionId') actionId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.meetings.updateActionItem(ctx, id, actionId, body);
  }

  @Delete(':id/actions/:actionId')
  removeAction(@Ctx() ctx: RequestContext, @Param('id') id: string, @Param('actionId') actionId: string) {
    return this.meetings.removeActionItem(ctx, id, actionId);
  }

  @Post(':id/actions/:actionId/convert-to-task')
  convert(@Param('id') id: string, @Param('actionId') actionId: string, @Ctx() ctx: RequestContext) {
    return this.meetings.convertActionToTask(ctx, id, actionId);
  }
}

@Module({
  controllers: [MeetingsController],
  providers: [MeetingsService],
  exports: [MeetingsService],
})
export class MeetingsModule {}
