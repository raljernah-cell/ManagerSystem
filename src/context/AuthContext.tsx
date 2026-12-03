import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ModuleId } from '../types';
import {
  ApiError,
  ApiPermission,
  ApiProfile,
  api,
  refreshSession,
  setAccessToken,
} from '../api/client';
import { loadOrgEntities } from '../api/reference';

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
  /** Write-only: used when creating an account. The API never returns it. */
  password?: string;
  roleId: string;
  roleName: string;
  department: string;
  /** Owning org entity id; forms that need a required `orgId` FK read it here. */
  orgId?: string;
  /** Linked employee row, when the account has one (used as sender/owner). */
  employeeId?: string;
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

/** Kept for compatibility with code that still imports the former demo roles. */
export const DEFAULT_ROLES: AppRole[] = [];
export const DEFAULT_USERS: UserAccount[] = [];

const ACTION_MAP: Record<string, keyof ModulePermission> = {
  view: 'view',
  create: 'create',
  edit: 'edit',
  delete: 'delete',
  approve: 'approve',
  export: 'export',
  viewConfidential: 'viewConfidential',
  assign: 'assign',
  reopen: 'reopen',
  viewAuditLog: 'viewAuditLog',
};

function mapPermission(permission: ApiPermission): ModulePermission {
  return {
    view: permission.canView,
    create: permission.canCreate,
    edit: permission.canEdit,
    delete: permission.canDelete,
    approve: permission.canApprove,
    export: permission.canExport,
    viewConfidential: permission.canViewConfidential,
    assign: permission.canAssign,
    reopen: permission.canReopen,
    viewAuditLog: permission.canViewAuditLog,
    dataScope: permission.dataScope,
    scopeTargetIds: permission.scopeTargetIds,
    fields: permission.fields,
  };
}

function profileToUser(profile: ApiProfile): UserAccount {
  return {
    id: profile.id,
    username: profile.username,
    name: profile.fullName,
    email: profile.email,
    roleId: profile.roleId,
    roleName: profile.roleName,
    department: profile.org?.name ?? '',
    orgId: profile.org?.id,
    employeeId: profile.employee?.id ?? undefined,
    jobTitle: profile.jobTitle ?? undefined,
    status: 'active',
    lastLogin: profile.lastLoginAt ?? undefined,
  };
}

function profileToRole(profile: ApiProfile): AppRole {
  const permissions: Record<string, ModulePermission> = {};
  for (const permission of profile.permissions) permissions[permission.moduleId] = mapPermission(permission);
  return {
    id: profile.roleId,
    name: profile.roleName,
    description: '',
    isSystemAdmin: profile.isSystemAdmin,
    permissions,
  };
}

function mapApiUser(row: any): UserAccount {
  return {
    id: row.id,
    username: row.username,
    name: row.fullName,
    email: row.email,
    roleId: row.roleId,
    roleName: row.role?.name ?? '',
    department: row.primaryOrg?.name ?? '',
    orgId: row.primaryOrg?.id ?? undefined,
    employeeId: row.employeeId ?? undefined,
    jobTitle: row.jobTitle ?? undefined,
    phone: row.phone ?? undefined,
    status: row.status === 'inactive' || row.status === 'locked' ? 'inactive' : 'active',
    lastLogin: row.lastLoginAt ?? undefined,
    createdAt: row.createdAt ?? undefined,
  };
}

function mapApiRole(row: any): AppRole {
  const permissions: Record<string, ModulePermission> = {};
  for (const permission of row.permissions ?? []) {
    permissions[permission.moduleId] = {
      view: permission.canView,
      create: permission.canCreate,
      edit: permission.canEdit,
      delete: permission.canDelete,
      approve: permission.canApprove,
      export: permission.canExport,
      viewConfidential: permission.canViewConf,
      assign: permission.canAssign,
      reopen: permission.canReopen,
      viewAuditLog: permission.canViewAuditLog,
      dataScope: permission.dataScope,
      scopeTargetIds: (permission.targets ?? []).map((target: any) => target.orgEntityId),
      fields: Object.fromEntries((permission.fieldRules ?? []).map((rule: any) => [rule.fieldKey, rule.accessLevel])),
    };
  }
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? '',
    isSystemAdmin: row.isSystemAdmin,
    permissions,
  };
}

