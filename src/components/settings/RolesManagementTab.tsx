import React, { useState } from 'react';
import { 
  Shield, 
  Plus, 
  Pencil, 
  Trash2, 
  Check, 
  X, 
  Eye, 
  Edit, 
  Trash, 
  FileCheck2, 
  Download, 
  Lock, 
  UserCheck, 
  RotateCcw, 
  History, 
  Search, 
  Globe, 
  Building2, 
  User, 
  Sparkles, 
  ChevronDown, 
  ChevronUp, 
  Layers, 
  ShieldAlert, 
  CheckCircle2,
  Sliders,
  Table as TableIcon,
  LayoutGrid,
  Filter,
  CheckSquare,
  Square
} from 'lucide-react';
import { useAuth, AppRole, ALL_MODULE_IDS, ModulePermission, DataScope } from '../../context/AuthContext';
import { useAuditLog } from '../../context/AuditLogContext';

// Sectors for categorizing all 33 system modules and settings cards
const MODULE_SECTORS = [
  {
    id: 'strategic',
    title: 'القيادة والتخطيط الاستراتيجي والذكاء الاصطناعي',
    description: 'شاشات مركز القيادة، الهيكل التنظيمي، والتقارير التنفيذية والذكاء الاصطناعي',
    moduleIds: ['command_center', 'departments', 'reports', 'ai']
  },
  {
    id: 'operations',
    title: 'إدارة العمليات والمعاملات والاجتماعات واللجان',
    description: 'إدارة المراسلات الصادرة والواردة، الاجتماعات، اللجان، والمهام والتكليفات',
    moduleIds: ['correspondence', 'meetings', 'committees', 'tasks']
  },
  {
    id: 'projects_archive',
    title: 'إدارة المشاريع والسياسات والأرشيف الرقمي',
    description: 'تتبع المشاريع التشغيلية، دليل الوثائق والسياسات، والأرشيف الرقمي المركزي',
    moduleIds: ['projects', 'documents', 'archive']
  },
  {
    id: 'quality_risk',
    title: 'الجودة والاعتماد وسلامة المرضى والمخاطر',
    description: 'مؤشرات الأداء KPI، تقارير أحداث السلامة OVR، وسجل التقييم والمعالجة للمخاطر',
    moduleIds: ['quality', 'safety', 'risks']
  },
  {
    id: 'hr_clinical',
    title: 'الموارد البشرية والكوادر والخدمات السريرية',
    description: 'الملفات الوظيفية، الكوادر الطبية والإدارية، والخدمات السريرية المباشرة',
    moduleIds: ['hr', 'employees', 'clinical']
  },
  {
    id: 'system_core',
    title: 'إعدادات النظام العامة والحوكمة والأمان (System Governance Cards)',
    description: 'الشاشة الرئيسية للإعدادات، إدارة حسابات المستخدمين، مصفوفة الصلاحيات والأدوار، وسجلات التدقيق والأمان',
    moduleIds: ['system_settings', 'setting_general', 'setting_users', 'setting_roles', 'setting_audit', 'setting_security']
  },
  {
    id: 'system_modules_config',
    title: 'بطاقات تهيئة موديولات النظام (Modules Configuration Cards)',
    description: 'بطاقات إعدادات الهيكل، الموظفين، المهام، الجودة، المراسلات، الاجتماعات، والمخاطر',
    moduleIds: ['setting_org', 'setting_employees', 'setting_tasks', 'setting_quality', 'setting_correspondence', 'setting_meetings', 'setting_risks']
  },
  {
    id: 'system_tech',
    title: 'بطاقات التنبيهات والربط والبيانات (Tech & Automation Cards)',
    description: 'بطاقات قواعد وإشعارات النظام، الربط والتكامل البرمجي API، ومصمم السجلات الرقمية',
    moduleIds: ['setting_notifications', 'setting_integrations', 'setting_registry']
  }
];

