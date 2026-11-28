import React, { createContext, useContext, useState, useEffect } from 'react';
import { ModuleId } from '../types';
import { useFirestoreCollection } from '../hooks/useFirestoreCollection';

export type DataScope = 'all' | 'branch' | 'department' | 'section' | 'own';

export interface ModulePermission {
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
  approve: boolean;
  export?: boolean;            // تصدير وطباعة التقارير والبيانات
  viewConfidential?: boolean; // رؤية الحقول والبيانات السرية
  assign?: boolean;           // إسناد وتكليف الموظفين المعنيين
  reopen?: boolean;           // إعادة فتح التكاليف والمعاملات المغلقة
  viewAuditLog?: boolean;     // رؤية سجل التدقيق التاريخي والتعديلات
  dataScope?: DataScope;      // نطاق رؤية البيانات (كل المنشأة / الفرع / القسم / الشعبة / البيانات الشخصية)
  scopeTargetIds?: string[];  // لتحديد فروع أو أقسام معينة بالاسم أو المعرف
  fields?: Record<string, 'hidden' | 'read_only' | 'write'>; // أمن مستوى الحقول
}

export interface AppRole {
  id: string;
  name: string;
  description: string;
  isSystemAdmin?: boolean;
  permissions: Record<string, ModulePermission>;
}

export interface UserAccount {
  id: string;
  username: string;
  name: string;
  email: string;
  password?: string;
  roleId: string;
  roleName: string;
  department: string;
  jobTitle?: string;
  phone?: string;
  avatar?: string;
  status: 'active' | 'inactive';
  lastLogin?: string;
  createdAt?: string;
}

export const ALL_MODULE_IDS: { id: ModuleId; label: string }[] = [
  // الموديولات والشاشات الرئيسية للنظام
  { id: 'command_center', label: 'مركز القيادة والتحكم' },
  { id: 'departments', label: 'الهيكل التنظيمي والأقسام' },
  { id: 'tasks', label: 'إدارة المهام والتكليفات' },
  { id: 'correspondence', label: 'إدارة المراسلات والمعاملات' },
  { id: 'meetings', label: 'إدارة الاجتماعات والمحاضر' },
  { id: 'committees', label: 'إدارة اللجان والمجالس' },
  { id: 'projects', label: 'إدارة المشاريع التشغيلية' },
  { id: 'quality', label: 'إدارة الجودة ومؤشرات الأداء' },
  { id: 'safety', label: 'إدارة سلامة المرضى (OVR)' },
  { id: 'risks', label: 'إدارة المخاطر والتقييم' },
  { id: 'documents', label: 'الوثائق والسياسات والأدلة' },
  { id: 'hr', label: 'الموارد البشرية السريرية' },
  { id: 'employees', label: 'إدارة الموظفين والكوادر' },
  { id: 'clinical', label: 'الإدارة السريرية والخدمات' },
  { id: 'reports', label: 'التقارير الذكية والإحصائيات' },
  { id: 'ai', label: 'المساعد الذكي (الذكاء الاصطناعي)' },
  { id: 'archive', label: 'الأرشيف الرقمي العام' },
  { id: 'system_settings', label: 'إعدادات النظام (الشاشة الرئيسية)' },

  // بطاقات إعدادات النظام التفصيلية والحوكمة
  { id: 'setting_general', label: 'بطاقة إعدادات: التهيئة العامة والهوية' },
  { id: 'setting_org', label: 'بطاقة إعدادات: الهيكل والكيانات التنظيمية' },
  { id: 'setting_employees', label: 'بطاقة إعدادات: الموظفين والوثائق' },
  { id: 'setting_tasks', label: 'بطاقة إعدادات: أوزان وتصنيفات المهام' },
  { id: 'setting_quality', label: 'بطاقة إعدادات: مستهدفات وفئات الجودة' },
  { id: 'setting_correspondence', label: 'بطاقة إعدادات: قواعد وأرقام المراسلات' },
  { id: 'setting_meetings', label: 'بطاقة إعدادات: القاعات وترقيم الاجتماعات' },
  { id: 'setting_risks', label: 'بطاقة إعدادات: مصفوفة تقييم المخاطر' },
  { id: 'setting_users', label: 'بطاقة إعدادات: إدارة حسابات المستخدمين' },
  { id: 'setting_roles', label: 'بطاقة إعدادات: مصفوفة الصلاحيات والأدوار' },
  { id: 'setting_audit', label: 'بطاقة إعدادات: سجلات التدقيق والأمان (Audit Logs)' },
  { id: 'setting_notifications', label: 'بطاقة إعدادات: التنبيهات وإشعارات النظام' },
  { id: 'setting_integrations', label: 'بطاقة إعدادات: الربط والتكامل البرمجي' },
  { id: 'setting_registry', label: 'بطاقة إعدادات: منشئ السجلات الرقمية' },
  { id: 'setting_security', label: 'بطاقة إعدادات: الأمان وسياسات الدخول' },
];

