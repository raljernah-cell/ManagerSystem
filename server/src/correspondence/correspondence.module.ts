import { BadRequestException, Body, Controller, Injectable, Module, Param, Patch } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Ctx, RequestContext, CrudModule } from '../common/auth-context';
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

  /**
   * الاعتماد saves the three parts of the workflow together: the signed sheet
   * (`signatureFileId`), the official distribution list, and the directive the
   * signer writes. They are written in one transaction so a half-saved approval
   * cannot exist.
   */
  async approve(ctx: RequestContext, id: string, body: Record<string, unknown>) {
    await this.findVisible(ctx, id);

    const data: Record<string, unknown> = {};
    if ('signatureFileId' in body) {
      const fileId = body.signatureFileId ? String(body.signatureFileId) : null;
      if (fileId) {
        const file = await this.prisma.fileObject.findUnique({ where: { id: fileId }, select: { id: true } });
        if (!file) {
          throw new BadRequestException({ code: 'FILE_NOT_FOUND', message: 'ملف التوقيع غير موجود' });
        }
      }
      data.signatureFileId = fileId;
    }

    const directiveText = String(body.directiveText ?? '').trim();
    if (directiveText.length > 2000) {
      throw new BadRequestException({ code: 'DIRECTIVE_TOO_LONG', message: 'نص التوجيه أطول من الحد المسموح' });
    }

    let distributionOrgIds: string[] | null = null;
    if (Array.isArray(body.distributionOrgIds)) {
      distributionOrgIds = [...new Set(body.distributionOrgIds.map((value) => String(value)).filter(Boolean))];
      if (distributionOrgIds.length) {
        const found = await this.prisma.orgEntity.count({ where: { id: { in: distributionOrgIds } } });
        if (found !== distributionOrgIds.length) {
          throw new BadRequestException({
            code: 'INVALID_DISTRIBUTION_ORG',
            message: 'قائمة التوزيع تحتوي جهة غير موجودة',
          });
        }
      }
    }

    if (!Object.keys(data).length && !directiveText && !distributionOrgIds) {
      throw new BadRequestException({ code: 'EMPTY_PAYLOAD', message: 'لا يوجد ما يُحفظ في الاعتماد' });
    }

    await this.prisma.$transaction(async (tx) => {
      if (Object.keys(data).length) {
        await tx.correspondence.update({ where: { id }, data });
      }
      if (distributionOrgIds) {
        await tx.correspondenceDistribution.deleteMany({ where: { correspondenceId: id } });
        if (distributionOrgIds.length) {
          await tx.correspondenceDistribution.createMany({
            data: distributionOrgIds.map((orgEntityId) => ({ correspondenceId: id, orgEntityId })),
          });
        }
      }
      if (directiveText) {
        await tx.correspondenceDirective.create({
          data: { correspondenceId: id, authorUserId: ctx.user.id, directiveText },
        });
      }
    });

    await this.audit.record(ctx, {
      module: 'correspondence',
      action: 'APPROVE',
      entityType: 'مراسلة',
      entityId: id,
      entityName: directiveText.slice(0, 200) || 'اعتماد المراسلة',
      description: 'توقيع واعتماد وإحالة مراسلة',
      changes: {
        signed: Boolean(data.signatureFileId),
        directive: Boolean(directiveText),
        distributionCount: distributionOrgIds?.length ?? null,
      },
    });

    return this.getOne(ctx, id);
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
  constructor(
    private readonly correspondence: CorrespondenceService,
    service: CorrespondenceService,
  ) {
    super(service);
  }

  /** التوقيع + التوجيه + قائمة التوزيع في اعتماد واحد. */
  @Patch(':id/approval')
  approve(@Ctx() ctx: RequestContext, @Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.correspondence.approve(ctx, id, body);
  }
}

@Module({
  controllers: [CorrespondenceController],
  imports: [NotificationsModule],
  providers: [CorrespondenceService],
  exports: [CorrespondenceService],
})
export class CorrespondenceModule {}
