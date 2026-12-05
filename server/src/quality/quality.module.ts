import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  Param,
  Put,
  Query,
} from '@nestjs/common';
import { Ctx, CrudModule, RequestContext } from '../common/auth-context';
import { BaseCrudController } from '../common/crud.controller';
import {
  QUALITY_PLAN_CONFIG,
  QUALITY_RECORD_CONFIG,
  QUALITY_REGISTRY_CONFIG,
} from '../common/crud-configs';
import { CrudService } from '../common/crud.service';
import { AuditService } from '../common/audit.service';
import { ScopeService } from '../common/scope.service';
import { PrismaService } from '../prisma/prisma.service';

const FIELD_TYPES = new Set(['text', 'number', 'date', 'datetime-local', 'select']);
const MAX_FIELDS = 40;
const MAX_TREND_MONTHS = 24;

/** Every UTC calendar month touched by `[start, end]`, oldest first. */
function monthBuckets(start: Date, end: Date): string[] {
  const total =
    (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth()) + 1;
  return Array.from({ length: Math.max(0, total) }, (_, index) =>
    new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + index, 1)).toISOString().slice(0, 7),
  );
}

interface FieldInput {
  key?: unknown;
  label?: unknown;
  type?: unknown;
  options?: unknown;
  required?: unknown;
}

@Injectable()
export class QualityRegistriesService extends CrudService {
  constructor(prisma: PrismaService, audit: AuditService, scope: ScopeService) {
    super(prisma, audit, scope, QUALITY_REGISTRY_CONFIG);
  }

  async listFields(ctx: RequestContext, registryId: string) {
    await this.getOne(ctx, registryId);
    const fields = await this.prisma.qualityRegistryField.findMany({
      where: { registryId },
      orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }],
    });
    return { items: fields, total: fields.length };
  }

  /**
   * Replaces the whole field list of a registry. The builder edits the schema
   * as one unit, so a partial merge would leave stale columns behind.
   */
  async replaceFields(ctx: RequestContext, registryId: string, body: Record<string, unknown>) {
    await this.getOne(ctx, registryId);
    const fields = this.readFields(body.fields);

    await this.prisma.$transaction([
      this.prisma.qualityRegistryField.deleteMany({ where: { registryId } }),
      this.prisma.qualityRegistryField.createMany({
        data: fields.map((field, index) => ({
          registryId,
          fieldKey: field.key,
          label: field.label,
          fieldType: field.type,
          optionsCsv: field.options,
          isRequired: field.required,
          sortOrder: index,
        })),
      }),
    ]);

    await this.audit.record(ctx, {
      module: 'quality',
      action: 'UPDATE',
      entityType: 'حقول منشئ سجل الجودة',
      entityId: registryId,
      description: `تحديث حقول سجل جودة (${fields.length} حقل)`,
      changes: { fields: fields.map((field) => field.label) },
      orgEntityId: ctx.user.orgId,
    });

    return this.listFields(ctx, registryId);
  }

  private readFields(value: unknown) {
    if (!Array.isArray(value)) {
      throw new BadRequestException({
        code: 'INVALID_FIELDS',
        message: 'الحقول يجب أن تكون قائمة',
        field: 'fields',
      });
    }
    if (value.length > MAX_FIELDS) {
      throw new BadRequestException({
        code: 'TOO_MANY_FIELDS',
        message: `الحد الأقصى ${MAX_FIELDS} حقلاً لكل سجل`,
        field: 'fields',
      });
    }

    const seen = new Set<string>();
    return (value as FieldInput[]).map((item, index) => {
      const raw = item ?? {};
      const label = String(raw.label ?? '').trim();
      const type = String(raw.type ?? 'text');
      if (!label) {
        throw new BadRequestException({
          code: 'INVALID_FIELD_LABEL',
          message: `اسم الحقل رقم ${index + 1} مطلوب`,
          field: 'fields',
        });
      }
      if (label.length > 200) {
        throw new BadRequestException({
          code: 'INVALID_FIELD_LABEL',
          message: `اسم الحقل رقم ${index + 1} أطول من 200 حرف`,
          field: 'fields',
        });
      }
      if (!FIELD_TYPES.has(type)) {
        throw new BadRequestException({
          code: 'INVALID_FIELD_TYPE',
          message: `نوع الحقل «${type}» غير مدعوم. المتاح: ${[...FIELD_TYPES].join(', ')}`,
          field: 'fields',
        });
      }
      const options = raw.options === undefined || raw.options === null ? '' : String(raw.options).trim();
      if (type === 'select' && !options) {
        throw new BadRequestException({
          code: 'INVALID_FIELD_OPTIONS',
          message: `الحقل «${label}» من نوع قائمة ويحتاج خيارات`,
          field: 'fields',
        });
      }

      const key = String(raw.key ?? `field-${index + 1}`).trim().slice(0, 64) || `field-${index + 1}`;
      if (seen.has(key)) {
        throw new BadRequestException({
          code: 'DUPLICATE_FIELD_KEY',
          message: `معرّف الحقل «${key}» مكرر داخل السجل`,
          field: 'fields',
        });
      }
      seen.add(key);

      return {
        key,
        label,
        type,
        options: options ? options.slice(0, 1000) : null,
        required: Boolean(raw.required),
      };
    });
  }
}