const createFullPermissions = (): Record<string, ModulePermission> => {
  const perm: Record<string, ModulePermission> = {};
  ALL_MODULE_IDS.forEach(m => {
    perm[m.id] = { 
      view: true, 
      create: true, 
      edit: true, 
      delete: true, 
      approve: true,
      export: true,
      viewConfidential: true,
      assign: true,
      reopen: true,
      viewAuditLog: true,
      dataScope: 'all'
    };
  });
  return perm;
};

const createStandardPermissions = (viewAll = true, createSome = false, scope: DataScope = 'department'): Record<string, ModulePermission> => {
  const perm: Record<string, ModulePermission> = {};
  ALL_MODULE_IDS.forEach(m => {
    perm[m.id] = {
      view: viewAll,
      create: createSome,
      edit: false,
      delete: false,
      approve: false,
      export: viewAll,
      viewConfidential: false,
      assign: false,
      reopen: false,
      viewAuditLog: false,
      dataScope: scope
    };
  });
  return perm;
};

export const DEFAULT_ROLES: AppRole[] = [
  {
    id: 'role_super_admin',
    name: 'مدير نظام عام',
    description: 'صلاحيات مطلقة وكاملة لإدارة النظام، المستخدمين، الإعدادات، وكافة الأقسام والبيانات.',
    isSystemAdmin: true,
    permissions: createFullPermissions()
  },
  {
    id: 'role_dept_manager',
    name: 'مدير قسم / إدارة',
    description: 'صلاحيات إدارة الأقسام التابعة، إسناد المهام، عقد الاجتماعات، واعتماد المراسلات.',
    permissions: {
      ...createStandardPermissions(true, true),
      tasks: { view: true, create: true, edit: true, delete: true, approve: true },
      meetings: { view: true, create: true, edit: true, delete: true, approve: true },
      correspondence: { view: true, create: true, edit: true, delete: false, approve: true },
      employees: { view: true, create: true, edit: true, delete: false, approve: false },
      departments: { view: true, create: false, edit: true, delete: false, approve: false },
      reports: { view: true, create: true, edit: false, delete: false, approve: true },
    }
  },
  {
    id: 'role_quality_risk',
    name: 'مشرف الجودة والمخاطر',
    description: 'صلاحيات إدارة وتقييم سجل المخاطر، مؤشرات الجودة، تقارير السلامة OVR، والسياسات.',
    permissions: {
      ...createStandardPermissions(true, false),
      quality: { view: true, create: true, edit: true, delete: true, approve: true },
      risks: { view: true, create: true, edit: true, delete: true, approve: true },
      safety: { view: true, create: true, edit: true, delete: true, approve: true },
      documents: { view: true, create: true, edit: true, delete: false, approve: true },
      reports: { view: true, create: true, edit: true, delete: false, approve: true },
    }
  },
  {
    id: 'role_staff',
    name: 'موظف تنفيذي',
    description: 'صلاحيات إنجاز المهام المسندة، إنشاء المراسلات، حضور الاجتماعات، واستعراض الأرشيف.',
    permissions: {
      ...createStandardPermissions(true, false),
      tasks: { view: true, create: true, edit: true, delete: false, approve: false },
      meetings: { view: true, create: true, edit: false, delete: false, approve: false },
      correspondence: { view: true, create: true, edit: false, delete: false, approve: false },
      archive: { view: true, create: false, edit: false, delete: false, approve: false },
    }
  },
  {
    id: 'role_auditor',
    name: 'مراقب وظيفي (عرض فقط)',
    description: 'صلاحيات الاستعراض والقراءة فقط لجميع محتويات وتقارير النظام دون تعديل.',
    permissions: createStandardPermissions(true, false)
  }
];

