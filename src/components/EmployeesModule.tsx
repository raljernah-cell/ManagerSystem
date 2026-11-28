import React, { useState } from 'react';
import { Users, Search, Plus, Filter, Mail, Phone, MoreHorizontal, UserPlus, Printer, FileSpreadsheet, Download } from 'lucide-react';
import * as XLSX from 'xlsx';
import { initialOrgChart } from '../data';
import { CreateEmployeeModal } from './employees/CreateEmployeeModal';
import { EmployeeDetailSlideOver } from './employees/EmployeeDetailSlideOver';
import { EmployeeReportModal } from './employees/EmployeeReportModal';
import { EmployeesFullReportModal } from './employees/EmployeesFullReportModal';
import { useSettings } from '../context/SettingsContext';
import { AnimatePresence } from 'motion/react';
import { useFirestoreCollection } from '../hooks/useFirestoreCollection';
import { useAuth } from '../context/AuthContext';

import { Employee } from '../types';

const initialEmployees: Employee[] = [
  { 
    id: 'EMP001', 
    name: 'د. عبدالله محمد', 
    role: 'طبيب استشاري', 
    jobTitle: 'المدير العام التنفيذي', 
    department: 'رئيس الهيئة', 
    email: 'abdullah@example.com', 
    phone: '0501234567', 
    status: 'active', 
    address: 'الرياض، حي الملقا', 
    photo: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&h=100&fit=crop',
    documents: [
      { id: 'd1', name: 'الهوية الوطنية.pdf', size: '1.2 MB', date: '2026-01-10', type: 'pdf' },
      { id: 'd2', name: 'عقد العمل.pdf', size: '2.5 MB', date: '2026-01-10', type: 'pdf' }
    ],
    assessments: [
      { id: 'as1', date: '2025-12-30', score: 4.8, grade: 'A+', criteria: [{ label: 'الدقة التشخيصية', score: 4.8 }, { label: 'الالتزام بالبروتوكولات', score: 4.9 }], comments: 'أداء ممتاز وتفاني في العمل' }
    ]
  },
  { 
    id: 'EMP002', 
    name: 'أ. سارة أحمد', 
    role: 'إداري', 
    jobTitle: 'مدير عام الموارد البشرية', 
    department: 'الإدارة العامة للموارد البشرية', 
    email: 'sara@example.com', 
    phone: '0507654321', 
    status: 'active', 
    address: 'الرياض، حي الصحافة', 
    photo: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=100&h=100&fit=crop',
    documents: [
      { id: 'd1', name: 'شهادة التخرج.pdf', size: '1.8 MB', date: '2026-02-15', type: 'pdf' }
    ],
    assessments: [
      { id: 'as1', date: '2025-12-25', score: 4.5, grade: 'A', criteria: [{ label: 'سرعة الإنجاز', score: 4.5 }, { label: 'دقة البيانات', score: 4.5 }], comments: 'قيادة متميزة لقسم الموارد البشرية' }
    ]
  },
  { id: 'EMP003', name: 'د. فيصل خالد', role: 'طبيب استشاري', jobTitle: 'استشاري جراحة قلب', department: 'الإدارة العامة للشؤون السريرية', email: 'faisal@example.com', phone: '0501112223', status: 'on_leave', address: 'الرياض، حي النخيل', photo: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=100&h=100&fit=crop' },
  { id: 'EMP004', name: 'أ. ريم علي', role: 'إداري', jobTitle: 'أخصائي أول جودة وسلامة مرضي', department: 'إدارة الجودة', email: 'reem@example.com', phone: '0504445556', status: 'active', address: 'الرياض، حي الياسمين', photo: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&h=100&fit=crop' },
  { id: 'EMP005', name: 'أ. منى ناصر', role: 'إداري', jobTitle: 'سكرتير مكتب المدير العام', department: 'رئيس الهيئة', email: 'mona@example.com', phone: '0507778889', status: 'active', address: 'الرياض، حي العقيق', photo: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=100&h=100&fit=crop' },
];

export const EmployeesModule: React.FC = () => {
  const { employeeStatuses, employeeRoles, facilityName } = useSettings();
  const { data: employees, updateData: setEmployees, isLoading } = useFirestoreCollection<Employee>('employees', initialEmployees);
  const [searchTerm, setSearchTerm] = useState('');
  const { hasPermission, getDataScope, currentUser } = useAuth();

  const [filterDept, setFilterDept] = useState('all');
  const [filterRole, setFilterRole] = useState('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [reportEmployee, setReportEmployee] = useState<Employee | null>(null);
  const [isFullReportOpen, setIsFullReportOpen] = useState(false);

  const filteredEmployees = employees.filter(emp => {
    const scope = getDataScope('employees');
    if (scope === 'own' && emp.id !== currentUser?.id && emp.name !== currentUser?.name) return false;
    if (scope === 'department' && emp.department !== currentUser?.department && emp.name !== currentUser?.name) return false;

    const matchesSearch = emp.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
                         emp.id.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesDept = filterDept === 'all' || emp.department === filterDept;
    const matchesRole = filterRole === 'all' || emp.role === filterRole;
    return matchesSearch && matchesDept && matchesRole;
  });

  const handleExportExcel = () => {
    const data = filteredEmployees.map(emp => ({
      'رقم الموظف': emp.id,
      'الاسم': emp.name,
      'المسمى الوظيفي': emp.jobTitle,
      'الإدارة': emp.department,
      'الدور الوظيفي': emp.role,
      'البريد الإلكتروني': emp.email,
      'رقم الهاتف': emp.phone,
      'العنوان': emp.address || '',
      'الحالة': emp.status === 'active' ? 'نشط' : 'إجازة / غير نشط'
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "الموظفين");
    XLSX.writeFile(workbook, `تقرير_الموظفين_${new Date().toLocaleDateString('ar-SA')}.xlsx`);
  };

  const handleSaveEmployee = (newEmployee: Employee) => {
    const trimmedName = newEmployee.name.trim().toLowerCase();
    const trimmedPhone = newEmployee.phone.trim();
    const trimmedEmail = newEmployee.email?.trim().toLowerCase();

    if (editingEmployee) {
      // Check duplicates excluding current employee
      const duplicateName = employees.find(emp => emp.id !== editingEmployee.id && emp.name.trim().toLowerCase() === trimmedName);
      if (duplicateName) {
        alert(`عذراً، اسم الموظف (${newEmployee.name.trim()}) مكرر ومسجل مسبقاً.`);
        return;
      }
      if (trimmedPhone) {
        const duplicatePhone = employees.find(emp => emp.id !== editingEmployee.id && emp.phone.trim() === trimmedPhone);
        if (duplicatePhone) {
          alert(`عذراً، رقم الجوال (${trimmedPhone}) مُسجل مسبقاً للموظف (${duplicatePhone.name}).`);
          return;
        }
      }
      if (trimmedEmail) {
        const duplicateEmail = employees.find(emp => emp.id !== editingEmployee.id && emp.email?.trim().toLowerCase() === trimmedEmail);
        if (duplicateEmail) {
          alert(`عذراً، البريد الإلكتروني (${newEmployee.email?.trim()}) مُسجل مسبقاً للموظف (${duplicateEmail.name}).`);
          return;
        }
      }

      setEmployees(employees.map(emp => emp.id === newEmployee.id ? newEmployee : emp));
      if (selectedEmployee?.id === newEmployee.id) {
        setSelectedEmployee(newEmployee);
      }
    } else {
      // Check duplicates for new employee
      const duplicateName = employees.find(emp => emp.name.trim().toLowerCase() === trimmedName);
      if (duplicateName) {
        alert(`عذراً، اسم الموظف (${newEmployee.name.trim()}) مكرر ومسجل مسبقاً في النظام.`);
        return;
      }
      if (trimmedPhone) {
        const duplicatePhone = employees.find(emp => emp.phone.trim() === trimmedPhone);
        if (duplicatePhone) {
          alert(`عذراً، رقم الجوال (${trimmedPhone}) مُسجل مسبقاً للموظف (${duplicatePhone.name}).`);
          return;
        }
      }
      if (trimmedEmail) {
        const duplicateEmail = employees.find(emp => emp.email?.trim().toLowerCase() === trimmedEmail);
        if (duplicateEmail) {
          alert(`عذراً، البريد الإلكتروني (${newEmployee.email?.trim()}) مُسجل مسبقاً للموظف (${duplicateEmail.name}).`);
          return;
        }
      }

      setEmployees([newEmployee, ...employees]);
    }
    setIsModalOpen(false);
    setEditingEmployee(null);
  };

  const handleEditFromSlideOver = () => {
    setEditingEmployee(selectedEmployee);
    setIsModalOpen(true);
  };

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
            {initialOrgChart.map((dept) => (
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
            {employeeRoles.map((role, idx) => (
              <option key={idx} value={role}>{role}</option>
            ))}
          </select>
          <button className="p-2 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors">
            <Filter className="w-5 h-5 text-slate-500" />
          </button>
        </div>
      </div>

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
              {filteredEmployees.map((emp) => (
                <tr 
                  key={emp.id} 
                  className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors group cursor-pointer"
                  onClick={() => setSelectedEmployee(emp)}
                >
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-primary-50 flex items-center justify-center text-primary-700 font-bold border border-primary-100 group-hover:scale-105 transition-transform overflow-hidden">
                        {emp.photo ? (
                          <img src={emp.photo} alt={emp.name} className="w-full h-full object-cover" />
                        ) : (
                          emp.name.charAt(0)
                        )}
                      </div>
                      <div>
                        <div className="font-bold text-slate-800 text-sm">{emp.name}</div>
                        <div className="text-xs text-slate-400 font-mono">{emp.id}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="text-sm font-bold text-slate-800">{emp.jobTitle}</div>
                    <div className="text-xs text-slate-500">{emp.department}</div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="inline-flex items-center px-2 py-1 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">
                      {emp.role}
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Mail className="w-3 h-3" />
                        {emp.email}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <Phone className="w-3 h-3" />
                        {emp.phone}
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
        {filteredEmployees.length === 0 && (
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