@Injectable()
export class QualityRecordsService extends CrudService {
  constructor(prisma: PrismaService, audit: AuditService, scope: ScopeService) {
    super(prisma, audit, scope, QUALITY_RECORD_CONFIG);
  }

  /**
   * Record counts per creation month, bucketed in the database so the trend is
   * not limited by the list endpoint's page size. The same data scope as the
   * list applies, and an empty month is returned as zero rather than omitted.
   * `from`/`to` mirror the dashboard date filters (`createdAt >= from`,
   * `createdAt <= to`) and define the buckets when they are sent.
   */
  async monthlyTrend(
    ctx: RequestContext,
    query: { months?: unknown; orgEntityId?: unknown; from?: unknown; to?: unknown },
  ) {
    const requested = Number(query.months ?? 6);
    const months = Number.isFinite(requested) ? Math.min(24, Math.max(1, Math.trunc(requested))) : 6;
    const now = new Date();
    const defaultStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (months - 1), 1));
    const from = this.readDay(query.from, 'from');
    const to = this.readDay(query.to, 'to');
    const start = from ?? defaultStart;
    const end = to ?? now;

    if (end.getTime() < start.getTime()) {
      throw new BadRequestException({
        code: 'INVALID_RANGE',
        message: 'تاريخ «إلى» قبل تاريخ «من».',
        field: 'to',
      });
    }

    const buckets = monthBuckets(start, end);
    if (buckets.length > MAX_TREND_MONTHS) {
      throw new BadRequestException({
        code: 'RANGE_TOO_LONG',
        message: `المدى الزمني للرسم أطول من ${MAX_TREND_MONTHS} شهراً، ضيّق الفترة.`,
        field: 'from',
      });
    }

    const scopeWhere = await this.scope.buildWhere(ctx.user, this.cfg.moduleId, {
      orgFields: this.cfg.orgFields,
      creatorField: this.cfg.creatorField,
    });
    const createdAt: Record<string, Date> = { gte: start };
    if (to) createdAt.lte = to;
    const and: Record<string, any>[] = [{ createdAt }, scopeWhere];
    const orgEntityId = String(query.orgEntityId ?? '').trim();
    if (orgEntityId) and.push({ orgEntityId });

    const rows = await this.prisma.qualityRecord.findMany({
      where: { AND: and },
      select: { createdAt: true },
    });

    const counts = new Map<string, number>();
    for (const row of rows) {
      const key = row.createdAt.toISOString().slice(0, 7);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    return {
      items: buckets.map((month) => ({ month, count: counts.get(month) ?? 0 })),
      total: rows.length,
      months: buckets.length,
      from: start.toISOString(),
      to: end.toISOString(),
    };
  }

  /** An absent value means "no filter"; anything unparsable is a client error. */
  private readDay(value: unknown, field: string): Date | null {
    const raw = String(value ?? '').trim();
    if (!raw) return null;
    const date = new Date(raw);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException({
        code: 'INVALID_DATE',
        message: `قيمة تاريخ غير صالحة في ${field}`,
        field,
      });
    }
    return date;
  }
}

@Injectable()
export class QualityPlansService extends CrudService {
  constructor(prisma: PrismaService, audit: AuditService, scope: ScopeService) {
    super(prisma, audit, scope, QUALITY_PLAN_CONFIG);
  }
}

@CrudModule('quality')
@Controller('quality/registries')
export class QualityRegistriesController extends BaseCrudController {
  constructor(private readonly registries: QualityRegistriesService) {
    super(registries);
  }

  @Get(':id/fields')
  listFields(@Ctx() ctx: RequestContext, @Param('id') id: string) {
    return this.registries.listFields(ctx, id);
  }

  @Put(':id/fields')
  replaceFields(@Ctx() ctx: RequestContext, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.registries.replaceFields(ctx, id, body);
  }
}

@CrudModule('quality')
@Controller('quality/records')
export class QualityRecordsController extends BaseCrudController {
  constructor(private readonly records: QualityRecordsService) {
    super(records);
  }

  /** Declared before the inherited `:id` route so "trend" is not read as an id. */
  @Get('trend')
  trend(@Ctx() ctx: RequestContext, @Query() query: Record<string, unknown>) {
    return this.records.monthlyTrend(ctx, query);
  }
}

@CrudModule('quality')
@Controller('quality/plans')
export class QualityPlansController extends BaseCrudController {
  constructor(service: QualityPlansService) {
    super(service);
  }
}

@Module({
  controllers: [QualityRegistriesController, QualityRecordsController, QualityPlansController],
  providers: [QualityRegistriesService, QualityRecordsService, QualityPlansService],
})
export class QualityModule {}
