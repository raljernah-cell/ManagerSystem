import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { CrudModule, CurrentUser, AuthUser } from '../common/auth-context';
import { BaseCrudController } from '../common/crud.controller';
import { ORG_CONFIG } from '../common/crud-configs';
import { CrudService } from '../common/crud.service';
import { AuditService } from '../common/audit.service';
import { ScopeService } from '../common/scope.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OrgService extends CrudService {
  constructor(prisma: PrismaService, audit: AuditService, scope: ScopeService) {
    super(prisma, audit, scope, ORG_CONFIG);
  }
}

@CrudModule('departments')
@Controller('org-entities')
export class OrgController extends BaseCrudController {
  constructor(private readonly org: OrgService) {
    super(org);
  }

  /** Whole org tree in one call: the frontend renders it without N+1 requests. */
  @Get('tree')
  async tree(@CurrentUser() user: AuthUser) {
    const visible = await this.org['scope'].visibleOrgIds(user, 'departments');
    const entities = await this.org['prisma'].orgEntity.findMany({
      where: visible === null ? {} : { id: { in: visible } },
      include: {
        entityType: { select: { id: true, code: true, label: true } },
        manager: { select: { id: true, fullName: true } },
        _count: { select: { employees: true } },
      },
      orderBy: { name: 'asc' },
    });
    return { items: entities, total: entities.length };
  }
}

@Module({
  controllers: [OrgController],
  providers: [OrgService],
  exports: [OrgService],
})
export class OrgModule {}