export const RolesManagementTab: React.FC = () => {
  const { roles, addRole, updateRole, deleteRole, currentUser } = useAuth();
  const { logAction } = useAuditLog();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<AppRole | null>(null);

  const [roleName, setRoleName] = useState('');
  const [roleDescription, setRoleDescription] = useState('');
  const [permissions, setPermissions] = useState<Record<string, ModulePermission>>({});

  // View Mode inside Modal: 'table' (Matrix Table) or 'cards' (Cards view)
  const [matrixViewMode, setMatrixViewMode] = useState<'table' | 'cards'>('table');

  // Filter & UI states inside modal matrix
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSector, setSelectedSector] = useState<string>('all');
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});

  const initPermissionsForEditing = (role?: AppRole | null): Record<string, ModulePermission> => {
    const perm: Record<string, ModulePermission> = {};
    ALL_MODULE_IDS.forEach(m => {
      const existing = role?.permissions?.[m.id];
      if (existing) {
        perm[m.id] = {
          view: !!existing.view,
          create: !!existing.create,
          edit: !!existing.edit,
          delete: !!existing.delete,
          approve: !!existing.approve,
          export: existing.export !== undefined ? existing.export : !!existing.view,
          viewConfidential: !!existing.viewConfidential,
          assign: !!existing.assign,
          reopen: !!existing.reopen,
          viewAuditLog: !!existing.viewAuditLog,
          dataScope: existing.dataScope || (role?.isSystemAdmin ? 'all' : 'department')
        };
      } else {
        const isAdmin = !!role?.isSystemAdmin;
        perm[m.id] = {
          view: isAdmin,
          create: isAdmin,
          edit: isAdmin,
          delete: isAdmin,
          approve: isAdmin,
          export: isAdmin,
          viewConfidential: isAdmin,
          assign: isAdmin,
          reopen: isAdmin,
          viewAuditLog: isAdmin,
          dataScope: isAdmin ? 'all' : 'department'
        };
      }
    });
    return perm;
  };

  const handleOpenAdd = () => {
    setEditingRole(null);
    setRoleName('');
    setRoleDescription('');
    setPermissions(initPermissionsForEditing(null));
    setSearchQuery('');
    setSelectedSector('all');
    setMatrixViewMode('table');
    const exp: Record<string, boolean> = {};
    ALL_MODULE_IDS.forEach(m => { exp[m.id] = true; });
    setExpandedModules(exp);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (r: AppRole) => {
    setEditingRole(r);
    setRoleName(r.name);
    setRoleDescription(r.description);
    setPermissions(initPermissionsForEditing(r));
    setSearchQuery('');
    setSelectedSector('all');
    setMatrixViewMode('table');
    const exp: Record<string, boolean> = {};
    ALL_MODULE_IDS.forEach(m => { exp[m.id] = true; });
    setExpandedModules(exp);
    setIsModalOpen(true);
  };

  const handleTogglePermission = (moduleId: string, field: keyof Omit<ModulePermission, 'dataScope'>) => {
    setPermissions(prev => ({
      ...prev,
      [moduleId]: {
        ...prev[moduleId],
        [field]: !prev[moduleId]?.[field]
      }
    }));
  };

  const handleScopeChange = (moduleId: string, scope: DataScope) => {
    setPermissions(prev => ({
      ...prev,
      [moduleId]: {
        ...prev[moduleId],
        dataScope: scope
      }
    }));
  };

  const handleToggleColumn = (field: keyof Omit<ModulePermission, 'dataScope'>) => {
    // Check if all visible modules currently have this field enabled
    const visibleMods = getFilteredModules();
    const allEnabled = visibleMods.every(m => permissions[m.id]?.[field]);

    setPermissions(prev => {
      const next = { ...prev };
      visibleMods.forEach(m => {
        next[m.id] = {
          ...next[m.id],
          [field]: !allEnabled
        };
      });
      return next;
    });
  };

  const handleToggleAllForModule = (moduleId: string, enable: boolean) => {
    setPermissions(prev => ({
      ...prev,
      [moduleId]: {
        view: enable,
        create: enable,
        edit: enable,
        delete: enable,
        approve: enable,
        export: enable,
        viewConfidential: enable,
        assign: enable,
        reopen: enable,
        viewAuditLog: enable,
        dataScope: enable ? 'all' : 'department'
      }
    }));
  };

  const handleSetAllSystemPermissions = (enable: boolean) => {
    const updated: Record<string, ModulePermission> = {};
    ALL_MODULE_IDS.forEach(m => {
      updated[m.id] = {
        view: enable,
        create: enable,
        edit: enable,
        delete: enable,
        approve: enable,
        export: enable,
        viewConfidential: enable,
        assign: enable,
        reopen: enable,
        viewAuditLog: enable,
        dataScope: enable ? 'all' : 'own'
      };
    });
    setPermissions(updated);
  };

  // Preset Template Applicator
  const applyPresetTemplate = (presetType: 'dept_manager' | 'quality_officer' | 'auditor' | 'executive_staff') => {
    const updated: Record<string, ModulePermission> = {};

    ALL_MODULE_IDS.forEach(m => {
      if (presetType === 'dept_manager') {
        const isCoreOps = ['tasks', 'correspondence', 'meetings', 'committees', 'projects', 'employees', 'reports'].includes(m.id);
        updated[m.id] = {
          view: true,
          create: true,
          edit: isCoreOps,
          delete: false,
          approve: isCoreOps,
          export: true,
          viewConfidential: ['employees', 'hr', 'correspondence'].includes(m.id),
          assign: true,
          reopen: false,
          viewAuditLog: true,
          dataScope: 'department'
        };
      } else if (presetType === 'quality_officer') {
        const isQuality = ['quality', 'safety', 'risks', 'documents', 'reports', 'clinical'].includes(m.id);
        updated[m.id] = {
          view: true,
          create: isQuality,
          edit: isQuality,
          delete: ['risks', 'safety'].includes(m.id),
          approve: isQuality,
          export: true,
          viewConfidential: isQuality,
          assign: isQuality,
          reopen: isQuality,
          viewAuditLog: true,
          dataScope: 'all'
        };
      } else if (presetType === 'auditor') {
        updated[m.id] = {
          view: true,
          create: false,
          edit: false,
          delete: false,
          approve: false,
          export: true,
          viewConfidential: ['reports', 'documents', 'archive'].includes(m.id),
          assign: false,
          reopen: false,
          viewAuditLog: true,
          dataScope: 'all'
        };
      } else if (presetType === 'executive_staff') {
        const isPersonal = ['tasks', 'correspondence', 'meetings', 'archive'].includes(m.id);
        updated[m.id] = {
          view: true,
          create: isPersonal,
          edit: isPersonal,
          delete: false,
          approve: false,
          export: false,
          viewConfidential: false,
          assign: false,
          reopen: false,
          viewAuditLog: false,
          dataScope: 'own'
        };
      }
    });

    setPermissions(updated);
  };

  const toggleAccordion = (moduleId: string) => {
    setExpandedModules(prev => ({ ...prev, [moduleId]: !prev[moduleId] }));
  };

  const toggleAllAccordions = (expand: boolean) => {
    const exp: Record<string, boolean> = {};
    ALL_MODULE_IDS.forEach(m => { exp[m.id] = expand; });
    setExpandedModules(exp);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleName.trim()) {
      alert('يرجى كتابة اسم الدور الوظيفي.');
      return;
    }

    if (editingRole) {
      await updateRole({
        ...editingRole,
        name: roleName.trim(),
        description: roleDescription.trim(),
        permissions
      });

      await logAction({
        userId: currentUser?.id || 'usr-current',
        userName: currentUser?.name || 'مدير النظام',
        userEmail: currentUser?.email || 'admin@hospital.gov.sa',
        userRole: currentUser?.roleName || 'مدير النظام',
        department: currentUser?.department || 'إدارة تكنولوجيا المعلومات',
        module: 'الأدوار والصلاحيات',
        action: 'UPDATE',
        entityType: 'دور وظيفي',
        entityId: editingRole.id,
        entityName: roleName.trim(),
        description: `تحديث مصفوفة الصلاحيات والتراخيص لدور [${roleName.trim()}] عبر شاشة مصفوفة الصلاحيات التفصيلية.`,
        ipAddress: '192.168.1.104',
        deviceInfo: 'Web Console Client',
        severity: 'warning',
        status: 'success',
        changes: [
          { field: 'permissions', fieldLabel: 'مصفوفة الصلاحيات', oldValue: 'الصلاحيات السابقة', newValue: 'تم تحديث مصفوفة الأمان والموافقات' }
        ]
      });
    } else {
      const newRoleId = `role-${Date.now()}`;
      await addRole({
        name: roleName.trim(),
        description: roleDescription.trim(),
        permissions
      });

      await logAction({
        userId: currentUser?.id || 'usr-current',
        userName: currentUser?.name || 'مدير النظام',
        userEmail: currentUser?.email || 'admin@hospital.gov.sa',
        userRole: currentUser?.roleName || 'مدير النظام',
        department: currentUser?.department || 'إدارة تكنولوجيا المعلومات',
        module: 'الأدوار والصلاحيات',
        action: 'CREATE',
        entityType: 'دور وظيفي جديد',
        entityId: newRoleId,
        entityName: roleName.trim(),
        description: `إنشاء دور وظيفي جديد باسم [${roleName.trim()}] وتحديد مصفوفة تراخيص الوصول لكافة موديولات النظام.`,
        ipAddress: '192.168.1.104',
        deviceInfo: 'Web Console Client',
        severity: 'info',
        status: 'success',
        changes: [
          { field: 'name', fieldLabel: 'اسم الدور', oldValue: 'غير موجود', newValue: roleName.trim() },
          { field: 'description', fieldLabel: 'الوصف', oldValue: 'غير موجود', newValue: roleDescription.trim() }
        ]
      });
    }

    setIsModalOpen(false);
  };

  const handleDelete = async (r: AppRole) => {
    if (r.isSystemAdmin) {
      alert('لا يمكن حذف دور مدير النظام العام الافتراضي لحماية الوصول.');
      return;
    }
    if (confirm(`هل أنت تأكد من حذف الدور "${r.name}"؟`)) {
      try {
        await deleteRole(r.id);

        await logAction({
          userId: currentUser?.id || 'usr-current',
          userName: currentUser?.name || 'مدير النظام',
          userEmail: currentUser?.email || 'admin@hospital.gov.sa',
          userRole: currentUser?.roleName || 'مدير النظام',
          department: currentUser?.department || 'إدارة تكنولوجيا المعلومات',
          module: 'الأدوار والصلاحيات',
          action: 'DELETE',
          entityType: 'دور وظيفي',
          entityId: r.id,
          entityName: r.name,
          description: `حذف الدور الوظيفي [${r.name}] وإسقاط صلاحيات الموظفين المعينين عليه.`,
          ipAddress: '192.168.1.104',
          deviceInfo: 'Web Console Client',
          severity: 'critical',
          status: 'success',
          changes: [
            { field: 'role', fieldLabel: 'الدور الوظيفي', oldValue: r.name, newValue: 'تم الحذف النهائى' }
          ]
        });
      } catch (err: any) {
        alert(err.message || 'فشل حذف الدور.');
      }
    }
  };

  const countRoleGrantedPermissions = (r: AppRole) => {
    if (r.isSystemAdmin) return ALL_MODULE_IDS.length * 10;
    if (!r.permissions) return 0;
    let count = 0;
    Object.values(r.permissions).forEach(p => {
      if (p.view) count++;
      if (p.create) count++;
      if (p.edit) count++;
      if (p.delete) count++;
      if (p.approve) count++;
      if (p.export) count++;
      if (p.viewConfidential) count++;
      if (p.assign) count++;
      if (p.reopen) count++;
      if (p.viewAuditLog) count++;
    });
    return count;
  };

  // Calculate scope badges for role card
  const getRoleScopeSummary = (r: AppRole) => {
    if (r.isSystemAdmin) return { all: ALL_MODULE_IDS.length, dept: 0, own: 0 };
    if (!r.permissions) return { all: 0, dept: 0, own: ALL_MODULE_IDS.length };
    let all = 0, dept = 0, own = 0;
    Object.values(r.permissions).forEach(p => {
      if (p.dataScope === 'all') all++;
      else if (p.dataScope === 'department') dept++;
      else own++;
    });
    return { all, dept, own };
  };

  // Filter modules for matrix display inside modal
  const getFilteredModules = () => {
    return ALL_MODULE_IDS.filter(m => {
      if (selectedSector !== 'all') {
        const sec = MODULE_SECTORS.find(s => s.id === selectedSector);
        if (sec && !sec.moduleIds.includes(m.id)) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return m.label.toLowerCase().includes(q) || m.id.toLowerCase().includes(q);
      }
      return true;
    });
  };

  const filteredModulesList = getFilteredModules();

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Shield className="w-5 h-5 text-primary-600" />
            إدارة الأدوار ومصفوفة الصلاحيات التفصيلية (Permission Matrix)
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            مصفوفة تحكم شاملة لتخصيص عمليات (Create, Read, Update, Delete, Export, Approve) والبيانات السرية لكل موديول بشكل مستقل لكل دور وظيفي
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="bg-primary-600 hover:bg-primary-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2 shadow-sm transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة دور وظيفي مخصص جديد</span>
        </button>
      </div>

      {/* Roles Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {roles.map((role) => {
          const totalGranted = countRoleGrantedPermissions(role);
          const maxPossible = ALL_MODULE_IDS.length * 10;
          const percentage = Math.round((totalGranted / maxPossible) * 100);
          const scopes = getRoleScopeSummary(role);

          return (
            <div
              key={role.id}
              className="bg-white rounded-2xl p-5 border border-slate-200 hover:border-primary-300 transition-all shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 bg-primary-50 rounded-xl flex items-center justify-center text-primary-600 font-bold border border-primary-100">
                      <Shield className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
                        {role.name}
                        {role.isSystemAdmin && (
                          <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-bold border border-amber-200">
                            افتراضي
                          </span>
                        )}
                      </h4>
                    </div>
                  </div>

                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-primary-50 text-primary-700 border border-primary-100">
                    {percentage}% الصلاحيات
                  </span>
                </div>

                <p className="text-xs text-slate-500 my-3 leading-relaxed min-h-[36px]">
                  {role.description || 'لا يوجد وصف مضاف لهذا الدور.'}
                </p>

                {/* Progress bar */}
                <div className="w-full bg-slate-100 rounded-full h-2 mb-4 overflow-hidden">
                  <div
                    className="bg-primary-600 h-2 rounded-full transition-all duration-500"
                    style={{ width: `${percentage}%` }}
                  ></div>
                </div>

                {/* Scope Indicators */}
                <div className="grid grid-cols-3 gap-1.5 mb-3 text-[10px] text-center font-bold">
                  <div className="bg-emerald-50 border border-emerald-100 text-emerald-800 p-1.5 rounded-lg flex flex-col items-center">
                    <Globe className="w-3 h-3 text-emerald-600 mb-0.5" />
                    <span>منشأة كاملة: {scopes.all}</span>
                  </div>
                  <div className="bg-blue-50 border border-blue-100 text-blue-800 p-1.5 rounded-lg flex flex-col items-center">
                    <Building2 className="w-3 h-3 text-blue-600 mb-0.5" />
                    <span>القسم فقط: {scopes.dept}</span>
                  </div>
                  <div className="bg-slate-50 border border-slate-200 text-slate-700 p-1.5 rounded-lg flex flex-col items-center">
                    <User className="w-3 h-3 text-slate-500 mb-0.5" />
                    <span>شخصي فقط: {scopes.own}</span>
                  </div>
                </div>

                <div className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-100 flex items-center justify-between">
                  <span className="text-slate-400">مجموع إجراءات العمل المتاحة:</span>
                  <span className="font-bold text-slate-800">{totalGranted} / {maxPossible}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-4 mt-4 border-t border-slate-100 text-xs">
                <span className="text-slate-400 font-mono text-[10px]">ID: {role.id}</span>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenEdit(role)}
                    className="px-3 py-1.5 bg-primary-600 hover:bg-primary-700 text-white font-bold rounded-lg transition-colors flex items-center gap-1.5 text-xs shadow-xs cursor-pointer"
                  >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>تخصيص الصلاحيات</span>
                  </button>

                  {!role.isSystemAdmin && (
                    <button
                      onClick={() => handleDelete(role)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      title="حذف الدور"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Ultra Granular Permission Matrix Modal Editor */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-2 md:p-6 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-6xl w-full max-h-[94vh] flex flex-col overflow-hidden shadow-2xl border border-slate-100">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white p-4 md:p-5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary-600/30 rounded-xl flex items-center justify-center text-primary-400 border border-primary-500/30 shrink-0">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-base flex items-center gap-2">
                    {editingRole ? `مصفوفة صلاحيات الدور: ${editingRole.name}` : 'إضافة وتخصيص دور وظيفي جديد'}
                  </h4>
                  <p className="text-xs text-slate-400 font-normal">
                    تحكم دقيق جداً في مصفوفة العمليات (Create, Read, Update, Delete, Export, Approve) لكل موديول بشكل مستقل
                  </p>
                </div>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white p-1 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 md:p-6 space-y-5">
              {/* Role Info Input */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">اسم الدور الوظيفي *</label>
                  <input
                    type="text"
                    required
                    value={roleName}
                    onChange={(e) => setRoleName(e.target.value)}
                    placeholder="مثال: مدير إدارة الجودة، مشرف مراسلات، رئيس قسم"
                    className="w-full border border-slate-200 bg-white rounded-xl p-2.5 text-xs text-slate-800 outline-none focus:border-primary-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الوصف ومجال المسؤوليات</label>
                  <input
                    type="text"
                    value={roleDescription}
                    onChange={(e) => setRoleDescription(e.target.value)}
                    placeholder="بيان موجز للواجبات والصلاحيات الممنوحة لهذا المسار..."
                    className="w-full border border-slate-200 bg-white rounded-xl p-2.5 text-xs text-slate-800 outline-none focus:border-primary-500 font-medium"
                  />
                </div>
              </div>

              {/* Quick Presets Bar */}
              <div className="bg-primary-50/70 border border-primary-200/80 p-3.5 rounded-2xl space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-primary-900">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>قوالب تطبيق الصلاحيات الجاهزة بنقرة واحدة (Quick Presets):</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => applyPresetTemplate('dept_manager')}
                    className="px-3 py-1.5 bg-white hover:bg-primary-100 text-primary-800 border border-primary-200 rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                  >
                    <span>👔 قالب مدير قسم</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPresetTemplate('quality_officer')}
                    className="px-3 py-1.5 bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                  >
                    <span>🛡️ قالب مشرف جودة ومخاطر</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPresetTemplate('auditor')}
                    className="px-3 py-1.5 bg-white hover:bg-blue-100 text-blue-800 border border-blue-200 rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                  >
                    <span>📜 قالب مدقق ومراجع (عرض وتصدير)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyPresetTemplate('executive_staff')}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                  >
                    <span>👤 قالب موظف تنفيذي (شخصي)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetAllSystemPermissions(true)}
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold transition-all shadow-xs flex items-center gap-1 ltr:ml-auto rtl:mr-auto cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>تحديد كل الصلاحيات</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSetAllSystemPermissions(false)}
                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-xs font-bold transition-all cursor-pointer"
                  >
                    <span>إلغاء الكل</span>
                  </button>
                </div>
              </div>

              {/* Controls Header: Search, Sector Filter, & View Mode Switcher */}
              <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 bg-slate-100 p-3 rounded-2xl">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute ltr:left-3 rtl:right-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="بحث باسم الشاشة أو الموديول..."
                    className="w-full bg-white border border-slate-200 rounded-xl ltr:pl-9 rtl:pr-9 ltr:pr-3 rtl:pl-3 py-2 text-xs text-slate-800 outline-none focus:border-primary-500"
                  />
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
                  <select
                    value={selectedSector}
                    onChange={(e) => setSelectedSector(e.target.value)}
                    className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-bold outline-none cursor-pointer"
                  >
                    <option value="all">جميع قطاعات النظام (18 وحدة)</option>
                    {MODULE_SECTORS.map(sec => (
                      <option key={sec.id} value={sec.id}>{sec.title}</option>
                    ))}
                  </select>

                  {/* Matrix View Toggle */}
                  <div className="bg-white border border-slate-200 p-1 rounded-xl flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setMatrixViewMode('table')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                        matrixViewMode === 'table' ? 'bg-primary-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <TableIcon className="w-3.5 h-3.5" />
                      <span>جدول المصفوفة (Matrix Table)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setMatrixViewMode('cards')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                        matrixViewMode === 'cards' ? 'bg-primary-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                      <span>بطاقات تفصيلية</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* PERMISSION MATRIX VIEW MODE 1: STRUCTURED TABLE MATRIX */}
              {matrixViewMode === 'table' && (
                <div className="border border-slate-200 rounded-2xl overflow-x-auto shadow-xs bg-white">
                  <table className="w-full text-right border-collapse min-w-[900px]">
                    <thead>
                      <tr className="bg-slate-900 text-slate-200 text-xs font-bold border-b border-slate-800">
                        <th className="p-3.5 w-48 sticky ltr:left-0 rtl:right-0 bg-slate-900 z-10 border-l border-slate-800">
                          الموديول / الشاشة
                        </th>

                        {/* Read (View) */}
                        <th className="p-3 text-center border-l border-slate-800">
                          <button
                            type="button"
                            onClick={() => handleToggleColumn('view')}
                            className="inline-flex items-center gap-1 text-xs hover:text-primary-400 font-bold cursor-pointer"
                            title="انقر لتحديد/إلغاء عمود العرض للكل"
                          >
                            <Eye className="w-3.5 h-3.5 text-primary-400" />
                            <span>Read (العرض)</span>
                          </button>
                        </th>

                        {/* Create */}
                        <th className="p-3 text-center border-l border-slate-800">
                          <button
                            type="button"
                            onClick={() => handleToggleColumn('create')}
                            className="inline-flex items-center gap-1 text-xs hover:text-emerald-400 font-bold cursor-pointer"
                            title="انقر لتحديد/إلغاء عمود الإضافة للكل"
                          >
                            <Plus className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Create (الإضافة)</span>
                          </button>
                        </th>

                        {/* Update (Edit) */}
                        <th className="p-3 text-center border-l border-slate-800">
                          <button
                            type="button"
                            onClick={() => handleToggleColumn('edit')}
                            className="inline-flex items-center gap-1 text-xs hover:text-amber-400 font-bold cursor-pointer"
                            title="انقر لتحديد/إلغاء عمود التعديل للكل"
                          >
                            <Edit className="w-3.5 h-3.5 text-amber-400" />
                            <span>Update (التعديل)</span>
                          </button>
                        </th>

                        {/* Delete */}
                        <th className="p-3 text-center border-l border-slate-800">
                          <button
                            type="button"
                            onClick={() => handleToggleColumn('delete')}
                            className="inline-flex items-center gap-1 text-xs hover:text-rose-400 font-bold cursor-pointer"
                            title="انقر لتحديد/إلغاء عمود الحذف للكل"
                          >
                            <Trash className="w-3.5 h-3.5 text-rose-400" />
                            <span>Delete (الحذف)</span>
                          </button>
                        </th>

                        {/* Export */}
                        <th className="p-3 text-center border-l border-slate-800">
                          <button
                            type="button"
                            onClick={() => handleToggleColumn('export')}
                            className="inline-flex items-center gap-1 text-xs hover:text-purple-400 font-bold cursor-pointer"
                            title="انقر لتحديد/إلغاء عمود التصدير للكل"
                          >
                            <Download className="w-3.5 h-3.5 text-purple-400" />
                            <span>Export (التصدير)</span>
                          </button>
                        </th>

                        {/* Approve */}
                        <th className="p-3 text-center border-l border-slate-800">
                          <button
                            type="button"
                            onClick={() => handleToggleColumn('approve')}
                            className="inline-flex items-center gap-1 text-xs hover:text-blue-400 font-bold cursor-pointer"
                            title="انقر لتحديد/إلغاء عمود الاعتماد للكل"
                          >
                            <FileCheck2 className="w-3.5 h-3.5 text-blue-400" />
                            <span>Approve (الاعتماد)</span>
                          </button>
                        </th>

                        {/* Confidential & Advanced */}
                        <th className="p-3 text-center border-l border-slate-800">
                          <span className="text-xs font-bold text-slate-300">بيانات سرية</span>
                        </th>

                        {/* Scope */}
                        <th className="p-3 text-center w-36">
                          <span>نطاق البيانات (Scope)</span>
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-slate-100 text-xs">
                      {filteredModulesList.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="text-center py-8 text-slate-400">
                            لا توجد شاشات تطابق معايير البحث الحالية.
                          </td>
                        </tr>
                      ) : (
                        filteredModulesList.map((mod, idx) => {
                          const modPerm = permissions[mod.id] || {
                            view: false, create: false, edit: false, delete: false, approve: false,
                            export: false, viewConfidential: false, assign: false, reopen: false, viewAuditLog: false,
                            dataScope: 'department'
                          };

                          const isRowChecked = modPerm.view && modPerm.create && modPerm.edit && modPerm.delete && modPerm.export && modPerm.approve;

                          return (
                            <tr key={mod.id} className={idx % 2 === 0 ? 'bg-white hover:bg-slate-50/80' : 'bg-slate-50/40 hover:bg-slate-50'}>
                              {/* Module Name & Identifier */}
                              <td className="p-3 font-bold text-slate-800 sticky ltr:left-0 rtl:right-0 bg-white border-l border-slate-200 z-10 shadow-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <div>
                                    <div className="text-slate-900 font-bold">{mod.label}</div>
                                    <div className="text-[10px] text-slate-400 font-mono">{mod.id}</div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => handleToggleAllForModule(mod.id, !isRowChecked)}
                                    className="p-1 text-slate-400 hover:text-primary-600 hover:bg-primary-50 rounded transition-colors"
                                    title={isRowChecked ? 'إلغاء كل الصلاحيات لهذه الشاشة' : 'تحديد كل الصلاحيات لهذه الشاشة'}
                                  >
                                    {isRowChecked ? <CheckSquare className="w-4 h-4 text-primary-600" /> : <Square className="w-4 h-4" />}
                                  </button>
                                </div>
                              </td>

                              {/* Read / View */}
                              <td className="p-3 text-center border-l border-slate-100">
                                <label className="inline-flex items-center justify-center cursor-pointer p-1">
                                  <input
                                    type="checkbox"
                                    checked={modPerm.view}
                                    onChange={() => handleTogglePermission(mod.id, 'view')}
                                    className="w-4 h-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500 cursor-pointer"
                                  />
                                </label>
                              </td>

                              {/* Create */}
                              <td className="p-3 text-center border-l border-slate-100">
                                <label className="inline-flex items-center justify-center cursor-pointer p-1">
                                  <input
                                    type="checkbox"
                                    checked={modPerm.create}
                                    onChange={() => handleTogglePermission(mod.id, 'create')}
                                    className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                                  />
                                </label>
                              </td>

                              {/* Update / Edit */}
                              <td className="p-3 text-center border-l border-slate-100">
                                <label className="inline-flex items-center justify-center cursor-pointer p-1">
                                  <input
                                    type="checkbox"
                                    checked={modPerm.edit}
                                    onChange={() => handleTogglePermission(mod.id, 'edit')}
                                    className="w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500 cursor-pointer"
                                  />
                                </label>
                              </td>

                              {/* Delete */}
                              <td className="p-3 text-center border-l border-slate-100">
                                <label className="inline-flex items-center justify-center cursor-pointer p-1">
                                  <input
                                    type="checkbox"
                                    checked={modPerm.delete}
                                    onChange={() => handleTogglePermission(mod.id, 'delete')}
                                    className="w-4 h-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                                  />
                                </label>
                              </td>

                              {/* Export */}
                              <td className="p-3 text-center border-l border-slate-100">
                                <label className="inline-flex items-center justify-center cursor-pointer p-1">
                                  <input
                                    type="checkbox"
                                    checked={modPerm.export}
                                    onChange={() => handleTogglePermission(mod.id, 'export')}
                                    className="w-4 h-4 rounded border-slate-300 text-purple-600 focus:ring-purple-500 cursor-pointer"
                                  />
                                </label>
                              </td>

                              {/* Approve */}
                              <td className="p-3 text-center border-l border-slate-100">
                                <label className="inline-flex items-center justify-center cursor-pointer p-1">
                                  <input
                                    type="checkbox"
                                    checked={modPerm.approve}
                                    onChange={() => handleTogglePermission(mod.id, 'approve')}
                                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                  />
                                </label>
                              </td>

                              {/* Confidential Access */}
                              <td className="p-3 text-center border-l border-slate-100">
                                <label className="inline-flex items-center justify-center cursor-pointer p-1">
                                  <input
                                    type="checkbox"
                                    checked={modPerm.viewConfidential}
                                    onChange={() => handleTogglePermission(mod.id, 'viewConfidential')}
                                    className="w-4 h-4 rounded border-slate-300 text-rose-600 focus:ring-rose-500 cursor-pointer"
                                  />
                                </label>
                              </td>

                              {/* Data Scope Selector */}
                              <td className="p-2 text-center">
                                <select
                                  value={modPerm.dataScope || 'department'}
                                  onChange={(e) => handleScopeChange(mod.id, e.target.value as DataScope)}
                                  className="text-[11px] font-bold border border-slate-200 bg-white rounded-lg p-1 text-slate-800 outline-none focus:border-primary-500 cursor-pointer"
                                >
                                  <option value="all">🌐 منشأة كاملة</option>
                                  <option value="department">🏢 القسم فقط</option>
                                  <option value="own">👤 شخصي فقط</option>
                                </select>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* PERMISSION MATRIX VIEW MODE 2: DETAILED CARDS */}
              {matrixViewMode === 'cards' && (
                <div className="space-y-4">
                  {filteredModulesList.length === 0 ? (
                    <div className="text-center py-8 text-slate-400 text-xs bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                      لا توجد شاشات تطابق معايير البحث الحالية.
                    </div>
                  ) : (
                    filteredModulesList.map((mod) => {
                      const modPerm = permissions[mod.id] || {
                        view: false, create: false, edit: false, delete: false, approve: false,
                        export: false, viewConfidential: false, assign: false, reopen: false, viewAuditLog: false,
                        dataScope: 'department'
                      };

                      const isExpanded = expandedModules[mod.id] !== false;
                      const isAllChecked = modPerm.view && modPerm.create && modPerm.edit && modPerm.delete &&
                        modPerm.approve && modPerm.export && modPerm.viewConfidential &&
                        modPerm.assign && modPerm.reopen && modPerm.viewAuditLog;

                      return (
                        <div
                          key={mod.id}
                          className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs transition-all hover:border-slate-300"
                        >
                          {/* Module Accordion Header */}
                          <div className="bg-slate-50/80 p-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
                            <div
                              onClick={() => toggleAccordion(mod.id)}
                              className="flex items-center gap-2.5 cursor-pointer flex-1"
                            >
                              <button type="button" className="text-slate-500 hover:text-slate-800">
                                {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                              </button>
                              <span className="w-2.5 h-2.5 rounded-full bg-primary-600"></span>
                              <span className="font-bold text-slate-800 text-sm">{mod.label}</span>
                              <span className="text-[10px] text-slate-400 font-mono bg-slate-200/60 px-1.5 py-0.5 rounded">
                                {mod.id}
                              </span>
                            </div>

                            <div className="flex items-center gap-3">
                              {/* Data Scope Selector inside header */}
                              <div className="flex flex-wrap items-center gap-1 bg-white p-1 rounded-xl border border-slate-200 text-xs">
                                <span className="text-[10px] text-slate-400 px-1 font-bold">نطاق الرؤية:</span>
                                <button
                                  type="button"
                                  onClick={() => handleScopeChange(mod.id, 'all')}
                                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                                    modPerm.dataScope === 'all' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                                  }`}
                                >شامل (المنشأة)</button>
                                <button
                                  type="button"
                                  onClick={() => handleScopeChange(mod.id, 'branch')}
                                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                                    modPerm.dataScope === 'branch' ? 'bg-purple-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                                  }`}
                                >الفرع</button>
                                <button
                                  type="button"
                                  onClick={() => handleScopeChange(mod.id, 'department')}
                                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                                    modPerm.dataScope === 'department' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                                  }`}
                                >الإدارة التابع لها</button>
                                <button
                                  type="button"
                                  onClick={() => handleScopeChange(mod.id, 'section')}
                                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                                    modPerm.dataScope === 'section' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                                  }`}
                                >القسم/الشعبة</button>
                                <button
                                  type="button"
                                  onClick={() => handleScopeChange(mod.id, 'own')}
                                  className={`px-2 py-0.5 rounded-lg text-[10px] font-bold transition-all cursor-pointer ${
                                    modPerm.dataScope === 'own' ? 'bg-slate-700 text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                                  }`}
                                >بياناته الشخصية</button>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleToggleAllForModule(mod.id, !isAllChecked)}
                                className="text-[11px] font-bold text-primary-700 hover:text-primary-900 bg-primary-50 hover:bg-primary-100 px-2.5 py-1 rounded-lg border border-primary-200 transition-colors cursor-pointer"
                              >
                                {isAllChecked ? 'إلغاء هذا الموديول' : 'تحديد كل موديول'}
                              </button>
                            </div>
                          </div>

                          {/* Accordion Body: Granular Checkboxes */}
                          {isExpanded && (
                            <div className="p-4 space-y-4 bg-white">
                              {/* Section 1: Standard Operations (Create, Read, Update, Delete, Export, Approve) */}
                              <div>
                                <div className="text-[11px] font-bold text-slate-500 mb-2 flex items-center gap-1">
                                  <Layers className="w-3.5 h-3.5 text-primary-600" />
                                  <span>عمليات المصفوفة الأساسية (Create, Read, Update, Delete, Export, Approve):</span>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
                                  {/* View / Read */}
                                  <label className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-all select-none ${
                                    modPerm.view ? 'bg-primary-50 border-primary-200 text-primary-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-500'
                                  }`}>
                                    <input
                                      type="checkbox"
                                      checked={modPerm.view}
                                      onChange={() => handleTogglePermission(mod.id, 'view')}
                                      className="rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                                    />
                                    <Eye className="w-3.5 h-3.5 text-primary-600" />
                                    <span>Read (العرض)</span>
                                  </label>

                                  {/* Create */}
                                  <label className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-all select-none ${
                                    modPerm.create ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-500'
                                  }`}>
                                    <input
                                      type="checkbox"
                                      checked={modPerm.create}
                                      onChange={() => handleTogglePermission(mod.id, 'create')}
                                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                                    />
                                    <Plus className="w-3.5 h-3.5 text-emerald-600" />
                                    <span>Create (الإضافة)</span>
                                  </label>

                                  {/* Update / Edit */}
                                  <label className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-all select-none ${
                                    modPerm.edit ? 'bg-amber-50 border-amber-200 text-amber-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-500'
                                  }`}>
                                    <input
                                      type="checkbox"
                                      checked={modPerm.edit}
                                      onChange={() => handleTogglePermission(mod.id, 'edit')}
                                      className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                                    />
                                    <Edit className="w-3.5 h-3.5 text-amber-600" />
                                    <span>Update (التعديل)</span>
                                  </label>

                                  {/* Delete */}
                                  <label className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-all select-none ${
                                    modPerm.delete ? 'bg-rose-50 border-rose-200 text-rose-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-500'
                                  }`}>
                                    <input
                                      type="checkbox"
                                      checked={modPerm.delete}
                                      onChange={() => handleTogglePermission(mod.id, 'delete')}
                                      className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                                    />
                                    <Trash className="w-3.5 h-3.5 text-rose-600" />
                                    <span>Delete (الحذف)</span>
                                  </label>

                                  {/* Export */}
                                  <label className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-all select-none ${
                                    modPerm.export ? 'bg-purple-50 border-purple-200 text-purple-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-500'
                                  }`}>
                                    <input
                                      type="checkbox"
                                      checked={modPerm.export}
                                      onChange={() => handleTogglePermission(mod.id, 'export')}
                                      className="rounded border-slate-300 text-purple-600 focus:ring-purple-500"
                                    />
                                    <Download className="w-3.5 h-3.5 text-purple-600" />
                                    <span>Export (التصدير)</span>
                                  </label>

                                  {/* Approve */}
                                  <label className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-all select-none ${
                                    modPerm.approve ? 'bg-blue-50 border-blue-200 text-blue-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-500'
                                  }`}>
                                    <input
                                      type="checkbox"
                                      checked={modPerm.approve}
                                      onChange={() => handleTogglePermission(mod.id, 'approve')}
                                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                                    />
                                    <FileCheck2 className="w-3.5 h-3.5 text-blue-600" />
                                    <span>Approve (الاعتماد)</span>
                                  </label>
                                </div>
                              </div>

                              {/* Section 1.5: Field-Level Security (FLS) */}
                              <div className="pt-2 border-t border-slate-100">
                                <div className="text-[11px] font-bold text-slate-500 mb-2 flex items-center gap-1">
                                  <Layers className="w-3.5 h-3.5 text-emerald-600" />
                                  <span>أمن مستوى الحقول (Field-Level Security):</span>
                                </div>
                                <div className="text-[10px] text-slate-400 mb-2 font-medium">يتيح لك التحكم الكامل بإخفاء أو قراءة أو تعديل كل حقل داخل الشاشة (سيتم تطبيقها على الشاشات الرئيسية تباعاً).</div>
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                  {['title', 'priority', 'status', 'budget', 'assignee', 'confidential_notes'].map(field => (
                                    <div key={field} className="flex items-center justify-between p-1.5 rounded-lg border border-slate-100 bg-slate-50 text-[10px]">
                                      <span className="font-bold text-slate-700 truncate w-1/2">{field}</span>
                                      <select 
                                        className="bg-white border border-slate-200 rounded p-1 text-slate-600 outline-none w-1/2"
                                        value={modPerm.fields?.[field] || 'write'}
                                        onChange={(e) => {
                                          const val = e.target.value as 'hidden'|'read_only'|'write';
                                          setPermissions(prev => ({
                                            ...prev,
                                            [mod.id]: {
                                              ...prev[mod.id],
                                              fields: {
                                                ...(prev[mod.id]?.fields || {}),
                                                [field]: val
                                              }
                                            }
                                          }));
                                        }}
                                      >
                                        <option value="write">✏️ تعديل وإدخال</option>
                                        <option value="read_only">👁️ قراءة فقط</option>
                                        <option value="hidden">🚫 إخفاء تماماً</option>
                                      </select>
                                    </div>
                                  ))}
                                </div>
                              </div>
                              
                              {/* Section 2: Advanced Granular Capabilities */}
                              <div className="pt-2 border-t border-slate-100">
                                <div className="text-[11px] font-bold text-slate-500 mb-2 flex items-center gap-1">
                                  <ShieldAlert className="w-3.5 h-3.5 text-indigo-600" />
                                  <span>الصلاحيات المتقدمة والخاصة (Advanced Granular Flags):</span>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                                  {/* Confidential Access */}
                                  <label className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-all select-none ${
                                    modPerm.viewConfidential ? 'bg-rose-50 border-rose-200 text-rose-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-500'
                                  }`}>
                                    <input
                                      type="checkbox"
                                      checked={modPerm.viewConfidential}
                                      onChange={() => handleTogglePermission(mod.id, 'viewConfidential')}
                                      className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                                    />
                                    <Lock className="w-3.5 h-3.5 text-rose-600" />
                                    <span>بيانات سرية وحساسة</span>
                                  </label>

                                  {/* Assign / Delegate */}
                                  <label className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-all select-none ${
                                    modPerm.assign ? 'bg-indigo-50 border-indigo-200 text-indigo-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-500'
                                  }`}>
                                    <input
                                      type="checkbox"
                                      checked={modPerm.assign}
                                      onChange={() => handleTogglePermission(mod.id, 'assign')}
                                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                                    />
                                    <UserCheck className="w-3.5 h-3.5 text-indigo-600" />
                                    <span>إسناد وتوجيه</span>
                                  </label>

                                  {/* Reopen / Revoke */}
                                  <label className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-all select-none ${
                                    modPerm.reopen ? 'bg-orange-50 border-orange-200 text-orange-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-500'
                                  }`}>
                                    <input
                                      type="checkbox"
                                      checked={modPerm.reopen}
                                      onChange={() => handleTogglePermission(mod.id, 'reopen')}
                                      className="rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                                    />
                                    <RotateCcw className="w-3.5 h-3.5 text-orange-600" />
                                    <span>إعادة الفتح والتراجع</span>
                                  </label>

                                  {/* View Audit Log */}
                                  <label className={`flex items-center gap-2 p-2 rounded-xl border cursor-pointer transition-all select-none ${
                                    modPerm.viewAuditLog ? 'bg-cyan-50 border-cyan-200 text-cyan-900 font-bold' : 'bg-slate-50 border-slate-200 text-slate-500'
                                  }`}>
                                    <input
                                      type="checkbox"
                                      checked={modPerm.viewAuditLog}
                                      onChange={() => handleTogglePermission(mod.id, 'viewAuditLog')}
                                      className="rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
                                    />
                                    <History className="w-3.5 h-3.5 text-cyan-600" />
                                    <span>سجل التدقيق والتاريخ</span>
                                  </label>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* Modal Actions Footer */}
              <div className="pt-4 flex items-center justify-between border-t border-slate-100 shrink-0">
                <div className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-primary-600" />
                  <span>سيتم حفظ تغييرات مصفوفة الصلاحيات فوراً وتطبيقها عند دخول الموظفين المعنيين.</span>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 bg-slate-100 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-200 cursor-pointer"
                  >
                    إلغاء
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-primary-600 text-white rounded-xl text-xs font-bold hover:bg-primary-700 shadow-md cursor-pointer flex items-center gap-2"
                  >
                    <Check className="w-4 h-4" />
                    <span>حفظ وتطبيق مصفوفة الصلاحيات</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
