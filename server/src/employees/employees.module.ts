import { Controller, Injectable, Module } from '@nestjs/common';
import { CrudModule } from '../common/auth-context';
import { BaseCrudController } from '../common/crud.controller';
import { EMPLOYEE_CONFIG } from '../common/crud-configs';
import { CrudService } from '../common/crud.service';
import { AuditService } from '../common/audit.service';
import { ScopeService } from '../common/scope.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class EmployeesService extends CrudService {
  constructor(prisma: PrismaService, audit: AuditService, scope: ScopeService) {
    super(prisma, audit, scope, EMPLOYEE_CONFIG);
  }
}

@CrudModule('employees')
@Controller('employees')
export class EmployeesController extends BaseCrudController {
  constructor(service: EmployeesService) {
    super(service);
  }
}

@Module({
  controllers: [EmployeesController],
  providers: [EmployeesService],
  exports: [EmployeesService],
})
export class EmployeesModule {}
