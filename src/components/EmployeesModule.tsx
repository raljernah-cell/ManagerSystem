import React, { useCallback, useEffect, useState } from 'react';
import { Users, Search, Mail, Phone, MoreHorizontal, UserPlus, Printer, FileSpreadsheet } from 'lucide-react';
import * as XLSX from 'xlsx';
import { CreateEmployeeModal } from './employees/CreateEmployeeModal';
import { EmployeeDetailSlideOver } from './employees/EmployeeDetailSlideOver';
import { EmployeeReportModal } from './employees/EmployeeReportModal';
import { EmployeesFullReportModal } from './employees/EmployeesFullReportModal';
import { useSettings } from '../context/SettingsContext';
import { AnimatePresence } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { api, ApiError, Paged } from '../api/client';
import { useOrgEntities } from '../api/reference';

import { Employee } from '../types';

/** Row shape of `GET /employees` (scoped by the server). */
interface ApiEmployeeRow {
  id: string;
  employeeCode?: string | null;
  fullName: string;
  jobTitle: string;
  roleLabel?: string | null;
  orgEntityId: string;
  orgEntity?: { id: string; name: string } | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  status: 'active' | 'on_leave' | 'inactive';
}

const toEmployee = (row: ApiEmployeeRow): Employee => ({
  id: row.id,
  employeeCode: row.employeeCode ?? undefined,
  orgEntityId: row.orgEntityId,
  name: row.fullName,
  role: row.roleLabel ?? '',
  jobTitle: row.jobTitle,
  department: row.orgEntity?.name ?? '',
  email: row.email ?? '',
  phone: row.phone ?? '',
  address: row.address ?? undefined,
  status: row.status,
});

function errorText(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return error instanceof Error ? error.message : 'تعذر إكمال العملية';
}