export const DEFAULT_USERS: UserAccount[] = [
  {
    id: 'usr_admin',
    username: 'admin',
    password: '123',
    name: 'د. خالد العتيبي',
    email: 'raljernahw@gmail.com',
    roleId: 'role_super_admin',
    roleName: 'مدير نظام عام',
    department: 'إدارة التخطيط والتطوير',
    jobTitle: 'مدير النظام التنفيذي',
    status: 'active',
    lastLogin: '2026-08-20 14:30',
    createdAt: '2026-01-01'
  },
  {
    id: 'usr_manager',
    username: 'manager',
    password: '123',
    name: 'د. سارة أحمد',
    email: 's.ahmed@college.edu.sa',
    roleId: 'role_dept_manager',
    roleName: 'مدير قسم / إدارة',
    department: 'الإدارة العامة للشؤون السريرية',
    jobTitle: 'رئيسة قسم العناية المركزة',
    status: 'active',
    lastLogin: '2026-08-20 12:15',
    createdAt: '2026-01-15'
  },
  {
    id: 'usr_quality',
    username: 'quality',
    password: '123',
    name: 'أ. سعيد الغامدي',
    email: 's.ghamdi@college.edu.sa',
    roleId: 'role_quality_risk',
    roleName: 'مشرف جودة ومخاطر',
    department: 'إدارة الجودة والاعتماد',
    jobTitle: 'أخصائي أول جودة',
    status: 'active',
    lastLogin: '2026-08-19 16:45',
    createdAt: '2026-02-01'
  },
  {
    id: 'usr_employee',
    username: 'employee',
    password: '123',
    name: 'م. عبد الله الشهري',
    email: 'a.shehri@college.edu.sa',
    roleId: 'role_staff',
    roleName: 'موظف تنفيذي',
    department: 'إدارة تقنية المعلومات',
    jobTitle: 'مطور أنظمة',
    status: 'active',
    lastLogin: '2026-08-18 09:10',
    createdAt: '2026-02-10'
  }
];

