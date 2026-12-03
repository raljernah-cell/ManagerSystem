import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from './audit.service';
import { RequestContext } from './auth-context';
import { ScopeService } from './scope.service';

export interface CrudConfig {
  /** Prisma delegate name, e.g. "task". */
  model: string;
  /** RBAC module id guarding the routes. */
  moduleId: string;
  /** Human label used in the audit trail. */
  entityLabel: string;
  /** Fields a client may write. Anything else is dropped (mass-assignment guard). */
  writableFields: string[];
  searchFields?: string[];
  filterFields?: string[];
  sortFields?: string[];
  dateFields?: string[];
  intFields?: string[];
  booleanFields?: string[];
  jsonFields?: string[];
  orgFields?: string[];
  assigneeField?: string;
  creatorField?: string;
  include?: Record<string, any>;
  defaultOrderBy?: Record<string, any>;
  softDelete?: boolean;
  hasVersion?: boolean;
  maxPageSize?: number;
}

export interface ListQuery {
  page?: string | number;
  pageSize?: string | number;
  search?: string;
  sort?: string;
  order?: 'asc' | 'desc';
  [key: string]: unknown;
}

@Injectable()
export class CrudService {
  constructor(
    readonly prisma: PrismaService,
    readonly audit: AuditService,
    readonly scope: ScopeService,
    readonly cfg: CrudConfig,
  ) {}

  protected get delegate(): any {
    return (this.prisma as any)[this.cfg.model];
  }

  async list(ctx: RequestContext, query: ListQuery) {
    const page = Math.max(1, Number(query.page ?? 1) || 1);
    const maxPageSize = this.cfg.maxPageSize ?? 200;
    const pageSize = Math.min(maxPageSize, Math.max(1, Number(query.pageSize ?? 25) || 25));

    const scopeWhere = await this.scope.buildWhere(ctx.user, this.cfg.moduleId, {
      orgFields: this.cfg.orgFields,
      assigneeField: this.cfg.assigneeField,
      creatorField: this.cfg.creatorField,
    });

    const and: Record<string, any>[] = [scopeWhere];
    if (this.cfg.softDelete) and.push({ deletedAt: null });

    const search = String(query.search ?? '').trim();
    if (search && this.cfg.searchFields?.length) {
      and.push({
        OR: this.cfg.searchFields.map((field) => ({
          [field]: { contains: search, mode: 'insensitive' },
        })),
      });
    }

    for (const field of this.cfg.filterFields ?? []) {
      const value = query[field];
      if (value !== undefined && value !== null && value !== '') {
        and.push({ [field]: String(value) });
      }
    }

    const where = and.length === 1 ? and[0] : { AND: and };
    const orderBy = this.resolveOrder(query);

    const [items, total] = await Promise.all([
      this.delegate.findMany({
        where,
        orderBy,
        skip: (page - 1) * pageSize,
        take: pageSize,
        ...(this.cfg.include ? { include: this.cfg.include } : {}),
      }),
      this.delegate.count({ where }),
    ]);

    return {
      items: items.map((item: any) => this.redact(ctx, item)),
      total,
      page,
      pageSize,
      pageCount: Math.ceil(total / pageSize),
    };
  }

  async getOne(ctx: RequestContext, id: string) {
    const row = await this.findVisible(ctx, id);
    return this.redact(ctx, row);
  }