export const EmployeesModule: React.FC = () => {
  const { employeeStatuses, facilityName } = useSettings();
  const { departments } = useOrgEntities();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const { hasPermission } = useAuth();

  const [filterDept, setFilterDept] = useState('all');
  const [filterRole, setFilterRole] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [reportEmployee, setReportEmployee] = useState<Employee | null>(null);
  const [isFullReportOpen, setIsFullReportOpen] = useState(false);

  const reload = useCallback(async () => {
    setIsLoading(true);
    try {
      const response = await api.get<Paged<ApiEmployeeRow>>('/employees?pageSize=200&sort=fullName&order=asc');
      setEmployees((response.items ?? []).map(toEmployee));
      setError(null);
    } catch (loadError) {
      setError(errorText(loadError));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const statusLabel = (status: Employee['status']) =>
    employeeStatuses.find(item => item.id === status)?.label ?? status;

  // Role options come from the loaded rows: the settings list is a free-text
  // default that does not match every stored `roleLabel`.
  const roleOptions: string[] = [];
  employees.forEach(emp => {
    if (emp.role && !roleOptions.includes(emp.role)) roleOptions.push(emp.role);
  });
  roleOptions.sort((a, b) => a.localeCompare(b, 'ar'));

  // The server already limits rows to the caller's data scope; only the
  // on-screen search/filters remain here.
  const filteredEmployees = employees.filter(emp => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch = !q
      || emp.name.toLowerCase().includes(q)
      || (emp.employeeCode ?? '').toLowerCase().includes(q)
      || emp.email.toLowerCase().includes(q);
    const matchesDept = filterDept === 'all' || emp.department === filterDept;
    const matchesRole = filterRole === 'all' || emp.role === filterRole;
    return matchesSearch && matchesDept && matchesRole;
  });

  const handleExportExcel = () => {
    const data = filteredEmployees.map(emp => ({
      'رقم الموظف': emp.employeeCode || emp.id.slice(0, 8),
      'الاسم': emp.name,
      'المسمى الوظيفي': emp.jobTitle,
      'الإدارة': emp.department,
      'الدور الوظيفي': emp.role,
      'البريد الإلكتروني': emp.email,
      'رقم الهاتف': emp.phone,
      'العنوان': emp.address || '',
      'الحالة': statusLabel(emp.status)
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "الموظفين");
    XLSX.writeFile(workbook, `تقرير_الموظفين_${new Date().toLocaleDateString('ar-SA')}.xlsx`);
  };

  const handleSaveEmployee = async (form: any) => {
    const name = String(form.name ?? '').trim();
    const phone = String(form.phone ?? '').trim();
    const email = String(form.email ?? '').trim();
    const others = employees.filter(emp => emp.id !== editingEmployee?.id);

    // Only rows the clerk can see are comparable here; the server still owns
    // the enforced constraint (unique email → 400 DUPLICATE_VALUE).
    if (others.some(emp => emp.name.trim().toLowerCase() === name.toLowerCase())) {
      throw new Error(`عذراً، اسم الموظف (${name}) مكرر ومسجل مسبقاً.`);
    }
    if (phone && others.some(emp => emp.phone.trim() === phone)) {
      throw new Error(`عذراً، رقم الجوال (${phone}) مُسجل مسبقاً لموظف آخر.`);
    }
    if (email && others.some(emp => emp.email.trim().toLowerCase() === email.toLowerCase())) {
      throw new Error(`عذراً، البريد الإلكتروني (${email}) مُسجل مسبقاً لموظف آخر.`);
    }

    const payload = {
      fullName: name,
      jobTitle: String(form.jobTitle ?? '').trim(),
      roleLabel: form.role || null,
      orgEntityId: form.orgEntityId,
      email: email || null,
      phone: phone || null,
      address: String(form.address ?? '').trim() || null,
      status: form.status,
    };

    if (editingEmployee) {
      await api.patch(`/employees/${editingEmployee.id}`, payload);
    } else {
      await api.post('/employees', payload);
    }

    setIsModalOpen(false);
    setEditingEmployee(null);
    setSelectedEmployee(null);
    await reload();
  };

  const handleEditFromSlideOver = () => {
    setEditingEmployee(selectedEmployee);
    setIsModalOpen(true);
  };

  // The slide-over writes documents/assessments to the API and mirrors the
  // fresh rows here so the report modals show them without another request.
  const handleUpdateEmployee = (updatedEmployee: Employee) => {
    setEmployees(employees.map(emp => emp.id === updatedEmployee.id ? updatedEmployee : emp));
    setSelectedEmployee(updatedEmployee);
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Users className="w-6 h-6 text-primary-600" />
            إدارة الموظفين
          </h2>
          <p className="text-slate-500 text-sm mt-1">إدارة بيانات الموظفين، الأدوار الوظيفية، ومعلومات التواصل.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className="flex bg-slate-50 border border-slate-200 rounded-xl p-1 shrink-0">
            <button 
              onClick={handleExportExcel}
              className="flex items-center gap-2 px-3 py-1.5 hover:bg-white hover:shadow-sm text-slate-600 rounded-lg transition-all text-xs font-bold"
              title="تصدير Excel"
            >
              <FileSpreadsheet className="w-4 h-4 text-green-600" />
              <span>إكسل</span>
            </button>
            <div className="w-px h-5 bg-slate-200 self-center mx-1"></div>
            <button 
              onClick={() => setIsFullReportOpen(true)}
              className="flex items-center gap-2 px-3 py-1.5 hover:bg-white hover:shadow-sm text-slate-600 rounded-lg transition-all text-xs font-bold"
              title="طباعة التقرير الشامل"
            >
              <Printer className="w-4 h-4 text-primary-600" />
              <span>تقرير كامل</span>
            </button>
          </div>

          {hasPermission('employees', 'create') && (
            <button 
              onClick={() => setIsModalOpen(true)}
              className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2 font-bold shadow-sm"
            >
              <UserPlus className="w-4 h-4" />
              إضافة موظف جديد
            </button>
          )}
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input 
            type="text" 
            placeholder="البحث بالاسم أو الرقم الوظيفي..."
            className="w-full pr-10 pl-4 py-2 border border-slate-200 rounded-xl outline-none focus:border-primary-500 transition-colors text-sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2 w-full md:w-auto">
          <select 
            className="flex-1 md:w-48 border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-primary-500 bg-white"
            value={filterDept}
            onChange={(e) => setFilterDept(e.target.value)}
          >
            <option value="all">جميع الإدارات</option>
            {departments.map((dept) => (
              <option key={dept.id} value={dept.name}>
                {dept.name}
              </option>
            ))}
          </select>
          <select 
            className="flex-1 md:w-48 border border-slate-200 rounded-xl px-3 py-2 text-sm outline-none focus:border-primary-500 bg-white"
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value)}
          >
            <option value="all">جميع الأدوار</option>
            {roleOptions.map(role => (
              <option key={role} value={role}>{role}</option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button onClick={() => void reload()} className="font-bold underline">إعادة المحاولة</button>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200">
                <th className="py-4 px-6 text-sm font-bold text-slate-700">الموظف</th>
                <th className="py-4 px-6 text-sm font-bold text-slate-700">الإدارة والمنصب</th>
                <th className="py-4 px-6 text-sm font-bold text-slate-700">الدور الوظيفي</th>
                <th className="py-4 px-6 text-sm font-bold text-slate-700">معلومات التواصل</th>
                <th className="py-4 px-6 text-sm font-bold text-slate-700">العنوان</th>
                <th className="py-4 px-6 text-sm font-bold text-slate-700">الحالة</th>
                <th className="py-4 px-6 text-sm font-bold text-slate-700"></th>
              </tr>
            </thead>
            <tbody>
              {isLoading && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-400">جارٍ تحميل الموظفين من الخادم…</td>
                </tr>
              )}
              {!isLoading && filteredEmployees.map((emp) => (
                <tr 
                  key={emp.id} 
                  className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors group cursor-pointer"
                  onClick={() => setSelectedEmployee(emp)}
                >
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary-50 flex items-center justify-center text-primary-700 font-bold border border-primary-100 group-hover:scale-105 transition-transform overflow-hidden">
                        {emp.name.charAt(0)}
                      </div>
                      <div>
                        <div className="font-bold text-slate-800 text-sm">{emp.name}</div>
                        <div className="text-xs text-slate-400 font-mono">{emp.employeeCode || emp.id.slice(0, 8)}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="text-sm font-bold text-slate-800">{emp.jobTitle}</div>
                    <div className="text-xs text-slate-500">{emp.department}</div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="inline-flex items-center px-2 py-1 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">
                      {emp.role || '—'}
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Mail className="w-3 h-3" />
                        {emp.email || '—'}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Phone className="w-3 h-3" />
                        {emp.phone || '—'}
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-6 text-sm text-slate-600">
                    {emp.address || '-'}
                  </td>
                  <td className="py-4 px-6">
                    {(() => {
                      const statusObj = employeeStatuses.find(s => s.id === emp.status);
                      return (
                        <span 
                          className="px-2.5 py-1 rounded-full text-[10px] font-bold"
                          style={{ 
                            backgroundColor: `${statusObj?.color}15`, 
                            color: statusObj?.color 
                          }}
                        >
                          {statusObj?.label || emp.status}
                        </span>
                      );
                    })()}
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setReportEmployee(emp);
                        }}
                        className="p-2 hover:bg-primary-50 hover:text-primary-600 rounded-lg transition-colors"
                        title="طباعة التقرير"
                      >
                        <Printer className="w-5 h-5" />
                      </button>
                      <button className="p-2 hover:bg-slate-100 rounded-lg transition-colors">
                        <MoreHorizontal className="w-5 h-5 text-slate-400" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!isLoading && !error && filteredEmployees.length === 0 && (
          <div className="p-12 text-center">
            <Users className="w-12 h-12 text-slate-200 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-slate-700 mb-1">لا يوجد موظفين</h3>
            <p className="text-slate-500 text-sm">لم يتم العثور على أي موظف يطابق بحثك.</p>
          </div>
        )}
      </div>
      
      {isModalOpen && (
        <CreateEmployeeModal 
          onClose={() => {
            setIsModalOpen(false);
            setEditingEmployee(null);
          }} 
          onSave={handleSaveEmployee}
          employee={editingEmployee}
        />
      )}

      <AnimatePresence>
        {selectedEmployee && (
          <EmployeeDetailSlideOver 
            employee={selectedEmployee}
            statuses={employeeStatuses}
            onClose={() => setSelectedEmployee(null)}
            onEdit={handleEditFromSlideOver}
            onUpdateEmployee={handleUpdateEmployee}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {reportEmployee && (
          <EmployeeReportModal 
            employee={reportEmployee}
            facilityName={facilityName}
            onClose={() => setReportEmployee(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isFullReportOpen && (
          <EmployeesFullReportModal 
            employees={filteredEmployees}
            facilityName={facilityName}
            onClose={() => setIsFullReportOpen(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
