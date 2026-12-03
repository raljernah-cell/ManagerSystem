import { Controller, Injectable, Module } from '@nestjs/common';
import { CrudModule } from '../common/auth-context';
import { BaseCrudController } from '../common/crud.controller';
import { ARCHIVE_CONFIG } from '../common/crud-configs';
import { CrudService } from '../common/crud.service';
import { AuditService } from '../common/audit.service';
import { ScopeService } from '../common/scope.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ArchiveService extends CrudService {
  constructor(prisma: PrismaService, audit: AuditService, scope: ScopeService) {
    super(prisma, audit, scope, ARCHIVE_CONFIG);
  }
}

@CrudModule('archive')
@Controller('archive')
export class ArchiveController extends BaseCrudController {
  constructor(service: ArchiveService) {
    super(service);
  }
}

@Module({
  controllers: [ArchiveController],
  providers: [ArchiveService],
})
export class ArchiveModule {}
