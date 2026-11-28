import React, { useState } from 'react';
import { X, Save, Loader2 } from 'lucide-react';
import { Task, Employee, OrgEntity } from '../../types';
import { useSettings } from '../../context/SettingsContext';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { useAuth } from '../../context/AuthContext';

interface CreateTaskModalProps {
  onClose: () => void;
  onSave: (task: Omit<Task, 'id' | 'progress' | 'status' | 'comments' | 'history'>) => void;
  initialTask?: Task;
}

export const CreateTaskModal: React.FC<CreateTaskModalProps> = ({ onClose, onSave, initialTask }) => {
  const { taskTypes, taskPriorities } = useSettings();
  const { getFieldPermission } = useAuth();
  const { data: departments } = useFirestoreCollection<OrgEntity>('departments');
  const { data: employees } = useFirestoreCollection<Employee>('employees');

  const todayStr = new Date().toISOString().split('T')[0];
  const nextWeekStr = new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0];

  const [title, setTitle] = useState(initialTask?.title || '');
  const [type, setType] = useState(initialTask?.type || (taskTypes.length > 0 ? taskTypes[0].label : 'تكليف'));
  const [priority, setPriority] = useState<string>(initialTask?.priority || (taskPriorities.length > 0 ? taskPriorities[0].id : 'medium'));
  const [department, setDepartment] = useState(initialTask?.department || (departments[0]?.name || ''));
  const [assignee, setAssignee] = useState(initialTask?.assignee || '');
  const [startDate, setStartDate] = useState(initialTask?.startDate || todayStr);
  const [dueDate, setDueDate] = useState(initialTask?.dueDate || nextWeekStr);
  const [description, setDescription] = useState(initialTask?.description || '');
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!title.trim()) return;
    setIsSaving(true);
    try {
      await onSave({
        title: title.trim(),
        type,
        priority,
        department,
        assignee,
        startDate: startDate || todayStr,
        dueDate: dueDate || nextWeekStr,
        description
      });
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
        <form onSubmit={handleSave} className="bg-white rounded-xl shadow-2xl w-full max-w-2xl flex flex-col max-h-[90vh] overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
            <h2 className="text-lg font-bold text-slate-800">{initialTask ? 'تعديل المهمة' : 'إنشاء مهمة جديدة'}</h2>
            <button type="button" onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-md transition-colors">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-6 custom-scrollbar space-y-5">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">عنوان المهمة <span className="text-red-500">*</span></label>
              <input 
                type="text" 
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-primary-100 focus:border-primary-500 outline-none transition-all"
                placeholder="أدخل عنواناً واضحاً وموجزاً للمهمة"
                autoFocus
              />
            </div>
            
            <div className="grid grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">نوع المهمة</label>
                <select 
                  value={type}
                  onChange={(e) => setType(e.target.value)}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-primary-100 focus:border-primary-500 outline-none transition-all appearance-none bg-white"
                >
                  {taskTypes.map(t => (
                    <option key={t.id} value={t.label}>{t.label}</option>
                  ))}
                  {taskTypes.length === 0 && <option>تكليف</option>}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">الأولوية</label>
                <select 
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-primary-100 focus:border-primary-500 outline-none transition-all appearance-none bg-white"
                >
                  {taskPriorities.map(p => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                  {taskPriorities.length === 0 && (
                    <>
                      <option value="low">منخفضة</option>
                      <option value="medium">متوسطة</option>
                      <option value="high">عالية</option>
                      <option value="critical">حرجة</option>
                    </>
                  )}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">الجهة المنفذة (الإدارة)</label>
                <select 
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-primary-100 focus:border-primary-500 outline-none transition-all appearance-none bg-white"
                >
                  <option value="">اختر الإدارة...</option>
                  {departments.map(dept => (
                    <option key={dept.id} value={dept.name}>{dept.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">المسؤول (الموظف)</label>
                <select 
                  value={assignee}
                  onChange={(e) => setAssignee(e.target.value)}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-primary-100 focus:border-primary-500 outline-none transition-all appearance-none bg-white"
                >
                  <option value="">اختر الموظف...</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.name}>{emp.name} ({emp.department})</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">تاريخ البدء <span className="text-red-500">*</span></label>
                <input 
                  type="date" 
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-primary-100 focus:border-primary-500 outline-none transition-all"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">تاريخ الانتهاء المتوقع <span className="text-red-500">*</span></label>
                <input 
                  type="date" 
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-primary-100 focus:border-primary-500 outline-none transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">وصف المهمة وملاحظات إضافية</label>
              <textarea 
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full border border-slate-200 rounded-md p-3 text-sm focus:ring-2 focus:ring-primary-100 focus:border-primary-500 outline-none transition-all resize-none h-28"
                placeholder="أضف أي تفاصيل، مراجع، أو متطلبات خاصة بهذه المهمة..."
              ></textarea>
            </div>
          </div>
          <div className="p-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-3 shrink-0">
            <button 
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors"
            >
              إلغاء
            </button>
            <button 
              type="submit"
              disabled={!title.trim() || isSaving}
              className="px-4 py-2 text-xs font-bold text-white bg-primary-600 rounded-md hover:bg-primary-700 transition-colors flex items-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري الحفظ...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>{initialTask ? 'حفظ التعديلات' : 'حفظ وإنشاء المهمة'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </>
  );
};
