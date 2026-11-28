import React, { useState } from 'react';
import { X, Save, User, Briefcase, Mail, Phone, Network, ShieldCheck, MapPin, Award, Camera, Plus, Loader2 } from 'lucide-react';
import { OrgEntity } from '../../types';
import { motion, AnimatePresence } from 'motion/react';
import { useSettings } from '../../context/SettingsContext';
import { useFirestoreCollection } from '../../hooks/useFirestoreCollection';
import { compressImage } from '../../utils/imageCompressor';

interface CreateEmployeeModalProps {
  onClose: () => void;
  onSave: (employee: any) => void;
  employee?: any;
}

export const CreateEmployeeModal: React.FC<CreateEmployeeModalProps> = ({ onClose, onSave, employee }) => {
  const { employeeStatuses, employeeRoles } = useSettings();
  const { data: departments } = useFirestoreCollection<OrgEntity>('departments');
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    id: employee?.id || '',
    name: employee?.name || '',
    role: employee?.role || employeeRoles[0] || '',
    jobTitle: employee?.jobTitle || '',
    department: employee?.department || departments[0]?.name || '',
    email: employee?.email || '',
    phone: employee?.phone || '',
    address: employee?.address || '',
    photo: employee?.photo || '',
    status: employee?.status || employeeStatuses[0]?.id || 'active'
  });

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const compressedPhoto = await compressImage(file, 300, 300, 0.7);
      setFormData(prev => ({ ...prev, photo: compressedPhoto }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.role || !formData.phone) {
      alert('يرجى ملء جميع الحقول المطلوبة بما فيها رقم الجوال.');
      return;
    }
    
    setIsSaving(true);
    try {
      await onSave({
        ...formData,
        id: formData.id || `EMP${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`
      });
    } catch (err) {
      console.error(err);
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
          <div className="flex flex-col items-center mb-6">
            <div className="relative group">
              <div className="w-24 h-24 rounded-2xl bg-slate-100 border-2 border-dashed border-slate-300 flex items-center justify-center overflow-hidden transition-colors group-hover:border-primary-400">
                {formData.photo ? (
                  <img src={formData.photo} alt="Preview" className="w-full h-full object-cover" />
                ) : (
                  <Camera className="w-8 h-8 text-slate-400" />
                )}
              </div>
              <label className="absolute -bottom-2 -right-2 w-8 h-8 bg-primary-600 rounded-lg flex items-center justify-center text-white cursor-pointer shadow-lg hover:bg-primary-700 transition-colors">
                <Plus className="w-5 h-5" />
                <input type="file" className="hidden" accept="image/*" onChange={handlePhotoChange} />
              </label>
            </div>
            <span className="text-[10px] text-slate-400 mt-3 font-bold uppercase tracking-wider">صورة الموظف (اختياري)</span>
          </div>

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
                onChange={(e) => setFormData({...formData, name: e.target.value})}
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
                onChange={(e) => setFormData({...formData, role: e.target.value})}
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
                onChange={(e) => setFormData({...formData, jobTitle: e.target.value})}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-2">
                <Network className="w-3.5 h-3.5 text-primary-500" />
                الإدارة / القسم
              </label>
              <select
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary-500 bg-white"
                value={formData.department}
                onChange={(e) => setFormData({...formData, department: e.target.value})}
              >
                <option value="">اختر القسم / الإدارة...</option>
                <option value="عام (جميع أقسام المنشأة)">🌐 عام (جميع أقسام المنشأة)</option>
                {departments.map(dept => (
                  <option key={dept.id} value={dept.name}>{dept.name}</option>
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
                onChange={(e) => setFormData({...formData, status: e.target.value})}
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
                onChange={(e) => setFormData({...formData, email: e.target.value})}
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-primary-500" />
                رقم الجوال *
              </label>
              <input
                type="tel"
                required
                className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-primary-500 transition-colors"
                placeholder="05xxxxxxx"
                value={formData.phone}
                onChange={(e) => setFormData({...formData, phone: e.target.value})}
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
                onChange={(e) => setFormData({...formData, address: e.target.value})}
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
