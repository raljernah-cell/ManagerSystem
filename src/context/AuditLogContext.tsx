import React, { createContext, useContext, useState, useEffect } from 'react';
import { useFirestoreCollection } from '../hooks/useFirestoreCollection';

export type AuditLogAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'APPROVE' | 'EXPORT' | 'LOGIN' | 'LOGOUT' | 'SECURITY';
export type AuditLogSeverity = 'info' | 'warning' | 'critical';
export type AuditLogStatus = 'success' | 'failed';

export interface FieldChange {
  field: string;
  fieldLabel: string;
  oldValue: any;
  newValue: any;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;       // ISO string e.g. 2026-08-21T16:30:00Z
  formattedDate: string;   // e.g. "2026/08/21"
  formattedTime: string;   // e.g. "04:30:12 م"
  userId: string;
  userName: string;
  userEmail: string;
  userRole: string;
  department: string;
  module: string;          // e.g. 'إدارة المستخدمين', 'الأدوار والصلاحيات', 'إدارة المهام', 'المراسلات والمعاملات', 'إدارة المخاطر', 'إعدادات النظام', 'الهيكل التنظيمي'
  action: AuditLogAction;  // CREATE | UPDATE | DELETE | APPROVE | EXPORT | LOGIN | LOGOUT | SECURITY
  entityType: string;      // e.g. 'حساب مستخدم', 'دور وظيفي', 'مهمة جديدة', 'معاملة مراسلة', 'سجل مخاطرة', 'تقارير الأداء'
  entityId: string;
  entityName: string;
  description: string;
  ipAddress: string;
  deviceInfo: string;
  severity: AuditLogSeverity;
  status: AuditLogStatus;
  changes?: FieldChange[];
}

