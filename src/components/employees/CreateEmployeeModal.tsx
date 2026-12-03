import React, { useState } from 'react';
import { X, Save, User, Briefcase, Mail, Phone, Network, ShieldCheck, MapPin, Award, Loader2 } from 'lucide-react';
import { motion } from 'motion/react';
import { useSettings } from '../../context/SettingsContext';
import { useOrgEntities } from '../../api/reference';

interface CreateEmployeeModalProps {
  onClose: () => void;
  onSave: (employee: any) => Promise<void>;
  employee?: any;
}

export const CreateEmployeeModal: React.FC<CreateEmployeeModalProps> = ({ onClose, onSave, employee }) => {
  const { employeeStatuses, employeeRoles } = useSettings();
  const { departments } = useOrgEntities();
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: employee?.name || '',
    role: employee?.role || employeeRoles[0] || '',
    jobTitle: employee?.jobTitle || '',
    orgEntityId: employee?.orgEntityId || '',
    email: employee?.email || '',
    phone: employee?.phone || '',
    address: employee?.address || '',
    status: employee?.status || employeeStatuses[0]?.id || 'active',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!formData.name.trim() || !formData.role || !formData.jobTitle.trim()) {
      setFormError('يرجى ملء الاسم والدور الوظيفي والمسمى الوظيفي.');
      return;
    }
    if (!formData.orgEntityId) {
      setFormError('يرجى اختيار الإدارة / القسم.');
      return;
    }

    setIsSaving(true);
    try {
      await onSave(formData);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'تعذر حفظ بيانات الموظف.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white rounded-3xl shadow-2xl w-full max-w-lg overflow-hidden border border-slate-200"
      >
        <div className="bg-primary-600 p-6 flex justify-between items-center text-white">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
              <User className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-bold">{employee ? 'تعديل بيانات الموظف' : 'إضافة موظف جديد'}</h3>
              <p className="text-primary-100 text-xs">{employee ? 'قم بتحديث المعلومات اللازمة للموظف' : 'أدخل بيانات الموظف الأساسية للانضمام للهيئة'}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-[11px] text-slate-400 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2">
            صورة الموظف تُفعّل بعد ربط الموظف بمخزن الملفات؛ تُحفظ بقية البيانات في PostgreSQL الآن.
          </p>
          {formError && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2">{formError}</p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-2">
                <User className="w-3.5 h-3.5 text-primary-500" />
                اسم الموظف الكامل
              </label>
              <input
                required
                type="text"
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary-500 transition-colors"
                placeholder="أدخل الاسم..."
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-2">
                <Briefcase className="w-3.5 h-3.5 text-primary-500" />
                الدور الوظيفي
              </label>
              <select
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary-500 bg-white"
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              >
                {employeeRoles.map((role, idx) => (
                  <option key={idx} value={role}>{role}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-2">
                <Award className="w-3.5 h-3.5 text-primary-500" />
                المسمى الوظيفي (اسم الوظيفة)
              </label>
              <input
                required
                type="text"
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary-500 transition-colors"
                placeholder="مثال: مدير قسم التقنية..."
                value={formData.jobTitle}
                onChange={(e) => setFormData({ ...formData, jobTitle: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-2">
                <Network className="w-3.5 h-3.5 text-primary-500" />
                الإدارة / القسم
              </label>
              <select
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary-500 bg-white"
                value={formData.orgEntityId}
                onChange={(e) => setFormData({ ...formData, orgEntityId: e.target.value })}
              >
                <option value="">اختر القسم / الإدارة...</option>
                {departments.map(dept => (
                  <option key={dept.id} value={dept.id}>{dept.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-2">
                <ShieldCheck className="w-3.5 h-3.5 text-primary-500" />
                حالة العمل
              </label>
              <select
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary-500 bg-white"
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              >
                {employeeStatuses.map(status => (
                  <option key={status.id} value={status.id}>{status.label}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-primary-500" />
                البريد الإلكتروني (اختياري)
              </label>
              <input
                type="email"
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary-500 transition-colors"
                placeholder="example@mail.com"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-primary-500" />
                رقم الجوال (اختياري)
              </label>
              <input
                type="tel"
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary-500 transition-colors"
                placeholder="05xxxxxxx"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              />
            </div>

            <div className="space-y-1.5 md:col-span-2">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-primary-500" />
                العنوان
              </label>
              <input
                type="text"
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary-500 transition-colors"
                placeholder="مثال: الرياض، حي الملقا..."
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              />
            </div>
          </div>

          <div className="pt-6 flex gap-3">
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 bg-primary-600 text-white font-bold py-3 rounded-xl hover:bg-primary-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span>جاري الحفظ...</span>
                </>
              ) : (
                <>
                  <Save className="w-5 h-5" />
                  <span>حفظ بيانات الموظف</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-6 bg-slate-100 text-slate-600 font-bold py-3 rounded-xl hover:bg-slate-200 transition-colors"
            >
              إلغاء
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};
