/**
 * Arabic labels for the `module` ids the API writes to `audit_logs`.
 *
 * The stored value is the RBAC module id (`tasks`, `system_settings`, …), so the
 * filter and the table must speak ids and show labels — never store a label.
 */
const AUDIT_MODULE_LABELS: Record<string, string> = {
  auth: 'الأمن والوصول',
  tasks: 'إدارة المهام والتكليفات',
  files: 'مخزن الملفات',
  employees: 'إدارة الموظفين',
  departments: 'الهيكل التنظيمي',
  correspondence: 'المراسلات والمعاملات',
  meetings: 'إدارة الاجتماعات',
  risks: 'إدارة المخاطر والتقييم',
  quality: 'إدارة الجودة والمؤشرات',
  archive: 'الأرشيف',
  notifications: 'التنبيهات',
  dashboard: 'مركز القيادة',
  system_settings: 'إعدادات النظام',
  setting_general: 'إعدادات الهوية العامة',
  setting_meetings: 'إعدادات الاجتماعات',
  setting_users: 'إدارة المستخدمين',
  setting_roles: 'الأدوار والصلاحيات',
  setting_audit: 'سجل التدقيق',
};

/** Falls back to the raw id so a new server module is still visible. */
export function auditModuleLabel(moduleId: string): string {
  return AUDIT_MODULE_LABELS[moduleId] ?? moduleId;
}

/** Filter options for the ids actually present in the loaded page. */
export function auditModuleOptions(items: { module: string }[]): { value: string; label: string }[] {
  return [...new Set(items.map((item) => item.module))]
    .map((value) => ({ value, label: auditModuleLabel(value) }))
    .sort((a, b) => a.label.localeCompare(b.label, 'ar'));
}
