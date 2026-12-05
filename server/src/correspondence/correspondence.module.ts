import { Controller, Injectable, Module } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { RequestContext, CrudModule } from '../common/auth-context';
import { BaseCrudController } from '../common/crud.controller';
import { CORRESPONDENCE_CONFIG } from '../common/crud-configs';
import { CrudService } from '../common/crud.service';
import { AuditService } from '../common/audit.service';
import { ScopeService } from '../common/scope.service';
import { NotificationsModule, NotificationsService } from '../notifications/notifications.module';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CorrespondenceService extends CrudService {
  constructor(
    prisma: PrismaService,
    audit: AuditService,
    scope: ScopeService,
    private readonly notifications: NotificationsService,
  ) {
    super(prisma, audit, scope, CORRESPONDENCE_CONFIG);
  }

  /** "إحالة" is the receiver being set, so only the receiver's account is alerted. */
  private async notifyReferral(
    ctx: RequestContext,
    letter: { id: string; title?: string | null; serialNumber?: string | null; receiverEmployeeId?: string | null },
  ) {
    await this.notifications.notify({
      recipientEmployeeId: letter.receiverEmployeeId,
      actorUserId: ctx.user.id,
      title: 'مراسلة محالة إليك',
      body: `أُحيلت إليك المراسلة «${letter.title ?? ''}»${letter.serialNumber ? ` (${letter.serialNumber})` : ''} من ${ctx.user.fullName}.`,
      module: 'correspondence',
      entityId: letter.id,
    });
  }

  /**
   * Serial numbers come from a PostgreSQL sequence, so two clerks saving at the
   * same instant can never receive the same number (the Firestore prototype
   * derived them from a client-side counter).
   */
  private async nextSerial(): Promise<string> {
    const rows = await this.prisma.$queryRaw<{ nextval: bigint }[]>`
      SELECT nextval('correspondence_serial_seq') AS nextval
    `;
    const year = new Date().getFullYear();
    const value = String(rows[0]?.nextval ?? 1).padStart(6, '0');
    return `CORR-${year}-${value}`;
  }

  override async create(ctx: RequestContext, body: Record<string, unknown>) {
    const serialNumber = await this.nextSerial();
    let created: any;
    try {
      created = await super.create(ctx, body, { serialNumber });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        // Extremely unlikely: sequence collision after a manual restore.
        created = await super.create(ctx, body, { serialNumber: await this.nextSerial() });
      } else {
        throw error;
      }
    }
    await this.notifyReferral(ctx, created);
    return created;
  }

  /** Re-referring a letter (new receiver) alerts the new receiver only. */
  override async update(ctx: RequestContext, id: string, body: Record<string, unknown>) {
    const before = await this.findVisible(ctx, id);
    const updated = await super.update(ctx, id, body);
    if (updated.receiverEmployeeId && updated.receiverEmployeeId !== before.receiverEmployeeId) {
      await this.notifyReferral(ctx, updated);
    }
    return updated;
  }
}

@CrudModule('correspondence')
@Controller('correspondence')
export class CorrespondenceController extends BaseCrudController {
  constructor(service: CorrespondenceService) {
    super(service);
  }
}

@Module({
  controllers: [CorrespondenceController],
  imports: [NotificationsModule],
  providers: [CorrespondenceService],
  exports: [CorrespondenceService],
})
export class CorrespondenceModule {}
