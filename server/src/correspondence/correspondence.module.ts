import { Controller, Injectable, Module } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { RequestContext, CrudModule } from '../common/auth-context';
import { BaseCrudController } from '../common/crud.controller';
import { CORRESPONDENCE_CONFIG } from '../common/crud-configs';
import { CrudService } from '../common/crud.service';
import { AuditService } from '../common/audit.service';
import { ScopeService } from '../common/scope.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CorrespondenceService extends CrudService {
  constructor(prisma: PrismaService, audit: AuditService, scope: ScopeService) {
    super(prisma, audit, scope, CORRESPONDENCE_CONFIG);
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
    try {
      return await super.create(ctx, body, { serialNumber });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        // Extremely unlikely: sequence collision after a manual restore.
        return super.create(ctx, body, { serialNumber: await this.nextSerial() });
      }
      throw error;
    }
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
  providers: [CorrespondenceService],
  exports: [CorrespondenceService],
})
export class CorrespondenceModule {}
