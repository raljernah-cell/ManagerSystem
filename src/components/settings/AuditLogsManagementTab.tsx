import React, { useState } from 'react';
import { 
  History, 
  Search, 
  Filter, 
  Download, 
  Trash2, 
  Plus, 
  Edit, 
  Trash, 
  FileCheck2, 
  Lock, 
  ShieldAlert, 
  User, 
  Clock, 
  Calendar, 
  Laptop, 
  Globe, 
  Layers, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  Info, 
  Eye, 
  RefreshCw, 
  FileSpreadsheet, 
  Printer, 
  X,
  Sliders,
  ChevronDown,
  Sparkles,
  ShieldCheck,
  Building2,
  Database
} from 'lucide-react';
import { useAuditLog, AuditLogEntry, AuditLogAction, AuditLogSeverity } from '../../context/AuditLogContext';
import { useAuth } from '../../context/AuthContext';

export const AuditLogsManagementTab: React.FC = () => {
  const { auditLogs, logAction, clearAuditLogs, deleteAuditLog } = useAuditLog();
  const { currentUser } = useAuth();

  // Search & Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAction, setSelectedAction] = useState<string>('all');
  const [selectedModule, setSelectedModule] = useState<string>('all');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('all');
  const [selectedDateRange, setSelectedDateRange] = useState<string>('all');

  // Detail Modal State
  const [selectedLog, setSelectedLog] = useState<AuditLogEntry | null>(null);

  // Filter logs logic
  const filteredLogs = auditLogs.filter(log => {
    // Action filter
    if (selectedAction !== 'all' && log.action !== selectedAction) return false;

    // Module filter
    if (selectedModule !== 'all' && log.module !== selectedModule) return false;

    // Severity filter
    if (selectedSeverity !== 'all' && log.severity !== selectedSeverity) return false;

    // Date range filter
    if (selectedDateRange !== 'all') {
      const logDate = new Date(log.timestamp);
      const now = new Date();
      if (selectedDateRange === 'today') {
        if (logDate.toDateString() !== now.toDateString()) return false;
      } else if (selectedDateRange === '7days') {
        const diffDays = (now.getTime() - logDate.getTime()) / (1000 * 3600 * 24);
        if (diffDays > 7) return false;
      } else if (selectedDateRange === '30days') {
        const diffDays = (now.getTime() - logDate.getTime()) / (1000 * 3600 * 24);
        if (diffDays > 30) return false;
      }
    }

    // Free text search
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        log.userName.toLowerCase().includes(q) ||
        log.userEmail.toLowerCase().includes(q) ||
        log.module.toLowerCase().includes(q) ||
        log.entityName.toLowerCase().includes(q) ||
        log.entityType.toLowerCase().includes(q) ||
        log.description.toLowerCase().includes(q) ||
        log.id.toLowerCase().includes(q)
      );
    }

    return true;
  });

  // Calculate KPIs
  const totalCount = auditLogs.length;
  const createCount = auditLogs.filter(l => l.action === 'CREATE').length;
  const updateCount = auditLogs.filter(l => l.action === 'UPDATE').length;
  const deleteCount = auditLogs.filter(l => l.action === 'DELETE').length;
  const approveCount = auditLogs.filter(l => l.action === 'APPROVE' || l.action === 'EXPORT').length;
  const securityCount = auditLogs.filter(l => l.severity === 'critical' || l.severity === 'warning').length;

  // Badge render helpers
  const getActionBadge = (action: AuditLogAction) => {
    switch (action) {
      case 'CREATE':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200">
            <Plus className="w-3 h-3 text-emerald-600" />
            <span>CREATE (إضافة)</span>
          </span>
        );
      case 'UPDATE':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
            <Edit className="w-3 h-3 text-amber-600" />
            <span>UPDATE (تعديل)</span>
          </span>
        );
      case 'DELETE':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-rose-50 text-rose-800 border border-rose-200">
            <Trash className="w-3 h-3 text-rose-600" />
            <span>DELETE (حذف)</span>
          </span>
        );
      case 'APPROVE':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 border border-blue-200">
            <FileCheck2 className="w-3 h-3 text-blue-600" />
            <span>APPROVE (اعتماد)</span>
          </span>
        );
      case 'EXPORT':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-purple-50 text-purple-800 border border-purple-200">
            <Download className="w-3 h-3 text-purple-600" />
            <span>EXPORT (تصدير)</span>
          </span>
        );
      case 'LOGIN':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-800 border border-indigo-200">
            <Lock className="w-3 h-3 text-indigo-600" />
            <span>LOGIN (دخول)</span>
          </span>
        );
      case 'SECURITY':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-rose-100 text-rose-900 border border-rose-300">
            <ShieldAlert className="w-3 h-3 text-rose-600" />
            <span>SECURITY (أمان)</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 border border-slate-200">
            <span>{action}</span>
          </span>
        );
    }
  };

  const getSeverityBadge = (severity: AuditLogSeverity) => {
    switch (severity) {
      case 'critical':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-rose-600 text-white shadow-2xs">
            <AlertTriangle className="w-3 h-3" />
            <span>حرج (Critical)</span>
          </span>
        );
      case 'warning':
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 border border-amber-200">
            <Info className="w-3 h-3 text-amber-600" />
            <span>تحذير (Warning)</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 border border-slate-200">
            <span>عادي (Info)</span>
          </span>
        );
    }
  };

  // Helper to test simulate new audit log insertion
  const handleSimulateNewAuditLog = async () => {
    await logAction({
      userId: currentUser?.id || 'usr-current',
      userName: currentUser?.name || 'مستخدم النظام الحالي',
      userEmail: currentUser?.email || 'user@hospital.gov.sa',
      userRole: currentUser?.roleName || 'مدير النظام',
      department: currentUser?.department || 'إدارة تكنولوجيا المعلومات',
      module: 'إعدادات النظام',
      action: 'UPDATE',
      entityType: 'تحديث سجل التدقيق',
      entityId: `TEST-${Date.now()}`,
      entityName: 'اختبار محاكاة سجل تدقيق جديد',
      description: 'تسجيل عملية اختبارية مباشرة في موديول سجلات التدقيق والأمان للتأكد من المزامنة الفورية.',
      ipAddress: '192.168.1.150',
      deviceInfo: 'Chrome 126 / Web Environment',
      severity: 'info',
      status: 'success',
      changes: [
        { field: 'auditModule', fieldLabel: 'موديول سجلات التدقيق', oldValue: 'عادي', newValue: 'مفعل ومحدث' }
      ]
    });
  };

  const handleExportCSV = () => {
    const headers = ['المعرف', 'التاريخ والوقت', 'اسم المستخدم', 'الدور الوظيفي', 'الموديول', 'نوع العملية', 'الكيان المتأثر', 'التفاصيل', 'عنوان IP'];
    const rows = filteredLogs.map(l => [
      l.id,
      `${l.formattedDate} ${l.formattedTime}`,
      l.userName,
      l.userRole,
      l.module,
      l.action,
      `"${l.entityName}"`,
      `"${l.description}"`,
      l.ipAddress
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Audit_Logs_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleClearAll = async () => {
    if (confirm('هل أنت متأكد من مسح جميع سجلات التدقيق والأمان المترسخة؟ هذه العملية لا يمكن التراجع عنها.')) {
      await clearAuditLogs();
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <h3 className="text-lg font-bold text-slate-800 flex items-center gap-2">
            <History className="w-5 h-5 text-primary-600" />
            سجلات التدقيق والأمان المتقدمة (Audit Logs Engine)
          </h3>
          <p className="text-xs text-slate-500 mt-1">
            سجل تاريخي كامل لتتبع إجراءات كافة المستخدمين (Create, Update, Delete, Approve) والشفافية الأمنية
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleSimulateNewAuditLog}
            className="bg-primary-50 hover:bg-primary-100 text-primary-700 border border-primary-200 font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
            title="إضافة حدث اختباري لتجربة السجل المباشر"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>محاكاة سجل جديد</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>تصدير Excel / CSV</span>
          </button>

          <button
            onClick={handleClearAll}
            className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer"
            title="مسح كافة سجلات التدقيق"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>تفريغ السجل</span>
          </button>
        </div>
      </div>

      {/* Audit Stats Dashboard Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {/* Total Operations */}
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] font-bold text-slate-400 mb-1 flex items-center justify-between">
            <span>إجمالي الإجراءات</span>
            <Database className="w-3.5 h-3.5 text-primary-600" />
          </div>
          <div className="text-xl font-bold text-slate-800">{totalCount}</div>
          <div className="text-[10px] text-slate-400 mt-1">سجل موثق بالنظام</div>
        </div>

        {/* Create Operations */}
        <div className="bg-emerald-50/60 p-3.5 rounded-2xl border border-emerald-100 shadow-2xs">
          <div className="text-[11px] font-bold text-emerald-700 mb-1 flex items-center justify-between">
            <span>عمليات الإضافة (Create)</span>
            <Plus className="w-3.5 h-3.5 text-emerald-600" />
          </div>
          <div className="text-xl font-bold text-emerald-900">{createCount}</div>
          <div className="text-[10px] text-emerald-600 mt-1">إنشاء سجلات جديدة</div>
        </div>

        {/* Update Operations */}
        <div className="bg-amber-50/60 p-3.5 rounded-2xl border border-amber-100 shadow-2xs">
          <div className="text-[11px] font-bold text-amber-700 mb-1 flex items-center justify-between">
            <span>عمليات التعديل (Update)</span>
            <Edit className="w-3.5 h-3.5 text-amber-600" />
          </div>
          <div className="text-xl font-bold text-amber-900">{updateCount}</div>
          <div className="text-[10px] text-amber-600 mt-1">تحديث الخصائص والمشاهد</div>
        </div>

        {/* Delete Operations */}
        <div className="bg-rose-50/60 p-3.5 rounded-2xl border border-rose-100 shadow-2xs">
          <div className="text-[11px] font-bold text-rose-700 mb-1 flex items-center justify-between">
            <span>عمليات الحذف (Delete)</span>
            <Trash className="w-3.5 h-3.5 text-rose-600" />
          </div>
          <div className="text-xl font-bold text-rose-900">{deleteCount}</div>
          <div className="text-[10px] text-rose-600 mt-1">إلغاء واستبعاد بيانات</div>
        </div>

        {/* Approvals & Exports */}
        <div className="bg-blue-50/60 p-3.5 rounded-2xl border border-blue-100 shadow-2xs">
          <div className="text-[11px] font-bold text-blue-700 mb-1 flex items-center justify-between">
            <span>الاعتماد والتصدير</span>
            <FileCheck2 className="w-3.5 h-3.5 text-blue-600" />
          </div>
          <div className="text-xl font-bold text-blue-900">{approveCount}</div>
          <div className="text-[10px] text-blue-600 mt-1">اعتماد وتنزيل تقارير</div>
        </div>

        {/* Security Events */}
        <div className="bg-purple-50/60 p-3.5 rounded-2xl border border-purple-100 shadow-2xs">
          <div className="text-[11px] font-bold text-purple-700 mb-1 flex items-center justify-between">
            <span>تنبيهات أمان وحرجة</span>
            <ShieldAlert className="w-3.5 h-3.5 text-purple-600" />
          </div>
          <div className="text-xl font-bold text-purple-900">{securityCount}</div>
          <div className="text-[10px] text-purple-600 mt-1">احداث تستدعي التدقيق</div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-slate-100 p-3.5 rounded-2xl space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
          {/* Search Box */}
          <div className="relative md:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute ltr:left-3 rtl:right-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="بحث باسم الموظف، البريد، الموديول، السجل..."
              className="w-full bg-white border border-slate-200 rounded-xl ltr:pl-9 rtl:pr-9 ltr:pr-3 rtl:pl-3 py-2 text-xs text-slate-800 outline-none focus:border-primary-500 font-medium"
            />
          </div>

          {/* Operation Action Filter */}
          <div>
            <select
              value={selectedAction}
              onChange={(e) => setSelectedAction(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-bold outline-none cursor-pointer"
            >
              <option value="all">جميع العمليات (Operations)</option>
              <option value="CREATE">➕ CREATE (إضافة)</option>
              <option value="UPDATE">✏️ UPDATE (تعديل)</option>
              <option value="DELETE">🗑️ DELETE (حذف)</option>
              <option value="APPROVE">📑 APPROVE (اعتماد)</option>
              <option value="EXPORT">📥 EXPORT (تصدير)</option>
              <option value="LOGIN">🔑 LOGIN (تسجيل دخول)</option>
              <option value="SECURITY">🛡️ SECURITY (أمان)</option>
            </select>
          </div>

          {/* Module Filter */}
          <div>
            <select
              value={selectedModule}
              onChange={(e) => setSelectedModule(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-bold outline-none cursor-pointer"
            >
              <option value="all">جميع الموديولات (Modules)</option>
              <option value="إدارة المستخدمين">إدارة المستخدمين</option>
              <option value="الأدوار والصلاحيات">الأدوار والصلاحيات</option>
              <option value="إدارة المهام">إدارة المهام والتكليفات</option>
              <option value="المراسلات والمعاملات">المراسلات والمعاملات</option>
              <option value="إدارة المخاطر">إدارة المخاطر والتقييم</option>
              <option value="إدارة الجودة ومؤشرات الأداء">إدارة الجودة والمؤشرات</option>
              <option value="إعدادات النظام">إعدادات النظام</option>
              <option value="الأمن والوصول">الأمن والوصول</option>
            </select>
          </div>

          {/* Date Filter */}
          <div>
            <select
              value={selectedDateRange}
              onChange={(e) => setSelectedDateRange(e.target.value)}
              className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-700 font-bold outline-none cursor-pointer"
            >
              <option value="all">كل الأوقات</option>
              <option value="today">سجلات اليوم فقط</option>
              <option value="7days">آخر 7 أيام</option>
              <option value="30days">آخر 30 يوم</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Audit Logs Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs min-w-[950px]">
            <thead>
              <tr className="bg-slate-900 text-slate-200 font-bold border-b border-slate-800">
                <th className="p-3.5 w-32">المعرف / التوقيت</th>
                <th className="p-3.5">المستخدم والجهة</th>
                <th className="p-3.5">الموديول / السجل المتأثر</th>
                <th className="p-3.5 text-center">نوع العملية (Operation)</th>
                <th className="p-3.5">وصف الإجراء المتخذ</th>
                <th className="p-3.5 text-center">الأهمية</th>
                <th className="p-3.5 text-center w-24">تفاصيل</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-12 text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <History className="w-8 h-8 text-slate-300" />
                      <p className="font-bold">لا توجد سجلات تدقيق تطابق معايير البحث والفلترة الحالية.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                    onClick={() => setSelectedLog(log)}
                  >
                    {/* Timestamp & ID */}
                    <td className="p-3 font-mono">
                      <div className="text-slate-800 font-bold text-[11px]">{log.id}</div>
                      <div className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                        <Clock className="w-3 h-3 text-slate-400" />
                        <span>{log.formattedTime}</span>
                      </div>
                      <div className="text-[10px] text-slate-400">{log.formattedDate}</div>
                    </td>

                    {/* User Info */}
                    <td className="p-3">
                      <div className="font-bold text-slate-800">{log.userName}</div>
                      <div className="text-[10px] text-slate-500">{log.userRole}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{log.department}</div>
                    </td>

                    {/* Module & Affected Entity */}
                    <td className="p-3">
                      <span className="text-[11px] font-bold text-primary-700 bg-primary-50 px-2 py-0.5 rounded-md border border-primary-100 inline-block mb-1">
                        {log.module}
                      </span>
                      <div className="font-bold text-slate-800 text-[11px]">{log.entityName}</div>
                      <div className="text-[10px] text-slate-400 font-mono">نوع السجل: {log.entityType}</div>
                    </td>

                    {/* Operation Badge */}
                    <td className="p-3 text-center">
                      {getActionBadge(log.action)}
                    </td>

                    {/* Description */}
                    <td className="p-3 max-w-xs">
                      <p className="text-slate-700 text-xs line-clamp-2 leading-relaxed">
                        {log.description}
                      </p>
                      {log.changes && log.changes.length > 0 && (
                        <div className="text-[10px] text-amber-600 font-bold mt-1">
                          ⚡ يحتوي على {log.changes.length} تغييرات موثقة بالحقول
                        </div>
                      )}
                    </td>

                    {/* Severity */}
                    <td className="p-3 text-center">
                      {getSeverityBadge(log.severity)}
                    </td>

                    {/* Action Controls */}
                    <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => setSelectedLog(log)}
                          className="p-1.5 bg-slate-100 hover:bg-primary-50 text-slate-600 hover:text-primary-600 rounded-lg transition-colors"
                          title="عرض التفاصيل والفروقات (Diff)"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => deleteAuditLog(log.id)}
                          className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"
                          title="حذف هذا السجل"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer info bar */}
        <div className="bg-slate-50 p-3 border-t border-slate-100 text-xs text-slate-500 flex items-center justify-between">
          <span>عرض {filteredLogs.length} من أصل {auditLogs.length} سجل تدقيق</span>
          <span className="font-mono text-[10px] text-slate-400">جميع السجلات محمية ومؤمنة في قاعدة Firestore</span>
        </div>
      </div>

      {/* DETAILED AUDIT LOG DRAWER / MODAL */}
      {selectedLog && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-3 md:p-6 z-50 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-slate-100">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white p-4 md:p-5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-primary-600/30 rounded-xl flex items-center justify-center text-primary-400 border border-primary-500/30">
                  <History className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-base flex items-center gap-2">
                    تفاصيل سجل التدقيق: {selectedLog.id}
                  </h4>
                  <p className="text-xs text-slate-400">
                    توثيق أمان تفصيلي للعملية والفروقات بين القيم السابقة والجديدة
                  </p>
                </div>
              </div>

              <button
                onClick={() => setSelectedLog(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 md:p-6 overflow-y-auto space-y-5 flex-1">
              {/* Metadata Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200 text-xs">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-slate-600">
                    <User className="w-4 h-4 text-primary-600" />
                    <span className="font-bold text-slate-400">المستخدم:</span>
                    <span className="font-bold text-slate-800">{selectedLog.userName}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <Building2 className="w-4 h-4 text-primary-600" />
                    <span className="font-bold text-slate-400">القسم / الدور:</span>
                    <span className="text-slate-800">{selectedLog.userRole} - {selectedLog.department}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <Globe className="w-4 h-4 text-primary-600" />
                    <span className="font-bold text-slate-400">عنوان IP الجهاز:</span>
                    <span className="font-mono bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-800">{selectedLog.ipAddress}</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-slate-600">
                    <Clock className="w-4 h-4 text-primary-600" />
                    <span className="font-bold text-slate-400">التوقيت والتاريخ:</span>
                    <span className="font-bold text-slate-800">{selectedLog.formattedDate} - {selectedLog.formattedTime}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <Laptop className="w-4 h-4 text-primary-600" />
                    <span className="font-bold text-slate-400">الجهاز والمستعرض:</span>
                    <span className="text-slate-800">{selectedLog.deviceInfo}</span>
                  </div>
                  <div className="flex items-center gap-2 text-slate-600">
                    <ShieldCheck className="w-4 h-4 text-primary-600" />
                    <span className="font-bold text-slate-400">حالة العملية:</span>
                    <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">{selectedLog.status.toUpperCase()}</span>
                  </div>
                </div>
              </div>

              {/* Entity & Description */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500">الكيان / السجل المتأثر:</span>
                  {getActionBadge(selectedLog.action)}
                </div>
                <div className="text-sm font-bold text-slate-800">{selectedLog.entityName}</div>
                <div className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                  {selectedLog.description}
                </div>
              </div>

              {/* FIELD DIFFERENCES (DIFF VIEWER) */}
              {selectedLog.changes && selectedLog.changes.length > 0 ? (
                <div className="space-y-2">
                  <h5 className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Sliders className="w-4 h-4 text-amber-500" />
                    <span>سجل الفروقات وتعديل الخصائص (Field Differences / Diff):</span>
                  </h5>

                  <div className="border border-slate-200 rounded-xl overflow-hidden text-xs">
                    <table className="w-full text-right border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                          <th className="p-2.5">اسم الحقل المتأثر</th>
                          <th className="p-2.5 bg-rose-50/50 text-rose-800">القيمة السابقة (Old Value)</th>
                          <th className="p-2.5 bg-emerald-50/50 text-emerald-800">القيمة الجديدة (New Value)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {selectedLog.changes.map((chg, idx) => (
                          <tr key={idx} className="hover:bg-slate-50">
                            <td className="p-2.5 font-bold text-slate-800">
                              <div>{chg.fieldLabel}</div>
                              <div className="text-[10px] text-slate-400 font-mono">{chg.field}</div>
                            </td>
                            <td className="p-2.5 bg-rose-50/30 text-rose-900 font-mono line-through">
                              {String(chg.oldValue)}
                            </td>
                            <td className="p-2.5 bg-emerald-50/30 text-emerald-900 font-bold font-mono">
                              {String(chg.newValue)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="text-center py-4 bg-slate-50 rounded-xl text-slate-400 text-xs border border-dashed border-slate-200">
                  لا توجد تفاصيل حقول معدلة لهذا السجل (عملية استعراض أو تصدير أو دخول).
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between shrink-0">
              <span className="text-xs text-slate-400 font-mono">
                ISO Timestamp: {selectedLog.timestamp}
              </span>

              <button
                onClick={() => setSelectedLog(null)}
                className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl text-xs transition-colors cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