  async create(ctx: RequestContext, body: Record<string, unknown>, serverData: Record<string, any> = {}) {
    const data = Object.assign(this.sanitizeWrite(ctx, body), serverData);

    if (this.cfg.orgFields?.length && !data[this.cfg.orgFields[0]]) {
      data[this.cfg.orgFields[0]] = ctx.user.orgId ?? undefined;
    }
    const primaryOrg = this.cfg.orgFields?.[0] ? data[this.cfg.orgFields[0]] : undefined;
    if (this.cfg.orgFields?.length) {
      await this.scope.assertOrgAllowed(ctx.user, this.cfg.moduleId, primaryOrg as string | undefined);
    }
    if (this.cfg.creatorField && !data[this.cfg.creatorField]) {
      data[this.cfg.creatorField] = ctx.user.id;
    }

    const created = await this.delegate
      .create({
        data,
        ...(this.cfg.include ? { include: this.cfg.include } : {}),
      })
      .catch((error: unknown) => this.failWrite(error));

    await this.audit.record(ctx, {
      module: this.cfg.moduleId,
      action: 'CREATE',
      entityType: this.cfg.entityLabel,
      entityId: created.id,
      entityName: nameOf(created),
      description: `إنشاء ${this.cfg.entityLabel}`,
      changes: { created: pick(data, [...this.cfg.writableFields, ...Object.keys(serverData)]) },
      orgEntityId: (created.orgEntityId as string) ?? ctx.user.orgId,
    });

    return this.redact(ctx, created);
  }

  async update(ctx: RequestContext, id: string, body: Record<string, unknown>) {
    const existing = await this.findVisible(ctx, id);
    const data = this.sanitizeWrite(ctx, body);

    if (this.cfg.orgFields?.length && data[this.cfg.orgFields[0]] !== undefined) {
      await this.scope.assertOrgAllowed(ctx.user, this.cfg.moduleId, data[this.cfg.orgFields[0]] as string);
    }
    if (this.cfg.hasVersion) data.version = { increment: 1 };

    const updated = await this.delegate
      .update({
        where: { id },
        data,
        ...(this.cfg.include ? { include: this.cfg.include } : {}),
      })
      .catch((error: unknown) => this.failWrite(error));

    await this.audit.record(ctx, {
      module: this.cfg.moduleId,
      action: 'UPDATE',
      entityType: this.cfg.entityLabel,
      entityId: id,
      entityName: nameOf(updated),
      description: `تحديث ${this.cfg.entityLabel}`,
      changes: {
        fields: Object.keys(data).filter((key) => key !== 'version'),
        before: pick(existing as any, Object.keys(data)),
        after: pick(data, Object.keys(data)),
      },
      orgEntityId: (updated.orgEntityId as string) ?? ctx.user.orgId,
    });

    return this.redact(ctx, updated);
  }