function rolesToApiPermissions(permissions: Record<string, ModulePermission>) {
  return ALL_MODULE_IDS.filter((module) => permissions[module.id]).map((module) => {
    const permission = permissions[module.id];
    return {
      moduleId: module.id,
      canView: !!permission.view,
      canCreate: !!permission.create,
      canEdit: !!permission.edit,
      canDelete: !!permission.delete,
      canApprove: !!permission.approve,
      canExport: !!permission.export,
      canViewConfidential: !!permission.viewConfidential,
      canAssign: !!permission.assign,
      canReopen: !!permission.reopen,
      canViewAuditLog: !!permission.viewAuditLog,
      dataScope: permission.dataScope ?? 'department',
      scopeTargetIds: permission.scopeTargetIds ?? [],
      fields: permission.fields ?? {},
    };
  });
}

function messageFrom(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return 'تعذر الاتصال بالخادم. تحقق من الشبكة وحاول مرة أخرى.';
}

interface AuthContextType {
  currentUser: UserAccount | null;
  currentRole: AppRole | null;
  isAuthenticated: boolean;
  isRestoring: boolean;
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
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [currentRole, setCurrentRole] = useState<AppRole | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [roles, setRoles] = useState<AppRole[]>([]);

  const applyProfile = useCallback((profile: ApiProfile) => {
    setCurrentUser(profileToUser(profile));
    setCurrentRole(profileToRole(profile));
  }, []);

