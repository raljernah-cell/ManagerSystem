import 'dotenv/config';
import { DataScope, Prisma, PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import type { TaskStatusPhase } from '../src/common/lookups';

const prisma = new PrismaClient();

/**
 * `metadata.phase` marks what a task status means to the screens (todo,
 * in_progress, completed, delayed, postponed, closed), so counts and overdue
 * checks come from the list instead of hard-coded status codes.
 */
type LookupSeed = [code: string, label: string, color?: string, metadata?: Prisma.InputJsonValue];

/**
 * Seeded task statuses. The phase is typed as `TaskStatusPhase`, so it comes
 * from the same list the write-time guard uses and a new phase cannot be
 * seeded without being added there first.
 */
const TASK_STATUSES: Array<[code: string, label: string, phase: TaskStatusPhase, color: string]> = [
  ['pending', 'بانتظار البدء', 'todo', '#64748b'],
  ['in_progress', 'قيد التنفيذ', 'in_progress', '#3b82f6'],
  ['completed', 'مكتملة', 'completed', '#10b981'],
  ['delayed', 'متعثرة', 'delayed', '#ef4444'],
  ['postponed', 'مؤجلة', 'postponed', '#f59e0b'],
  ['closed_non_final', 'مغلق غير نهائي', 'closed', '#64748b'],
];

const LOOKUPS: Record<string, LookupSeed[]> = {
  entity_type: [
    ['facility', 'منشأة'],
    ['branch', 'فرع'],
    ['department', 'إدارة'],
    ['section', 'قسم'],
    ['unit', 'وحدة'],
  ],
  task_status: TASK_STATUSES.map(([code, label, phase, color]): LookupSeed => [code, label, color, { phase }]),
  task_type: [
    ['project', 'مشروع'],
    ['committee', 'لجنة'],
    ['administrative', 'قرار إداري'],
    ['periodic', 'مهمة دورية'],
    ['meeting', 'اجتماع'],
  ],
  task_priority: [
    ['low', 'منخفضة', '#94a3b8'],
    ['medium', 'متوسطة', '#3b82f6'],
    ['high', 'عالية', '#f59e0b'],
    ['critical', 'عاجلة جداً', '#ef4444'],
  ],
  employee_status: [
    ['active', 'نشط', '#10b981'],
    ['on_leave', 'في إجازة', '#f59e0b'],
    ['inactive', 'غير نشط', '#64748b'],
  ],
  employee_role: [
    ['physician', 'طبيب'],
    ['nurse', 'تمريض'],
    ['technician', 'فني'],
    ['administrative', 'إداري'],
  ],
  corr_type: [
    ['incoming', 'وارد'],
    ['outgoing', 'صادر'],
    ['internal', 'داخلي'],
  ],
  corr_priority: [
    ['normal', 'عادي'],
    ['urgent', 'عاجل'],
    ['very_urgent', 'عاجل جداً'],
  ],
  corr_status: [
    ['registered', 'مسجلة'],
    ['under_review', 'قيد المراجعة'],
    ['in_progress', 'قيد التنفيذ'],
    ['replied', 'تم الرد'],
    ['archived', 'مؤرشفة'],
  ],
  corr_confidentiality: [
    ['public', 'عام'],
    ['restricted', 'مقيد'],
    ['confidential', 'سري'],
    ['top_secret', 'سري للغاية'],
  ],
  meeting_type: [
    ['management', 'اجتماع إدارة'],
    ['committee', 'لجنة'],
    ['operational', 'تشغيلي'],
  ],
  meeting_status: [
    ['scheduled', 'مجدول'],
    ['ongoing', 'جارٍ'],
    ['completed', 'منتهي'],
    ['cancelled', 'ملغى'],
  ],
  meeting_action_status: [
    ['pending', 'بانتظار البدء'],
    ['in_progress', 'قيد التنفيذ'],
    ['completed', 'مكتمل'],
  ],
  risk_category: [
    ['clinical', 'سريري'],
    ['operational', 'تشغيلي'],
    ['financial', 'مالي'],
    ['legal', 'قانوني'],
    ['strategic', 'استراتيجي'],
  ],
  risk_status: [
    ['identified', 'مُحدد'],
    ['assessed', 'تم تقييمه'],
    ['treated', 'تمت معالجته'],
    ['closed', 'مغلق'],
  ],
  risk_strategy: [
    ['avoid', 'تجنب'],
    ['reduce', 'تقليل'],
    ['transfer', 'نقل'],
    ['accept', 'قبول'],
  ],
  kpi_category: [
    ['clinical', 'سريري'],
    ['administrative', 'إداري'],
    ['safety', 'سلامة المرضى'],
  ],
};

const DEPARTMENTS: { legacyId: string; name: string; code: string; parent?: string }[] = [
  { legacyId: 'org-root', name: 'المستشفى', code: 'facility' },
  { legacyId: 'org-exec', name: 'الإدارة التنفيذية', code: 'department', parent: 'org-root' },
  { legacyId: 'org-quality', name: 'إدارة الجودة وسلامة المرضى', code: 'department', parent: 'org-exec' },
  { legacyId: 'org-hr', name: 'الموارد البشرية', code: 'department', parent: 'org-exec' },
  { legacyId: 'org-icu', name: 'العناية المركزة', code: 'department', parent: 'org-root' },
];

const MANAGER_MODULES = [
  'command_center',
  'departments',
  'tasks',
  'correspondence',
  'meetings',
  'quality',
  'risks',
  'employees',
  'archive',
  'reports',
];

async function main(): Promise<void> {
  console.log('→ seeding lookups');
  const lookupId = new Map<string, string>();
  for (const [domain, items] of Object.entries(LOOKUPS)) {
    for (const [index, [code, label, color, metadata]] of items.entries()) {
      const row = await prisma.lookupItem.upsert({
        where: { domain_code: { domain, code } },
        create: { domain, code, label, color: color ?? null, sortOrder: index, ...(metadata ? { metadata } : {}) },
        update: { label, color: color ?? null, sortOrder: index, ...(metadata ? { metadata } : {}) },
      });
      lookupId.set(`${domain}:${code}`, row.id);
    }
  }

  console.log('→ seeding organization');
  const orgId = new Map<string, string>();
  for (const department of DEPARTMENTS) {
    const typeId = lookupId.get(`entity_type:${department.code}`) ?? null;
    const row = await prisma.orgEntity.upsert({
      where: { legacyId: department.legacyId },
      create: {
        legacyId: department.legacyId,
        name: department.name,
        entityTypeId: typeId,
      },
      update: { name: department.name, entityTypeId: typeId },
    });
    orgId.set(department.legacyId, row.id);
  }
  for (const department of DEPARTMENTS) {
    if (!department.parent) continue;
    await prisma.orgEntity.update({
      where: { id: orgId.get(department.legacyId)! },
      data: { parentId: orgId.get(department.parent)! },
    });
  }
  await prisma.orgEntity.update({
    where: { id: orgId.get('org-root')! },
    data: { branchId: orgId.get('org-root')! },
  });
  for (const key of ['org-exec', 'org-quality', 'org-hr', 'org-icu']) {
    await prisma.orgEntity.update({
      where: { id: orgId.get(key)! },
      data: { branchId: orgId.get('org-root')! },
    });
  }

  console.log('→ seeding roles');
  const adminRole = await prisma.role.upsert({
    where: { code: 'system_admin' },
    create: { code: 'system_admin', name: 'مدير النظام', isSystemAdmin: true },
    update: { name: 'مدير النظام', isSystemAdmin: true },
  });
  const managerRole = await prisma.role.upsert({
    where: { code: 'department_manager' },
    create: { code: 'department_manager', name: 'مدير إدارة' },
    update: { name: 'مدير إدارة' },
  });
  await prisma.role.upsert({
    where: { code: 'staff' },
    create: { code: 'staff', name: 'موظف' },
    update: { name: 'موظف' },
  });

  await prisma.roleModulePermission.deleteMany({ where: { roleId: managerRole.id } });
  await prisma.roleModulePermission.createMany({
    data: MANAGER_MODULES.map((moduleId) => ({
      roleId: managerRole.id,
      moduleId,
      canView: true,
      canCreate: true,
      canEdit: true,
      canApprove: true,
      canExport: true,
      canAssign: true,
      dataScope: DataScope.department,
    })),
  });

  console.log('→ seeding meeting rooms');
  for (const [index, name] of ['قاعة الاجتماعات الرئيسية', 'قاعة مجلس الإدارة', 'قاعة الجودة'].entries()) {
    const legacyId = `room-${index + 1}`;
    await prisma.meetingRoom.upsert({
      where: { legacyId },
      create: { legacyId, name, capacity: 20, location: 'المبنى الإداري' },
      update: { name },
    });
  }

  console.log('→ seeding employees');
  const EMPLOYEES = [
    { code: 'EMP-001', name: 'د. خالد العمري', jobTitle: 'المدير التنفيذي', org: 'org-exec' },
    { code: 'EMP-002', name: 'أ. سارة أحمد', jobTitle: 'مدير الموارد البشرية', org: 'org-hr' },
    { code: 'EMP-003', name: 'م. عبدالله الشهري', jobTitle: 'أخصائي جودة وسلامة مرضى', org: 'org-quality' },
    { code: 'EMP-004', name: 'د. منى القحطاني', jobTitle: 'رئيسة قسم العناية المركزة', org: 'org-icu' },
  ];
  for (const employee of EMPLOYEES) {
    await prisma.employee.upsert({
      where: { employeeCode: employee.code },
      create: {
        employeeCode: employee.code,
        fullName: employee.name,
        jobTitle: employee.jobTitle,
        orgEntityId: orgId.get(employee.org)!,
        status: 'active',
      },
      update: { fullName: employee.name, jobTitle: employee.jobTitle, orgEntityId: orgId.get(employee.org)! },
    });
  }

  console.log('→ seeding system settings');
  await prisma.systemSettings.upsert({
    where: { id: 1 },
    create: {
      id: 1,
      facilityName: 'مستشفى الشفاء',
      facilityNameEn: 'Al Shifa Hospital',
      countryName: 'السعودية',
      primaryColor: '#0f766e',
      secondaryColor: '#0891b2',
      language: 'ar',
    },
    update: {},
  });

  console.log('→ seeding administrator');
  const username = (process.env.SEED_ADMIN_USERNAME ?? 'admin').toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMe#2026';
  const passwordHash = await bcrypt.hash(password, 12);
  const existingAdmin = await prisma.user.findUnique({ where: { username } });
  await prisma.user.upsert({
    where: { username },
    create: {
      username,
      email: process.env.SEED_ADMIN_EMAIL ?? 'admin@shifa.local',
      fullName: process.env.SEED_ADMIN_NAME ?? 'مدير النظام',
      passwordHash,
      roleId: adminRole.id,
      primaryOrgId: orgId.get('org-root')!,
      mustResetPassword: true,
      status: 'active',
    },
    update: {
      roleId: adminRole.id,
      ...(existingAdmin ? {} : { passwordHash }),
    },
  });

  console.log(`✔ seed complete. Login: ${username} / ${existingAdmin ? '(unchanged password)' : password}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
