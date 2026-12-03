import { Injectable, Logger } from '@nestjs/common';
import { AuditAction, AuditSeverity, AuditStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RequestContext } from './auth-context';

export interface AuditInput {
  module: string;
  action: AuditAction;
  entityType: string;
  entityId: string;
  entityName?: string | null;
  description?: string | null;
  changes?: Prisma.InputJsonValue | null;
  severity?: AuditSeverity;
  status?: AuditStatus;
  orgEntityId?: string | null;
}

/**
 * Append-only audit trail. There is deliberately no update/delete API: the only
 * write path in the whole application is `record`.
 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(ctx: RequestContext, input: AuditInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorUserId: ctx.user?.id ?? null,
          actorName: ctx.user?.fullName ?? null,
          actorRole: ctx.user?.roleName ?? null,
          orgEntityId: input.orgEntityId ?? ctx.user?.orgId ?? null,
          module: input.module,
          action: input.action,
          entityType: input.entityType,
          entityId: input.entityId,
          entityName: input.entityName ?? null,
          description: input.description ?? null,
          ipAddress: ctx.ip || null,
          deviceInfo: ctx.userAgent || null,
          severity: input.severity ?? 'info',
          status: input.status ?? 'success',
          changes: input.changes ?? undefined,
        },
      });
    } catch (error) {
      // A failed audit write must be visible in logs but must not roll back a
      // business mutation the user already completed.
      this.logger.error(`audit write failed: ${(error as Error).message}`);
    }
  }

  /** Records a security event that happens before a session exists (login). */
  async recordAnonymous(input: {
    ip: string;
    userAgent: string;
    action: AuditAction;
    description: string;
    actorName?: string;
    status?: AuditStatus;
    severity?: AuditSeverity;
  }): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          actorName: input.actorName ?? null,
          module: 'auth',
          action: input.action,
          entityType: 'user',
          entityId: 'anonymous',
          description: input.description,
          ipAddress: input.ip || null,
          deviceInfo: input.userAgent || null,
          severity: input.severity ?? 'info',
          status: input.status ?? 'success',
        },
      });
    } catch (error) {
      this.logger.error(`anonymous audit write failed: ${(error as Error).message}`);
    }
  }

  async list(params: {
    page: number;
    pageSize: number;
    module?: string;
    actorUserId?: string;
    from?: Date;
    to?: Date;
  }) {
    const where: Prisma.AuditLogWhereInput = {
      ...(params.module ? { module: params.module } : {}),
      ...(params.actorUserId ? { actorUserId: params.actorUserId } : {}),
      ...(params.from || params.to
        ? { occurredAt: { ...(params.from ? { gte: params.from } : {}), ...(params.to ? { lte: params.to } : {}) } }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { occurredAt: 'desc' },
        skip: (params.page - 1) * params.pageSize,
        take: params.pageSize,
        include: { actor: { select: { id: true, username: true, fullName: true } } },
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    return { items, total, page: params.page, pageSize: params.pageSize };
  }
}