  /** Session restore: the refresh token is an HttpOnly cookie, so a reload keeps the session. */
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const restored = await refreshSession();
        if (restored) {
          const profile = await api.get<ApiProfile>('/auth/me');
          if (mounted) applyProfile(profile);
        }
      } catch {
        // No valid session: remain on the login screen.
      } finally {
        if (mounted) setIsRestoring(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [applyProfile]);

  const canManageUsers = Boolean(currentRole?.isSystemAdmin || currentRole?.permissions['setting_users']?.view);
  const canManageRoles = Boolean(currentRole?.isSystemAdmin || currentRole?.permissions['setting_roles']?.view);

  const reloadUsers = useCallback(async () => {
    if (!canManageUsers) {
      setUsers([]);
      return;
    }
    try {
      const response = await api.get<{ items: any[] }>('/users?pageSize=100');
      setUsers((response.items ?? []).map(mapApiUser));
    } catch (error) {
      console.warn('users list unavailable', messageFrom(error));
      setUsers([]);
    }
  }, [canManageUsers]);

  const reloadRoles = useCallback(async () => {
    if (!canManageRoles) {
      setRoles([]);
      return;
    }
    try {
      const response = await api.get<{ items: any[] }>('/roles');
      setRoles((response.items ?? []).map(mapApiRole));
    } catch (error) {
      console.warn('roles list unavailable', messageFrom(error));
      setRoles([]);
    }
  }, [canManageRoles]);

  useEffect(() => {
    if (!currentUser) return;
    void reloadUsers();
    void reloadRoles();
  }, [currentUser?.id, reloadUsers, reloadRoles]);

  const login = async (usernameOrEmail: string, password: string) => {
    try {
      const response = await api.post<{ accessToken: string; user: any }>('/auth/login', {
        username: usernameOrEmail.trim(),
        password,
      });
      setAccessToken(response.accessToken);
      const profile = await api.get<ApiProfile>('/auth/me');
      applyProfile(profile);
      return { success: true };
    } catch (error) {
      setAccessToken(null);
      return { success: false, error: messageFrom(error) };
    }
  };

  const logout = () => {
    void api.post('/auth/logout').catch(() => undefined);
    setAccessToken(null);
    setCurrentUser(null);
    setCurrentRole(null);
    setUsers([]);
    setRoles([]);
  };

  const hasPermission = (moduleId: ModuleId, action: keyof ModulePermission = 'view'): boolean => {
    if (!currentUser) return false;
    if (currentRole?.isSystemAdmin) return true;
    const permission = currentRole?.permissions?.[moduleId];
    if (!permission) return false; // deny-by-default
    const key = ACTION_MAP[action as string];
    return key ? Boolean(permission[key]) : false;
  };

  const getScopeTargetIds = (moduleId: ModuleId): string[] | undefined => {
    if (!currentUser || currentRole?.isSystemAdmin) return undefined;
    return currentRole?.permissions?.[moduleId]?.scopeTargetIds;
  };

  const getFieldPermission = (moduleId: ModuleId, fieldName: string): 'hidden' | 'read_only' | 'write' => {
    if (!currentUser) return 'hidden';
    if (currentRole?.isSystemAdmin) return 'write';
    return currentRole?.permissions?.[moduleId]?.fields?.[fieldName] ?? 'write';
  };

  const getDataScope = (moduleId: ModuleId): DataScope => {
    if (!currentUser) return 'own';
    if (currentRole?.isSystemAdmin) return 'all';
    return currentRole?.permissions?.[moduleId]?.dataScope ?? 'department';
  };

  const resolveOrgId = async (departmentName: string | undefined): Promise<string | undefined> => {
    if (!departmentName) return undefined;
    try {
      const orgs = await loadOrgEntities();
      return orgs.find((org) => org.name === departmentName)?.id;
    } catch {
      return undefined;
    }
  };

  const addUser = async (userData: Omit<UserAccount, 'id' | 'createdAt'>) => {
    if (!userData.password || userData.password.length < 10) {
      throw new Error('كلمة المرور مطلوبة ويجب أن تكون 10 أحرف على الأقل (سياسة الخادم).');
    }
    await api.post('/users', {
      username: userData.username,
      email: userData.email,
      fullName: userData.name,
      password: userData.password,
      roleId: userData.roleId,
      jobTitle: userData.jobTitle,
      phone: userData.phone,
      primaryOrgId: await resolveOrgId(userData.department),
      status: userData.status === 'inactive' ? 'inactive' : 'active',
    });
    await reloadUsers();
  };

  const updateUser = async (updated: UserAccount) => {
    await api.patch(`/users/${updated.id}`, {
      fullName: updated.name,
      email: updated.email,
      jobTitle: updated.jobTitle,
      phone: updated.phone,
      roleId: updated.roleId,
      status: updated.status,
      primaryOrgId: await resolveOrgId(updated.department),
    });
    await reloadUsers();
    if (currentUser?.id === updated.id) {
      const profile = await api.get<ApiProfile>('/auth/me');
      applyProfile(profile);
    }
  };

  const deleteUser = async (id: string) => {
    // The API never hard-deletes accounts: it deactivates them and revokes sessions.
    await api.patch(`/users/${id}`, { status: 'inactive' });
    await reloadUsers();
    if (currentUser?.id === id) logout();
  };

  const addRole = async (roleData: Omit<AppRole, 'id'>) => {
    const code = `role_${Date.now()}`;
    await api.post('/roles', {
      code,
      name: roleData.name,
      description: roleData.description,
      permissions: rolesToApiPermissions(roleData.permissions),
    });
    await reloadRoles();
  };

  const updateRole = async (updated: AppRole) => {
    await api.patch(`/roles/${updated.id}`, {
      name: updated.name,
      description: updated.description,
      permissions: rolesToApiPermissions(updated.permissions),
    });
    await reloadRoles();
  };

  const deleteRole = async (_id: string) => {
    // No delete endpoint by design: roles are referenced by users and permissions.
    throw new Error('حذف الأدوار نهائياً غير متاح في واجهة PostgreSQL بعد؛ عطّل الدور من شاشة المستخدمين.');
  };

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        currentRole,
        isAuthenticated: !!currentUser,
        isRestoring,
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
        deleteRole,
      }}
    >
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
