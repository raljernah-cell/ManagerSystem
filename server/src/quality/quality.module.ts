import { Controller, Injectable, Module } from '@nestjs/common';
import { CrudModule } from '../common/auth-context';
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

@Injectable()
export class QualityRegistriesService extends CrudService {
  constructor(prisma: PrismaService, audit: AuditService, scope: ScopeService) {
    super(prisma, audit, scope, QUALITY_REGISTRY_CONFIG);
  }
}

@Injectable()
export class QualityRecordsService extends CrudService {
  constructor(prisma: PrismaService, audit: AuditService, scope: ScopeService) {
    super(prisma, audit, scope, QUALITY_RECORD_CONFIG);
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
  constructor(service: QualityRegistriesService) {
    super(service);
  }
}

@CrudModule('quality')
@Controller('quality/records')
export class QualityRecordsController extends BaseCrudController {
  constructor(service: QualityRecordsService) {
    super(service);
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