  /**
   * A unique email/employee code (P2002) is a user error, not a crash: answer
   * 400 with the field name. Archived (soft-deleted) rows keep their values,
   * so the message points at that possibility rather than blaming this form.
   */
  protected failWrite(error: unknown): never {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      const target = error.meta?.target;
      const field = Array.isArray(target) ? target.join(', ') : String(target ?? '');
      throw new BadRequestException({
        code: 'DUPLICATE_VALUE',
        message: `القيمة مستخدمة مسبقاً${field ? ` في الحقل: ${field}` : ''}. قد يعود ذلك إلى سجل مؤرشف بالقيمة نفسها.`,
        field,
      });
    }
    throw error;
  }

  async remove(ctx: RequestContext, id: string) {
    const existing = await this.findVisible(ctx, id);
    if (this.cfg.softDelete) {
      await this.delegate.update({
        where: { id },
        data: { deletedAt: new Date(), ...(this.cfg.hasVersion ? { version: { increment: 1 } } : {}) },
      });
    } else {
      await this.delegate.delete({ where: { id } });
    }

    await this.audit.record(ctx, {
      module: this.cfg.moduleId,
      action: 'DELETE',
      entityType: this.cfg.entityLabel,
      entityId: id,
      entityName: nameOf(existing as any),
      description: this.cfg.softDelete ? `أرشفة ${this.cfg.entityLabel}` : `حذف ${this.cfg.entityLabel}`,
      severity: 'warning',
      orgEntityId: (existing as any).orgEntityId ?? ctx.user.orgId,
    });

    return { id, deleted: true, soft: Boolean(this.cfg.softDelete) };
  }

  protected async findVisible(ctx: RequestContext, id: string): Promise<any> {
    const scopeWhere = await this.scope.buildWhere(ctx.user, this.cfg.moduleId, {
      orgFields: this.cfg.orgFields,
      assigneeField: this.cfg.assigneeField,
      creatorField: this.cfg.creatorField,
    });
    const row = await this.delegate.findFirst({
      where: { AND: [{ id }, scopeWhere] },
      ...(this.cfg.include ? { include: this.cfg.include } : {}),
    });
    if (!row) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'السجل غير موجود أو خارج نطاق صلاحيتك' });
    }
    if (this.cfg.softDelete && row.deletedAt) {
      throw new NotFoundException({ code: 'NOT_FOUND', message: 'السجل مؤرشف' });
    }
    return row;
  }

  /** Allowlist + type coercion, then field-level write rules. */
  protected sanitizeWrite(ctx: RequestContext, body: Record<string, unknown>): Record<string, any> {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      throw new ForbiddenException({ code: 'INVALID_BODY', message: 'حمولة الطلب غير صالحة' });
    }
    const rules = ctx.user.permissions[this.cfg.moduleId]?.fieldRules ?? {};
    const data: Record<string, any> = {};

    for (const field of this.cfg.writableFields) {
      if (!(field in body)) continue;
      const rule = rules[field];
      if (rule === 'hidden' || rule === 'read_only') {
        throw new ForbiddenException({
          code: 'FIELD_FORBIDDEN',
          message: `لا تملك صلاحية تعديل الحقل ${field}`,
          field,
        });
      }
      data[field] = coerce(field, body[field], this.cfg);
    }

    if (!Object.keys(data).length) {
      throw new ForbiddenException({ code: 'EMPTY_PAYLOAD', message: 'لا توجد حقول صالحة للتعديل' });
    }
    return data;
  }

  /** Removes fields the role must not see. */
  protected redact(ctx: RequestContext, row: any): any {
    if (!row) return row;
    const rules = ctx.user.permissions[this.cfg.moduleId]?.fieldRules ?? {};
    const hidden = Object.keys(rules).filter((key) => rules[key] === 'hidden');
    if (!hidden.length) return row;
    const clone = { ...row };
    for (const field of hidden) delete clone[field];
    return clone;
  }

  protected resolveOrder(query: ListQuery): Record<string, any> {
    const sort = String(query.sort ?? '');
    if (sort && this.cfg.sortFields?.includes(sort)) {
      return { [sort]: query.order === 'desc' ? 'desc' : 'asc' };
    }
    return this.cfg.defaultOrderBy ?? { createdAt: 'desc' };
  }
}

function coerce(field: string, value: unknown, cfg: CrudConfig): any {
  if (value === null || value === '') return null;
  if (cfg.dateFields?.includes(field)) {
    const date = new Date(String(value));
    if (Number.isNaN(date.getTime())) {
      throw new ForbiddenException({ code: 'INVALID_DATE', message: `قيمة تاريخ غير صالحة في ${field}`, field });
    }
    return date;
  }
  if (cfg.intFields?.includes(field)) {
    const num = Number(value);
    if (!Number.isFinite(num)) {
      throw new ForbiddenException({ code: 'INVALID_NUMBER', message: `قيمة رقمية غير صالحة في ${field}`, field });
    }
    return Math.trunc(num);
  }
  if (cfg.booleanFields?.includes(field)) return Boolean(value);
  if (cfg.jsonFields?.includes(field)) return value;
  return value;
}

function pick(source: any, fields: string[]): Record<string, any> {
  const result: Record<string, any> = {};
  for (const field of fields) {
    if (source && field in source) result[field] = source[field];
  }
  return result;
}

function nameOf(row: any): string | null {
  return row?.title ?? row?.fullName ?? row?.name ?? row?.serialNumber ?? null;
}
