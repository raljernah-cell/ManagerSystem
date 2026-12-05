import { BadRequestException, Controller, Get, Module, Query } from '@nestjs/common';
import { Public } from '../common/auth-context';
import { TASK_STATUS_PHASE_OPTIONS } from '../common/lookups';
import { PrismaService } from '../prisma/prisma.service';

const TASK_DOMAINS = ['task_status', 'task_type', 'task_priority'];
const FORM_DOMAINS = [
  ...TASK_DOMAINS,
  'entity_type',
  'corr_type',
  'corr_priority',
  'corr_status',
  'corr_confidentiality',
  'meeting_type',
  'meeting_status',
  'meeting_action_status',
  'meeting_priority',
  'risk_category',
  'risk_status',
  'risk_strategy',
  'employee_status',
  'employee_role',
  'kpi_category',
];

/**
 * Minimal, read-only reference data for form pickers (org entities, active
 * employees). Available to any authenticated user so that a role which may
 * create tasks but cannot browse the employee module still gets usable
 * dropdowns. Only directory-level fields are exposed.
 */
@Controller('reference')
export class ReferenceController {
  constructor(private readonly prisma: PrismaService) {}

  /** Branding the signed-out login screen can show; no protected data here. */
  @Public()
  @Get('branding')
  async branding() {
    const settings = await this.prisma.systemSettings.findUnique({
      where: { id: 1 },
      select: { facilityName: true, logoFileId: true },
    });
    return {
      facilityName: settings?.facilityName ?? null,
      logoPath: settings?.logoFileId ? '/files/branding/logo' : null,
    };
  }

  @Get('org-entities')
  async orgEntities() {
    const items = await this.prisma.orgEntity.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        parentId: true,
        manager: { select: { fullName: true } },
      },
      orderBy: { name: 'asc' },
    });
    return {
      items: items.map((org) => ({
        id: org.id,
        name: org.name,
        parentId: org.parentId,
        managerName: org.manager?.fullName ?? null,
      })),
      total: items.length,
    };
  }

  /**
   * Task picker lists plus the phases a status may carry. Read-only and
   * code/key based, so a user who may create a task but cannot open system
   * settings still gets the real lists — and the screens build their phase
   * selector from `phases` instead of a hard-coded copy.
   */
  @Get('lookups')
  async lookups(@Query('domain') domain?: string) {
    const domains = domain
      ? domain.split(',').map((value) => value.trim()).filter(Boolean)
      : TASK_DOMAINS;
    const allowed = domains.filter((value) => FORM_DOMAINS.includes(value));
    if (!allowed.length) {
      throw new BadRequestException({
        code: 'INVALID_DOMAIN',
        message: `نطاق القوائم غير مدعوم. النطاقات المتاحة: ${FORM_DOMAINS.join(', ')}`,
        field: 'domain',
      });
    }

    const items = await this.prisma.lookupItem.findMany({
      where: { domain: { in: allowed }, isActive: true },
      select: {
        id: true,
        domain: true,
        code: true,
        label: true,
        description: true,
        color: true,
        icon: true,
        level: true,
        sortOrder: true,
        metadata: true,
      },
      orderBy: [{ domain: 'asc' }, { sortOrder: 'asc' }],
    });
    return { items, total: items.length, phases: TASK_STATUS_PHASE_OPTIONS };
  }

  @Get('employees')
  async employees() {
    const items = await this.prisma.employee.findMany({
      where: { deletedAt: null, status: 'active' },
      select: {
        id: true,
        fullName: true,
        jobTitle: true,
        orgEntity: { select: { name: true } },
      },
      orderBy: { fullName: 'asc' },
      take: 500,
    });
    return {
      items: items.map((employee) => ({
        id: employee.id,
        fullName: employee.fullName,
        jobTitle: employee.jobTitle,
        department: employee.orgEntity?.name ?? '',
      })),
      total: items.length,
    };
  }
}

@Module({
  controllers: [ReferenceController],
})
export class ReferenceModule {}
