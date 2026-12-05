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
import { Ctx, CrudModule, RequestContext } from '../common/auth-context';
import { BaseCrudController } from '../common/crud.controller';
import { RISK_CONFIG } from '../common/crud-configs';
import { CrudService } from '../common/crud.service';
import { AuditService } from '../common/audit.service';
import { ScopeService } from '../common/scope.service';
import { NotificationsModule, NotificationsService } from '../notifications/notifications.module';
import { PrismaService } from '../prisma/prisma.service';

const RISK_LEVEL_LABELS: Record<string, string> = {
  low: 'منخفض',
  medium: 'متوسط',
  high: 'مرتفع',
  critical: 'حرج',
};
const RISK_LEVEL_RANK: Record<string, number> = { low: 1, medium: 2, high: 3, critical: 4 };

/** A plan's status follows its progress; only `delayed` is set by hand. */
function planStatus(percentage: number): 'pending' | 'in_progress' | 'completed' {
  return percentage >= 100 ? 'completed' : percentage > 0 ? 'in_progress' : 'pending';
}

const PLAN_STATUSES: readonly string[] = ['pending', 'in_progress', 'completed', 'delayed'];

/** Percentages arrive from a range input or a text field: 0–100, whole numbers. */
function clampPercentage(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(100, Math.max(0, Math.trunc(parsed))) : null;
}

@Injectable()
export class RisksService extends CrudService {
  constructor(
    prisma: PrismaService,
    audit: AuditService,
    scope: ScopeService,
    private readonly notifications: NotificationsService,
  ) {
    super(prisma, audit, scope, RISK_CONFIG);
  }

  /**
   * Escalation is the inherent level moving up into مرتفع/حرج. The owner's
   * login account is alerted so the higher level is acted on, not just stored.
   */
  override async update(ctx: RequestContext, id: string, body: Record<string, unknown>) {
    const before = await this.findVisible(ctx, id);
    const updated = await super.update(ctx, id, body);

    const beforeRank = RISK_LEVEL_RANK[String(before.inherentLevel)] ?? 0;
    const afterRank = RISK_LEVEL_RANK[String(updated.inherentLevel)] ?? 0;
    if (afterRank >= RISK_LEVEL_RANK.high && afterRank > beforeRank) {
      await this.notifications.notify({
        recipientEmployeeId: updated.ownerEmployeeId,
        actorUserId: ctx.user.id,
        title: `تصعيد خطر إلى مستوى ${RISK_LEVEL_LABELS[String(updated.inherentLevel)] ?? ''}`,
        body: `رُفع مستوى الخطر «${updated.title}» من ${
          RISK_LEVEL_LABELS[String(before.inherentLevel)] ?? 'غير محدد'
        } إلى ${RISK_LEVEL_LABELS[String(updated.inherentLevel)] ?? 'غير محدد'} بواسطة ${ctx.user.fullName}.`,
        module: 'risks',
        entityId: updated.id,
      });
    }
    return updated;
  }

  async listPlans(ctx: RequestContext, riskId: string) {
    await this.getOne(ctx, riskId);
    const items = await this.prisma.riskTreatmentPlan.findMany({
      where: { riskId },
      orderBy: { endDate: 'asc' },
      include: { owner: { select: { id: true, fullName: true } }, strategy: true },
    });
    return { items, total: items.length };
  }

  async addPlan(ctx: RequestContext, riskId: string, body: Record<string, unknown>) {
    await this.getOne(ctx, riskId);
    const strategyId = String(body.strategyId ?? '');
    const description = String(body.description ?? '').trim();
    if (!strategyId || !description) {
      throw new BadRequestException({
        code: 'INVALID_PLAN',
        message: 'استراتيجية المعالجة ووصف الخطة مطلوبان',
      });
    }
    const completionPercentage = clampPercentage(body.completionPercentage ?? 0) ?? 0;
    const plan = await this.prisma.riskTreatmentPlan.create({
      data: {
        riskId,
        strategyId,
        description,
        ownerEmployeeId: body.ownerEmployeeId ? String(body.ownerEmployeeId) : null,
        startDate: body.startDate ? new Date(String(body.startDate)) : null,
        endDate: body.endDate ? new Date(String(body.endDate)) : null,
        resources: body.resources ? String(body.resources) : null,
        completionPercentage,
        status: planStatus(completionPercentage),
      },
      include: { owner: { select: { id: true, fullName: true } }, strategy: true },
    });
    await this.audit.record(ctx, {
      module: 'risks',
      action: 'UPDATE',
      entityType: 'خطة معالجة خطر',
      entityId: plan.id,
      entityName: 'خطة معالجة',
      description: description.slice(0, 200),
    });
    return plan;
  }

  async updatePlan(ctx: RequestContext, riskId: string, planId: string, body: Record<string, unknown>) {
    await this.getOne(ctx, riskId);
    const existing = await this.prisma.riskTreatmentPlan.findFirst({ where: { id: planId, riskId } });
    if (!existing) {
      throw new BadRequestException({ code: 'NOT_FOUND', message: 'خطة المعالجة غير موجودة لهذا الخطر' });
    }
    const data: Record<string, unknown> = {};
    if ('completionPercentage' in body) {
      const completionPercentage = clampPercentage(body.completionPercentage);
      if (completionPercentage === null) {
        throw new BadRequestException({ code: 'INVALID_PROGRESS', message: 'نسبة الإنجاز غير صالحة' });
      }
      data.completionPercentage = completionPercentage;
      // The percentage owns the status; a client cannot send the two disagreeing.
      data.status = planStatus(completionPercentage);
    } else if ('status' in body) {
      const status = String(body.status ?? '');
      if (!PLAN_STATUSES.includes(status)) {
        throw new BadRequestException({ code: 'INVALID_STATUS', message: 'حالة خطة المعالجة غير صالحة' });
      }
      data.status = status;
    }
    if (!Object.keys(data).length) {
      throw new BadRequestException({ code: 'EMPTY_PAYLOAD', message: 'لا توجد حقول صالحة للتعديل' });
    }
    const plan = await this.prisma.riskTreatmentPlan.update({
      where: { id: existing.id },
      data,
      include: { owner: { select: { fullName: true } }, strategy: true },
    });
    await this.audit.record(ctx, {
      module: 'risks',
      action: 'UPDATE',
      entityType: 'خطة معالجة خطر',
      entityId: plan.id,
      entityName: 'خطة معالجة',
      description: 'تحديث خطة معالجة',
      changes: { fields: Object.keys(data) },
    });
    return plan;
  }
}

@CrudModule('risks')
@Controller('risks')
export class RisksController extends BaseCrudController {
  constructor(private readonly risks: RisksService) {
    super(risks);
  }

  @Get(':id/plans')
  plans(@Ctx() ctx: RequestContext, @Param('id') id: string) {
    return this.risks.listPlans(ctx, id);
  }

  @Post(':id/plans')
  addPlan(@Ctx() ctx: RequestContext, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.risks.addPlan(ctx, id, body);
  }

  @Patch(':id/plans/:planId')
  updatePlan(
    @Ctx() ctx: RequestContext,
    @Param('id') id: string,
    @Param('planId') planId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.risks.updatePlan(ctx, id, planId, body);
  }
}

@Module({
  controllers: [RisksController],
  imports: [NotificationsModule],
  providers: [RisksService],
  exports: [RisksService],
})
export class RisksModule {}
