import React, { useState } from 'react';
import { User, Users, Plus, Search, Filter, Pencil, Trash2, Shield, CheckCircle2, XCircle, KeyRound, Mail, Phone, Building2, UserPlus, X, Loader2 } from 'lucide-react';
import { useAuth, UserAccount } from '../../context/AuthContext';
import { useAuditLog } from '../../context/AuditLogContext';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { initialOrgChart } from '../../data';
import { OrgEntity } from '../../types';

export const UsersManagementTab: React.FC = () => {
  const { users, roles, addUser, updateUser, deleteUser, currentUser } = useAuth();
  const { logAction } = useAuditLog();
  const { data: departments } = useFirestoreCollection<OrgEntity>('departments', initialOrgChart);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserAccount | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [formData, setFormData] = useState({
    username: '',
    name: '',
    email: '',
    password: '',
    roleId: roles[0]?.id || '',
    department: departments[0]?.name || 'الإدارة العامة للشؤون السريرية',
    jobTitle: '',
    phone: '',
    status: 'active' as 'active' | 'inactive'
  });

  const handleOpenAdd = () => {
    setEditingUser(null);
    setFormData({
      username: '',
      name: '',
      email: '',
      password: '',
      roleId: roles[0]?.id || '',
      department: departments[0]?.name || 'الإدارة العامة للشؤون السريرية',
      jobTitle: '',
      phone: '',
      status: 'active'
    });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (u: UserAccount) => {
    setEditingUser(u);
    setFormData({
      username: u.username,
      name: u.name,
      email: u.email,
      password: u.password || '',
      roleId: u.roleId,
      department: u.department,
      jobTitle: u.jobTitle || '',
      phone: u.phone || '',
      status: u.status
    });
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.username.trim() || !formData.phone.trim()) {
      alert('يرجى ملء جميع الحقول المطلوبة (الاسم الكامل، اسم المستخدم، ورقم الهاتف/الجوال).');
      return;
    }

    const trimmedUsername = formData.username.trim().toLowerCase();
    const trimmedName = formData.name.trim().toLowerCase();
    const trimmedPhone = formData.phone.trim();
    const trimmedEmail = formData.email.trim().toLowerCase();

    // التحقق من تكرار اسم المستخدم
    const duplicateUsername = users.find(u => 
      u.id !== editingUser?.id && u.username.trim().toLowerCase() === trimmedUsername
    );
    if (duplicateUsername) {
      alert(`عذراً، اسم المستخدم (${formData.username.trim()}) مُسجل مسبقاً لمستخدم آخر. يرجى اختيار اسم مستخدم مختلف.`);
      return;
    }

    // التحقق من تكرار الاسم الكامل
    const duplicateName = users.find(u => 
      u.id !== editingUser?.id && u.name.trim().toLowerCase() === trimmedName
    );
    if (duplicateName) {
      alert(`عذراً، الاسم الكامل (${formData.name.trim()}) مكرر وموجود مسبقاً في النظام.`);
      return;
    }

    // التحقق من تكرار رقم الهاتف/الجوال
    if (trimmedPhone) {
      const duplicatePhone = users.find(u => 
        u.id !== editingUser?.id && u.phone && u.phone.trim() === trimmedPhone
      );
      if (duplicatePhone) {
        alert(`عذراً، رقم الهاتف/الجوال (${trimmedPhone}) مُسجل مسبقاً للمستخدم (${duplicatePhone.name}).`);
        return;
      }
    }

    // التحقق من تكرار البريد الإلكتروني عند إدخاله
    if (trimmedEmail) {
      const duplicateEmail = users.find(u => 
        u.id !== editingUser?.id && u.email && u.email.trim().toLowerCase() === trimmedEmail
      );
      if (duplicateEmail) {
        alert(`عذراً، البريد الإلكتروني (${formData.email.trim()}) مُسجل مسبقاً للمستخدم (${duplicateEmail.name}).`);
        return;
      }
    }

    setIsSaving(true);
    try {
      const selectedRole = roles.find(r => r.id === formData.roleId);
      const roleName = selectedRole?.name || 'مستخدم عادي';

      if (editingUser) {
        await updateUser({
          ...editingUser,
          username: formData.username.trim(),
          name: formData.name.trim(),
          email: formData.email.trim(),
          password: formData.password || editingUser.password,
          roleId: formData.roleId,
          roleName: roleName,
          department: formData.department.trim(),
          jobTitle: formData.jobTitle.trim(),
          phone: formData.phone.trim(),
          status: formData.status
        });

        await logAction({
          userId: currentUser?.id || 'usr-current',
          userName: currentUser?.name || 'مدير النظام',
          userEmail: currentUser?.email || 'admin@hospital.gov.sa',
          userRole: currentUser?.roleName || 'مدير النظام',
          department: currentUser?.department || 'إدارة تكنولوجيا المعلومات',
          module: 'إدارة المستخدمين',
          action: 'UPDATE',
          entityType: 'حساب مستخدم',
          entityId: editingUser.id,
          entityName: formData.name.trim(),
          description: `تحديث بيانات حساب المستخدم (${formData.name.trim()}) وتعديل المسمى الوظيفي والدور إلى [${roleName}].`,
          ipAddress: '192.168.1.104',
          deviceInfo: 'Web Console Client',
          severity: 'info',
          status: 'success',
          changes: [
            { field: 'roleName', fieldLabel: 'الدور الوظيفي', oldValue: editingUser.roleName, newValue: roleName },
            { field: 'department', fieldLabel: 'القسم', oldValue: editingUser.department, newValue: formData.department.trim() },
            { field: 'status', fieldLabel: 'الحالة', oldValue: editingUser.status, newValue: formData.status }
          ]
        });
      } else {
        const newUserId = `usr-${Date.now()}`;
        await addUser({
          username: formData.username.trim(),
          name: formData.name.trim(),
          email: formData.email.trim(),
          password: formData.password || '123456',
          roleId: formData.roleId,
          roleName: roleName,
          department: formData.department.trim(),
          jobTitle: formData.jobTitle.trim(),
          phone: formData.phone.trim(),
          status: formData.status
        });

        await logAction({
          userId: currentUser?.id || 'usr-current',
          userName: currentUser?.name || 'مدير النظام',
          userEmail: currentUser?.email || 'admin@hospital.gov.sa',
          userRole: currentUser?.roleName || 'مدير النظام',
          department: currentUser?.department || 'إدارة تكنولوجيا المعلومات',
          module: 'إدارة المستخدمين',
          action: 'CREATE',
          entityType: 'حساب مستخدم جديد',
          entityId: newUserId,
          entityName: formData.name.trim(),
          description: `إنشاء حساب مستخدم جديد باسم (${formData.name.trim()}) ومنحه دور [${roleName}] بقسم [${formData.department.trim()}].`,
          ipAddress: '192.168.1.104',
          deviceInfo: 'Web Console Client',
          severity: 'info',
          status: 'success',
          changes: [
            { field: 'username', fieldLabel: 'اسم المستخدم', oldValue: 'غير موجود', newValue: formData.username.trim() },
            { field: 'email', fieldLabel: 'البريد الإلكتروني', oldValue: 'غير موجود', newValue: formData.email.trim() },
            { field: 'roleName', fieldLabel: 'الدور الوظيفي', oldValue: 'غير موجود', newValue: roleName }
          ]
        });
      }

      setIsModalOpen(false);
    } catch (err) {
      console.error(err);
      alert('حدث خطأ أثناء حفظ البيانات، يرجى المحاولة مرة أخرى.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleStatus = async (u: UserAccount) => {
    const nextStatus = u.status === 'active' ? 'inactive' : 'active';
    await updateUser({ ...u, status: nextStatus });

    await logAction({
      userId: currentUser?.id || 'usr-current',
      userName: currentUser?.name || 'مدير النظام',
      userEmail: currentUser?.email || 'admin@hospital.gov.sa',
      userRole: currentUser?.roleName || 'مدير النظام',
      department: currentUser?.department || 'إدارة تكنولوجيا المعلومات',
      module: 'إدارة المستخدمين',
      action: 'UPDATE',
      entityType: 'حساب مستخدم',
      entityId: u.id,
      entityName: u.name,
      description: `تغيير حالة حساب المستخدم (${u.name}) إلى [${nextStatus === 'active' ? 'نشط' : 'معطل'}].`,
      ipAddress: '192.168.1.104',
      deviceInfo: 'Web Console Client',
      severity: 'warning',
      status: 'success',
      changes: [
        { field: 'status', fieldLabel: 'حالة الحساب', oldValue: u.status, newValue: nextStatus }
      ]
    });
  };

  const handleDelete = async (u: UserAccount) => {
    if (u.id === currentUser?.id) {
      alert('لا يمكنك حذف حسابك الشخصي الخالي الحالي.');
      return;
    }
    if (confirm(`هل أنت تأكد من حذف المستخدم "${u.name}"؟`)) {
      await deleteUser(u.id);

      await logAction({
        userId: currentUser?.id || 'usr-current',
        userName: currentUser?.name || 'مدير النظام',
        userEmail: currentUser?.email || 'admin@hospital.gov.sa',
        userRole: currentUser?.roleName || 'مدير النظام',
        department: currentUser?.department || 'إدارة تكنولوجيا المعلومات',
        module: 'إدارة المستخدمين',
        action: 'DELETE',
        entityType: 'حساب مستخدم',
        entityId: u.id,
        entityName: u.name,
        description: `حذف حساب المستخدم النهائي (${u.name}) واسم المستخدم (${u.username}) من قاعدة البيانات.`,
        ipAddress: '192.168.1.104',
        deviceInfo: 'Web Console Client',
        severity: 'critical',
        status: 'success',
        changes: [
          { field: 'account', fieldLabel: 'حساب المستخدم', oldValue: u.name, newValue: 'موضوع في سلة المحذوفات / تم الحذف' }
        ]
      });
    }
  };

  const filteredUsers = users.filter(u => {
    const matchesSearch = 
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.username.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase()) ||
      u.department.toLowerCase().includes(search.toLowerCase());

    const matchesRole = roleFilter === 'all' || u.roleId === roleFilter;
    const matchesStatus = statusFilter === 'all' || u.status === statusFilter;

    return matchesSearch && matchesRole && matchesStatus;
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Top Banner & Action Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <Users className="w-5 h-5 text-primary-600" />
            إدارة حسابات المستخدمين
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            إضافة وتعديل بيانات الدخول للموظفين وتعيين الأدوار والصلاحيات المخصصة
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="bg-primary-600 hover:bg-primary-700 text-white font-bold px-4 py-2.5 rounded-xl text-sm flex items-center gap-2 shadow-sm transition-all cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>إضافة مستخدم جديد</span>
        </button>
      </div>

      {/* Filters Bar */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-100">
        <div className="relative">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث باسم المستخدم، الإيميل، أو الإدارة..."
            className="w-full ltr:pl-9 rtl:pr-9 py-2 px-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none focus:border-primary-500"
          />
          <Search className="w-4 h-4 text-slate-400 absolute ltr:left-3 rtl:right-3 top-2.5" />
        </div>

        <div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full py-2 px-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 outline-none focus:border-primary-500"
          >
            <option value="all">جميع الأدوار والمسؤوليات</option>
            {roles.map(r => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </select>
        </div>

        <div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full py-2 px-3 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 outline-none focus:border-primary-500"
          >
            <option value="all">جميع الحالات (نشط والمعطل)</option>
            <option value="active">الحسابات النشطة فقط</option>
            <option value="inactive">الحسابات المعطلة فقط</option>
          </select>
        </div>
      </div>

      {/* Users Grid Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredUsers.map((u) => {
          const isCurrent = currentUser?.id === u.id;
          return (
            <div
              key={u.id}
              className={`bg-white rounded-2xl p-5 border transition-all duration-200 hover:shadow-md relative flex flex-col justify-between ${
                isCurrent ? 'border-primary-500 ring-2 ring-primary-100' : 'border-slate-200'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 bg-primary-600 rounded-xl flex items-center justify-center text-white font-bold text-lg shadow-sm shrink-0">
                      {u.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h4 className="font-bold text-slate-800 text-sm truncate">{u.name}</h4>
                        {isCurrent && (
                          <span className="text-[10px] bg-primary-100 text-primary-700 px-1.5 py-0.5 rounded font-bold">
                            أنت
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 font-mono">@{u.username}</p>
                    </div>
                  </div>

                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0 ${
                    u.status === 'active' 
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                  }`}>
                    {u.status === 'active' ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <XCircle className="w-3 h-3 text-rose-600" />
                    )}
                    {u.status === 'active' ? 'نشط' : 'معطل'}
                  </span>
                </div>

                <div className="space-y-2 text-xs text-slate-600 my-4 bg-slate-50 p-3 rounded-xl border border-slate-100">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-medium">الدور / الصلاحية:</span>
                    <span className="font-bold text-primary-700 bg-primary-50 px-2 py-0.5 rounded border border-primary-100">
                      {u.roleName}
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-medium">القسم والجهة:</span>
                    <span className="font-semibold text-slate-800 truncate max-w-[160px]" title={u.department}>
                      {u.department}
                    </span>
                  </div>

                  {u.email && (
                    <div className="flex items-center gap-1.5 text-slate-500 pt-1 border-t border-slate-200/60">
                      <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{u.email}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Actions Footer */}
              <div className="flex items-center justify-between pt-3 border-t border-slate-100 text-xs">
                <span className="text-[10px] text-slate-400">
                  آخر دخول: {u.lastLogin || 'غير معروف'}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleToggleStatus(u)}
                    className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
                    title={u.status === 'active' ? 'تعطيل الحساب' : 'تفعيل الحساب'}
                  >
                    {u.status === 'active' ? <XCircle className="w-4 h-4 text-amber-600" /> : <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                  </button>

                  <button
                    onClick={() => handleOpenEdit(u)}
                    className="p-1.5 text-slate-500 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                    title="تعديل المستخدم"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  {!isCurrent && (
                    <button
                      onClick={() => handleDelete(u)}
                      className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      title="حذف الحساب"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}

        {filteredUsers.length === 0 && (
          <div className="col-span-full py-12 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-slate-400">
            <User className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm font-bold text-slate-600">لا يوجد مستخدمين يطابقون خيارات البحث</p>
          </div>
        )}
      </div>

      {/* Modal Add/Edit User */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-100">
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
              <h4 className="font-bold text-sm flex items-center gap-2">
                <User className="w-4 h-4 text-primary-400" />
                {editingUser ? 'تعديل بيانات المستخدم' : 'إضافة حساب مستخدم جديد'}
              </h4>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الاسم الكامل *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="د. أحمد علي"
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 outline-none focus:border-primary-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">اسم المستخدم للدخول *</label>
                  <input
                    type="text"
                    required
                    value={formData.username}
                    onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                    placeholder="ahmed_a"
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 outline-none focus:border-primary-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">البريد الإلكتروني (اختياري)</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="ahmed@college.edu.sa"
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 outline-none focus:border-primary-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">كلمة المرور</label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    placeholder={editingUser ? 'اتركها فارغة للإبقاء عليها' : '123456'}
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 outline-none focus:border-primary-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">الدور والصلاحيات *</label>
                  <select
                    value={formData.roleId}
                    onChange={(e) => setFormData({ ...formData, roleId: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 outline-none focus:border-primary-500 bg-white"
                  >
                    {roles.map(r => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">حالة الحساب</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 outline-none focus:border-primary-500 bg-white"
                  >
                    <option value="active">نشط (يمكنه الدخول)</option>
                    <option value="inactive">معطل (ممنوع من الدخول)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">القسم / الإدارة *</label>
                  <select
                    required
                    value={formData.department}
                    onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 outline-none focus:border-primary-500 bg-white font-medium cursor-pointer"
                  >
                    <option value="" disabled>اختر من الهيكل التنظيمي...</option>
                    <option value="عام (جميع أقسام المنشأة)" className="font-bold text-primary-700 bg-primary-50">
                      🌐 عام (جميع أقسام المنشأة)
                    </option>
                    {departments.map((dept) => (
                      <option key={dept.id} value={dept.name}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">المسمى الوظيفي</label>
                  <input
                    type="text"
                    value={formData.jobTitle}
                    onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
                    placeholder="رئيس قسم"
                    className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 outline-none focus:border-primary-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">رقم الهاتف / الجوال *</label>
                <input
                  type="tel"
                  required
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  placeholder="0512345678"
                  className="w-full border border-slate-200 rounded-xl p-2.5 text-xs text-slate-800 outline-none focus:border-primary-500"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-600 rounded-xl text-xs font-bold hover:bg-slate-200"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-primary-600 text-white rounded-xl text-xs font-bold hover:bg-primary-700 shadow-sm disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>جاري الحفظ...</span>
                    </>
                  ) : (
                    <span>حفظ البيانات</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