interface AuthContextType {
  currentUser: UserAccount | null;
  currentRole: AppRole | null;
  isAuthenticated: boolean;
  login: (usernameOrEmail: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  hasPermission: (moduleId: ModuleId, action?: keyof ModulePermission) => boolean;
  getDataScope: (moduleId: ModuleId) => DataScope;
  getScopeTargetIds: (moduleId: ModuleId) => string[] | undefined;
  getFieldPermission: (moduleId: ModuleId, fieldName: string) => 'hidden' | 'read_only' | 'write';
  users: UserAccount[];
  roles: AppRole[];
  addUser: (user: Omit<UserAccount, 'id' | 'createdAt'>) => Promise<void>;
  updateUser: (user: UserAccount) => Promise<void>;
  deleteUser: (id: string) => Promise<void>;
  addRole: (role: Omit<AppRole, 'id'>) => Promise<void>;
  updateRole: (role: AppRole) => Promise<void>;
  deleteRole: (id: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { data: usersData, updateData: updateUsersInDb } = useFirestoreCollection<UserAccount>('app_users', DEFAULT_USERS);
  const { data: rolesData, updateData: updateRolesInDb } = useFirestoreCollection<AppRole>('app_roles', DEFAULT_ROLES);

  const users = usersData && usersData.length > 0 ? usersData : DEFAULT_USERS;
  const roles = rolesData && rolesData.length > 0 ? rolesData : DEFAULT_ROLES;

  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() => {
    try {
      const saved = localStorage.getItem('shifa_auth_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (currentUser) {
      try {
        localStorage.setItem('shifa_auth_user', JSON.stringify(currentUser));
      } catch (err) {
        console.error('Failed to save auth user:', err);
      }
    } else {
      localStorage.removeItem('shifa_auth_user');
    }
  }, [currentUser]);

  const currentRole = roles.find(r => r.id === currentUser?.roleId) || roles[0] || null;

  const login = async (usernameOrEmail: string, password: string) => {
    const cleanInput = usernameOrEmail.trim().toLowerCase();
    const foundUser = users.find(u => 
      (u.username.toLowerCase() === cleanInput || u.email.toLowerCase() === cleanInput)
    );

    if (!foundUser) {
      return { success: false, error: 'اسم المستخدم أو البريد الإلكتروني غير موجود.' };
    }

    if (foundUser.status === 'inactive') {
      return { success: false, error: 'هذا الحساب معطل حالياً. يرجى التواصل مع مدير النظام.' };
    }

    // Check password if provided, or allow default demo passwords
    if (foundUser.password && foundUser.password !== password) {
      return { success: false, error: 'كلمة المرور غير صحيحة.' };
    }

    const updatedUser = {
      ...foundUser,
      lastLogin: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };

    setCurrentUser(updatedUser);

    // Update last login in collection
    const updatedUsersList = users.map(u => u.id === updatedUser.id ? updatedUser : u);
    updateUsersInDb(updatedUsersList);

    return { success: true };
  };

  const logout = () => {
    setCurrentUser(null);
  };

  const hasPermission = (moduleId: ModuleId, action: keyof ModulePermission = 'view'): boolean => {
    if (!currentUser) return false;
    if (currentRole?.isSystemAdmin) return true;
    if (!currentRole?.permissions) return true; // fallback

    const modPerm = currentRole.permissions[moduleId];
    if (!modPerm) return false;
    return !!modPerm[action];
  };

  const getScopeTargetIds = (moduleId: ModuleId): string[] | undefined => {
    if (!currentUser) return undefined;
    if (currentRole?.isSystemAdmin) return undefined;
    if (!currentRole?.permissions) return undefined;
    const modPerm = currentRole.permissions[moduleId];
    return modPerm?.scopeTargetIds;
  };

  const getFieldPermission = (moduleId: ModuleId, fieldName: string): 'hidden' | 'read_only' | 'write' => {
    if (!currentUser) return 'hidden';
    if (currentRole?.isSystemAdmin) return 'write';
    if (!currentRole?.permissions) return 'write'; // Fallback
    const modPerm = currentRole.permissions[moduleId];
    if (!modPerm || !modPerm.fields) return 'write'; // Default to write if not specified
    return modPerm.fields[fieldName] || 'write';
  };

  const getDataScope = (moduleId: ModuleId): DataScope => {
    if (!currentUser) return 'own';
    if (currentRole?.isSystemAdmin) return 'all';
    if (!currentRole?.permissions) return 'department';
    const modPerm = currentRole.permissions[moduleId];
    return modPerm?.dataScope || 'department';
  };

  const addUser = async (userData: Omit<UserAccount, 'id' | 'createdAt'>) => {
    const newId = `usr_${Date.now()}`;
    const newUser: UserAccount = {
      ...userData,
      id: newId,
      createdAt: new Date().toISOString().split('T')[0],
      status: userData.status || 'active'
    };
    const nextUsers = [newUser, ...users];
    await updateUsersInDb(nextUsers);
  };

  const updateUser = async (updated: UserAccount) => {
    const nextUsers = users.map(u => u.id === updated.id ? updated : u);
    await updateUsersInDb(nextUsers);
    if (currentUser?.id === updated.id) {
      setCurrentUser(updated);
    }
  };

  const deleteUser = async (id: string) => {
    const nextUsers = users.filter(u => u.id !== id);
    await updateUsersInDb(nextUsers);
    if (currentUser?.id === id) {
      setCurrentUser(null);
    }
  };

  const addRole = async (roleData: Omit<AppRole, 'id'>) => {
    const newRole: AppRole = {
      ...roleData,
      id: `role_${Date.now()}`
    };
    const nextRoles = [...roles, newRole];
    await updateRolesInDb(nextRoles);
  };

  const updateRole = async (updated: AppRole) => {
    const nextRoles = roles.map(r => r.id === updated.id ? updated : r);
    await updateRolesInDb(nextRoles);
  };

  const deleteRole = async (id: string) => {
    const roleToDelete = roles.find(r => r.id === id);
    if (roleToDelete?.isSystemAdmin) {
      throw new Error('لا يمكن حذف دور مدير النظام العام الافتراضي.');
    }
    const nextRoles = roles.filter(r => r.id !== id);
    await updateRolesInDb(nextRoles);
  };

  return (
    <AuthContext.Provider value={{
      currentUser,
      currentRole,
      isAuthenticated: !!currentUser,
      login,
      logout,
      hasPermission,
      getDataScope,
      getScopeTargetIds,
      getFieldPermission,
      users,
      roles,
      addUser,
      updateUser,
      deleteUser,
      addRole,
      updateRole,
      deleteRole
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