const INITIAL_AUDIT_LOGS: AuditLogEntry[] = [
  {
    id: 'LOG-2026-001',
    timestamp: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
    formattedDate: new Date(Date.now() - 1000 * 60 * 15).toLocaleDateString('ar-SA'),
    formattedTime: new Date(Date.now() - 1000 * 60 * 15).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
    userId: 'usr-admin-1',
    userName: 'د. خالد العمري',
    userEmail: 'k.alamri@hospital.gov.sa',
    userRole: 'مدير النظام العام',
    department: 'إدارة تكنولوجيا المعلومات والتحول الرقمي',
    module: 'الأدوار والصلاحيات',
    action: 'UPDATE',
    entityType: 'دور وظيفي',
    entityId: 'role-quality-mgr',
    entityName: 'مشرف الجودة والمخاطر',
    description: 'تعديل مصفوفة صلاحيات دور "مشرف الجودة والمخاطر" وتفعيل صريحة التصدير ورؤية البيانات السرية بموديول المخاطر والجودة.',
    ipAddress: '192.168.1.104',
    deviceInfo: 'Chrome 124 / Windows 11',
    severity: 'warning',
    status: 'success',
    changes: [
      { field: 'permissions.risks.export', fieldLabel: 'تصدير بيانات المخاطر', oldValue: 'غير مسموح (false)', newValue: 'مسموح (true)' },
      { field: 'permissions.risks.viewConfidential', fieldLabel: 'البيانات السرية للمخاطر', oldValue: 'غير مسموح (false)', newValue: 'مسموح (true)' },
      { field: 'permissions.risks.dataScope', fieldLabel: 'نطاق بيانات المخاطر', oldValue: 'القسم فقط (department)', newValue: 'كافة المنشأة (all)' }
    ]
  },
  {
    id: 'LOG-2026-002',
    timestamp: new Date(Date.now() - 1000 * 60 * 45).toISOString(),
    formattedDate: new Date(Date.now() - 1000 * 60 * 45).toLocaleDateString('ar-SA'),
    formattedTime: new Date(Date.now() - 1000 * 60 * 45).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
    userId: 'usr-admin-1',
    userName: 'د. خالد العمري',
    userEmail: 'k.alamri@hospital.gov.sa',
    userRole: 'مدير النظام العام',
    department: 'إدارة تكنولوجيا المعلومات والتحول الرقمي',
    module: 'إدارة المستخدمين',
    action: 'CREATE',
    entityType: 'حساب مستخدم جديد',
    entityId: 'usr-emp-902',
    entityName: 'م. سارة الحمد - مهندس سلامة جودة',
    description: 'إنشاء حساب مستخدم جديد ومنحه دور "مشرف الجودة والمخاطر" وتعيينه بقسم الجودة وسلامة المرضى.',
    ipAddress: '192.168.1.104',
    deviceInfo: 'Chrome 124 / Windows 11',
    severity: 'info',
    status: 'success',
    changes: [
      { field: 'username', fieldLabel: 'اسم المستخدم', oldValue: 'غير موجود', newValue: 's.alhamad' },
      { field: 'email', fieldLabel: 'البريد الإلكتروني', oldValue: 'غير موجود', newValue: 's.alhamad@hospital.gov.sa' },
      { field: 'role', fieldLabel: 'الدور الوظيفي', oldValue: 'غير موجود', newValue: 'مشرف الجودة والمخاطر' },
      { field: 'status', fieldLabel: 'حالة الحساب', oldValue: 'غير موجود', newValue: 'نشط (Active)' }
    ]
  },
  {
    id: 'LOG-2026-003',
    timestamp: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
    formattedDate: new Date(Date.now() - 1000 * 60 * 120).toLocaleDateString('ar-SA'),
    formattedTime: new Date(Date.now() - 1000 * 60 * 120).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
    userId: 'usr-user-2',
    userName: 'أ. فهد السليم',
    userEmail: 'f.alsaleem@hospital.gov.sa',
    userRole: 'مدير المراسلات والديوان',
    department: 'إدارة المراسلات والاتصالات الإدارية',
    module: 'المراسلات والمعاملات',
    action: 'APPROVE',
    entityType: 'معاملة صادرة',
    entityId: 'CORR-2026-8804',
    entityName: 'خطاط خطة تحديث أجهزة الرنين المغناطيسي - التجمع الصحي',
    description: 'اعتماد وتوقيع خطاب موجه لرئاسة التجمع الصحي بشأن توريد وصيانة أجهزة الأشعة التشخيصية.',
    ipAddress: '192.168.2.15',
    deviceInfo: 'Safari 17 / macOS Sonoma',
    severity: 'info',
    status: 'success',
    changes: [
      { field: 'approvalStatus', fieldLabel: 'حالة المعاملة', oldValue: 'قيد التوقيع والاعتماد', newValue: 'معتمدة وموقعة رقمياً' },
      { field: 'confidentiality', fieldLabel: 'درجة السرية', oldValue: 'عادي', newValue: 'سري للغاية (Confidential)' }
    ]
  },
  {
    id: 'LOG-2026-004',
    timestamp: new Date(Date.now() - 1000 * 60 * 210).toISOString(),
    formattedDate: new Date(Date.now() - 1000 * 60 * 210).toLocaleDateString('ar-SA'),
    formattedTime: new Date(Date.now() - 1000 * 60 * 210).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
    userId: 'usr-admin-1',
    userName: 'د. خالد العمري',
    userEmail: 'k.alamri@hospital.gov.sa',
    userRole: 'مدير النظام العام',
    department: 'إدارة تكنولوجيا المعلومات والتحول الرقمي',
    module: 'إدارة المستخدمين',
    action: 'DELETE',
    entityType: 'حساب مستخدم',
    entityId: 'usr-temp-401',
    entityName: 'حساب تجريبي مؤقت (temp_auditor_01)',
    description: 'حذف حساب مستخدم مؤقت بعد انتهاء فترة التدقيق والزيارة التقييمية لمجلس الاعتماد.',
    ipAddress: '192.168.1.104',
    deviceInfo: 'Chrome 124 / Windows 11',
    severity: 'critical',
    status: 'success',
    changes: [
      { field: 'accountState', fieldLabel: 'حالة الحساب', oldValue: 'نشط', newValue: 'تم الحذف النهائي (Deleted)' }
    ]
  },
  {
    id: 'LOG-2026-005',
    timestamp: new Date(Date.now() - 1000 * 60 * 320).toISOString(),
    formattedDate: new Date(Date.now() - 1000 * 60 * 320).toLocaleDateString('ar-SA'),
    formattedTime: new Date(Date.now() - 1000 * 60 * 320).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
    userId: 'usr-user-3',
    userName: 'د. نورة الشمري',
    userEmail: 'n.alshammari@hospital.gov.sa',
    userRole: 'رئيس قسم الجودة والاعتماد',
    department: 'إدارة الجودة الشاملة وسلامة المرضى',
    module: 'إدارة الجودة ومؤشرات الأداء',
    action: 'EXPORT',
    entityType: 'تقرير مؤشرات KPI السريرية',
    entityId: 'REP-KPI-Q2-2026',
    entityName: 'تقرير السجل التجميعي لمؤشرات الأداء السريري Q2',
    description: 'تصدير السجل الكامل لمؤشرات الأداء السريري والتشغيلي بصيغة PDF وطباعته للعرض على المجلس التنفيذي.',
    ipAddress: '192.168.3.44',
    deviceInfo: 'Chrome 125 / Windows 11',
    severity: 'info',
    status: 'success'
  },
  {
    id: 'LOG-2026-006',
    timestamp: new Date(Date.now() - 1000 * 60 * 480).toISOString(),
    formattedDate: new Date(Date.now() - 1000 * 60 * 480).toLocaleDateString('ar-SA'),
    formattedTime: new Date(Date.now() - 1000 * 60 * 480).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
    userId: 'usr-admin-1',
    userName: 'د. خالد العمري',
    userEmail: 'k.alamri@hospital.gov.sa',
    userRole: 'مدير النظام العام',
    department: 'إدارة تكنولوجيا المعلومات والتحول الرقمي',
    module: 'إعدادات النظام',
    action: 'UPDATE',
    entityType: 'إعدادات هوية المنشأة',
    entityId: 'SETT-GENERAL-01',
    entityName: 'شعار وألوان وهوية المستشفى',
    description: 'تحديث هوية وشعار المنشأة وتغيير اللون الأساسي المعتمد للنظام مع تفعيل شريط الإعلانات الترحيبي.',
    ipAddress: '192.168.1.104',
    deviceInfo: 'Chrome 124 / Windows 11',
    severity: 'info',
    status: 'success',
    changes: [
      { field: 'primaryColor', fieldLabel: 'اللون الرئيسي للنظام', oldValue: '#0284c7', newValue: '#0369a1' },
      { field: 'isAnnouncementEnabled', fieldLabel: 'شريط التنبيهات علوي', oldValue: 'معطل', newValue: 'مفعل' }
    ]
  },
  {
    id: 'LOG-2026-007',
    timestamp: new Date(Date.now() - 1000 * 60 * 720).toISOString(),
    formattedDate: new Date(Date.now() - 1000 * 60 * 720).toLocaleDateString('ar-SA'),
    formattedTime: new Date(Date.now() - 1000 * 60 * 720).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
    userId: 'usr-user-4',
    userName: 'م. عبدالله القحطاني',
    userEmail: 'a.alqahtani@hospital.gov.sa',
    userRole: 'مسؤول إدارة المخاطر',
    department: 'إدارة المخاطر والأزمات',
    module: 'إدارة المخاطر والتقييم',
    action: 'CREATE',
    entityType: 'سجل مخاطرة جديد',
    entityId: 'RSK-2026-104',
    entityName: 'مخاطرة انقطاع التيار الكهربائي المغذي لمولدات الطوارئ بقسم العناية',
    description: 'تسجيل مخاطرة جديدة درجة التأثير (عالية جداً 5/5) وتحديد خطة المعالجة الوقائية وتعيين كادر الصيانة.',
    ipAddress: '192.168.4.12',
    deviceInfo: 'Firefox 125 / Linux Ubuntu',
    severity: 'warning',
    status: 'success',
    changes: [
      { field: 'riskLevel', fieldLabel: 'مستوى الخطر', oldValue: 'غير محدد', newValue: 'حرج (High Risk 20/25)' },
      { field: 'assignedTo', fieldLabel: 'المسؤول عن المعالجة', oldValue: 'غير معين', newValue: 'إدارة الصيانة والتشغيل' }
    ]
  },
  {
    id: 'LOG-2026-008',
    timestamp: new Date(Date.now() - 1000 * 60 * 1440).toISOString(),
    formattedDate: new Date(Date.now() - 1000 * 60 * 1440).toLocaleDateString('ar-SA'),
    formattedTime: new Date(Date.now() - 1000 * 60 * 1440).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
    userId: 'usr-admin-1',
    userName: 'د. خالد العمري',
    userEmail: 'k.alamri@hospital.gov.sa',
    userRole: 'مدير النظام العام',
    department: 'إدارة تكنولوجيا المعلومات والتحول الرقمي',
    module: 'الأمن والوصول',
    action: 'LOGIN',
    entityType: 'تسجيل دخول ناجح',
    entityId: 'SESS-2026-904',
    entityName: 'جلسة عمل مدير النظام',
    description: 'تسجيل دخول ناجح للنظام عبر المصادقة الثنائية 2FA من عنوان IP الموثوق.',
    ipAddress: '192.168.1.104',
    deviceInfo: 'Chrome 124 / Windows 11',
    severity: 'info',
    status: 'success'
  },
  {
    id: 'LOG-2026-009',
    timestamp: new Date(Date.now() - 1000 * 60 * 1800).toISOString(),
    formattedDate: new Date(Date.now() - 1000 * 60 * 1800).toLocaleDateString('ar-SA'),
    formattedTime: new Date(Date.now() - 1000 * 60 * 1800).toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
    userId: 'usr-unknown',
    userName: 'محاولة مجهولة الهوية',
    userEmail: 'admin_test@external.com',
    userRole: 'غير معروف',
    department: 'خارجي',
    module: 'الأمن والوصول',
    action: 'SECURITY',
    entityType: 'محاولة دخول فاشلة',
    entityId: 'SEC-ATTEMPT-009',
    entityName: 'محاولة دخول غير مصرح بها',
    description: 'تم حظر محاولة تسجيل دخول فاشلة بسبب إدخال كلمة مرور خاطئة أكثر من 3 مرات متتالية.',
    ipAddress: '185.220.101.4',
    deviceInfo: 'Unknown Script Client',
    severity: 'critical',
    status: 'failed'
  }
];

