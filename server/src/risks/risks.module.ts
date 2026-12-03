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
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RisksService extends CrudService {
  constructor(prisma: PrismaService, audit: AuditService, scope: ScopeService) {
    super(prisma, audit, scope, RISK_CONFIG);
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
    const completion = Number(body.completionPercentage ?? 0);
    const plan = await this.prisma.riskTreatmentPlan.create({
      data: {
        riskId,
        strategyId,
        description,
        ownerEmployeeId: body.ownerEmployeeId ? String(body.ownerEmployeeId) : null,
        startDate: body.startDate ? new Date(String(body.startDate)) : null,
        endDate: body.endDate ? new Date(String(body.endDate)) : null,
        resources: body.resources ? String(body.resources) : null,
        completionPercentage: Number.isFinite(completion) ? Math.min(100, Math.max(0, completion)) : 0,
        status: (body.status as any) ?? 'pending',
      },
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
      const value = Number(body.completionPercentage);
      if (!Number.isFinite(value)) {
        throw new BadRequestException({ code: 'INVALID_PROGRESS', message: 'نسبة الإنجاز غير صالحة' });
      }
      data.completionPercentage = Math.min(100, Math.max(0, Math.trunc(value)));
    }
    if ('status' in body) {
      const status = String(body.status ?? '');
      if (!['pending', 'in_progress', 'completed', 'delayed'].includes(status)) {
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
  providers: [RisksService],
  exports: [RisksService],
})
export class RisksModule {}