interface AuditLogContextType {
  auditLogs: AuditLogEntry[];
  logAction: (entry: Omit<AuditLogEntry, 'id' | 'timestamp' | 'formattedDate' | 'formattedTime'> & { id?: string }) => Promise<void>;
  clearAuditLogs: () => Promise<void>;
  deleteAuditLog: (id: string) => Promise<void>;
}

const AuditLogContext = createContext<AuditLogContextType | undefined>(undefined);

export const AuditLogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { data: auditLogs, updateData: setAuditLogs } = useFirestoreCollection<AuditLogEntry>(
    'audit_logs',
    INITIAL_AUDIT_LOGS
  );

  const logAction = async (entry: Omit<AuditLogEntry, 'id' | 'timestamp' | 'formattedDate' | 'formattedTime'> & { id?: string }) => {
    const now = new Date();
    const newEntry: AuditLogEntry = {
      id: entry.id || `LOG-${now.getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      timestamp: now.toISOString(),
      formattedDate: now.toLocaleDateString('ar-SA'),
      formattedTime: now.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      userId: entry.userId,
      userName: entry.userName,
      userEmail: entry.userEmail,
      userRole: entry.userRole,
      department: entry.department,
      module: entry.module,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      entityName: entry.entityName,
      description: entry.description,
      ipAddress: entry.ipAddress || '192.168.1.1',
      deviceInfo: entry.deviceInfo || 'Web Browser',
      severity: entry.severity || 'info',
      status: entry.status || 'success',
      changes: entry.changes || []
    };

    await setAuditLogs(prev => [newEntry, ...prev]);
  };

  const clearAuditLogs = async () => {
    await setAuditLogs([]);
  };

  const deleteAuditLog = async (id: string) => {
    await setAuditLogs(prev => prev.filter(item => item.id !== id));
  };

  return (
    <AuditLogContext.Provider value={{ auditLogs, logAction, clearAuditLogs, deleteAuditLog }}>
      {children}
    </AuditLogContext.Provider>
  );
};

export const useAuditLog = () => {
  const context = useContext(AuditLogContext);
  if (!context) {
    throw new Error('useAuditLog must be used within an AuditLogProvider');
  }
  return context;
};
