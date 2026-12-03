import React, { useEffect, useState } from 'react';
import {
  X,
  Send,
  Building2,
  AlertCircle,
  Hash,
  ShieldCheck,
  Calendar,
  Briefcase,
  FileText,
  LayoutTemplate,
  Loader2,
} from 'lucide-react';
import { CorrespondenceConfidentiality, CorrespondenceType, CorrespondencePriority } from '../../types';
import { useOrgEntities, useEmployees } from '../../api/reference';

export interface NewCorrespondenceForm {
  title: string;
  content: string;
  typeId: string;
  priorityId: string;
  confidentialityId?: string;
  receiverOrgId: string;
  receiverEmployeeId?: string;
  templateId?: string;
  dueDate?: string;
}

interface CorrespondenceFormProps {
  onClose: () => void;
  onSave: (data: NewCorrespondenceForm) => Promise<void>;
  types: CorrespondenceType[];
  priorities: CorrespondencePriority[];
  confidentialities: CorrespondenceConfidentiality[];
}

export const CorrespondenceForm: React.FC<CorrespondenceFormProps> = ({
  onClose,
  onSave,
  types,
  priorities,
  confidentialities,
}) => {
  const { departments } = useOrgEntities();
  const { employees } = useEmployees();
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const defaultTypeId = types.find(type => type.code === 'outgoing')?.id ?? types[0]?.id ?? '';
  const defaultPriorityId = priorities.find(priority => priority.code === 'normal')?.id ?? priorities[0]?.id ?? '';
  const defaultConfidentialityId =
    confidentialities.find(item => item.label === 'عام')?.id ?? confidentialities[0]?.id ?? '';

  const [formData, setFormData] = useState({
    title: '',
    receiverOrgId: '',
    receiverEmployeeId: '',
    content: '',
    typeId: defaultTypeId,
    priorityId: defaultPriorityId,
    confidentialityId: defaultConfidentialityId,
    templateId: '',
    dueDate: '',
  });

  // The lookup lists arrive asynchronously; fill the empty selects once they do.
  useEffect(() => {
    setFormData(prev => ({
      ...prev,
      typeId: prev.typeId || defaultTypeId,
      priorityId: prev.priorityId || defaultPriorityId,
      confidentialityId: prev.confidentialityId || defaultConfidentialityId,
    }));
  }, [defaultTypeId, defaultPriorityId, defaultConfidentialityId]);

  const templates = [
    {
      id: 'circular',
      label: 'تعميم إداري',
      desc: 'لإبلاغ الأقسام بقرار',
      typeCode: 'internal',
      icon: <Hash className="w-5 h-5 text-amber-500" />,
      title: 'تعميم إداري رقم ( ) بشأن ',
      content: 'السلام عليكم ورحمة الله وبركاته،\n\nنظراً لأهمية العمل وتطوير الأداء، نود إحاطتكم علماً بأنه تقرر الآتي:\n1. \n2. \n3. \n\nلذا نأمل من الجميع الالتزام بما ورد أعلاه اعتباراً من تاريخه.\n\nوتقبلوا تحياتنا،',
    },
    {
      id: 'meeting',
      label: 'دعوة اجتماع',
      desc: 'لجدولة اجتماع رسمي',
      typeCode: 'internal',
      icon: <Calendar className="w-5 h-5 text-blue-500" />,
      title: 'دعوة لحضور اجتماع ',
      content: 'السلام عليكم ورحمة الله وبركاته،\n\nيسرنا دعوتكم لحضور الاجتماع المقرر عقده يوم ( ) الموافق ( ) في تمام الساعة ( ) في قاعة الاجتماعات.\n\nجدول الأعمال:\n1. \n2. \n3. \n\nنأمل منكم الحضور في الموعد المحدد.\n\nوتقبلوا تحياتنا،',
    },
    {
      id: 'task',
      label: 'تكليف عمل',
      desc: 'لإصدار تكليف بمهمة',
      typeCode: 'internal',
      icon: <Briefcase className="w-5 h-5 text-emerald-500" />,
      title: 'تكليف بمهمة عمل: ',
      content: 'السلام عليكم ورحمة الله وبركاته،\n\nبناءً على متطلبات العمل، يتم تكليفكم بالمهمة التالية:\n\nوصف المهمة:\n\n\nالمهام المطلوبة:\n- \n- \n\nموعد التسليم المتوقع: ( )\n\nمع تمنياتنا لكم بالتوفيق،',
    },
    {
      id: 'official',
      label: 'خطاب رسمي',
      desc: 'للجهات الخارجية',
      typeCode: 'outgoing',
      icon: <FileText className="w-5 h-5 text-purple-500" />,
      title: 'الموضوع: ',
      content: 'سعادة / (المسمى الوظيفي)\nالمحترم\nالسلام عليكم ورحمة الله وبركاته،\n\nإشارة إلى الموضوع أعلاه، نود إفادتكم بالتالي:\n\n\n\nشاكرين ومقدرين حسن تعاونكم معنا.\n\nوتقبلوا خالص التحية والتقدير،',
    },
  ];

  const handleSelectTemplate = (template: typeof templates[0]) => {
    setFormData(prev => ({
      ...prev,
      templateId: template.id,
      title: template.title,
      content: template.content,
      typeId: types.find(type => type.code === template.typeCode)?.id ?? prev.typeId,
    }));
  };

  const receiverDepartmentName = departments.find(dept => dept.id === formData.receiverOrgId)?.name ?? '';
  const receiverEmployees = receiverDepartmentName
    ? employees.filter(employee => employee.department === receiverDepartmentName)
    : employees;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!formData.title.trim() || !formData.content.trim()) {
      setFormError('يرجى ملء موضوع المراسلة ونص الخطاب.');
      return;
    }
    if (!formData.receiverOrgId) {
      setFormError('يرجى اختيار الجهة المستفيدة.');
      return;
    }
    if (!formData.typeId || !formData.priorityId) {
      setFormError('قوائم أنواع المراسلات وأولوياتها لم تُحمّل من الخادم بعد؛ أعد المحاولة.');
      return;
    }

    setIsSaving(true);
    try {
      await onSave({
        title: formData.title,
        content: formData.content,
        typeId: formData.typeId,
        priorityId: formData.priorityId,
        confidentialityId: formData.confidentialityId || undefined,
        receiverOrgId: formData.receiverOrgId,
        receiverEmployeeId: formData.receiverEmployeeId || undefined,
        templateId: formData.templateId || undefined,
        dueDate: formData.dueDate || undefined,
      });
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'تعذر حفظ المراسلة.');
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-5xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center backdrop-blur-md border border-white/20">
              <Send className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-black">تحرير مراسلة رسمية</h2>
              <p className="text-[10px] text-slate-400">يُولَّد الرقم المرجعي تلقائياً من الخادم عند الحفظ</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors text-white/60">
            <X className="w-7 h-7" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 lg:p-10 custom-scrollbar space-y-8">
          {formError && (
            <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-xl px-3 py-2">{formError}</p>
          )}

          {/* Templates Section */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-slate-800">
              <LayoutTemplate className="w-5 h-5 text-primary-600" />
              <h3 className="text-sm font-black">القوالب الجاهزة</h3>
              <span className="text-[10px] text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">اختر قالباً للتعبئة التلقائية</span>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {templates.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => handleSelectTemplate(template)}
                  className={`flex items-start gap-3 p-4 rounded-xl border-2 transition-all text-right group ${
                    formData.templateId === template.id
                      ? 'border-primary-500 bg-primary-50 shadow-sm'
                      : 'border-slate-100 bg-white hover:border-primary-200 hover:bg-slate-50'
                  }`}
                >
                  <div className={`p-2 rounded-lg shrink-0 transition-colors ${
                    formData.templateId === template.id ? 'bg-white shadow-sm' : 'bg-slate-50 group-hover:bg-white'
                  }`}>
                    {template.icon}
                  </div>
                  <div>
                    <h4 className={`text-xs font-black mb-1 ${
                      formData.templateId === template.id ? 'text-primary-700' : 'text-slate-700'
                    }`}>{template.label}</h4>
                    <p className="text-[10px] text-slate-500 leading-tight">{template.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <hr className="border-slate-100" />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Right Column: Basic Info */}
            <div className="lg:col-span-2 space-y-6">
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">موضوع المراسلة</label>
                <input
                  required
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="أدخل عنوان المراسلة الرسمي..."
                  className="w-full px-5 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:ring-4 focus:ring-primary-500/10 focus:border-primary-500 transition-all outline-none font-bold text-slate-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">الجهة المستفيدة *</label>
                  <div className="relative">
                    <Building2 className="absolute ltr:left-4 rtl:right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <select
                      required
                      value={formData.receiverOrgId}
                      onChange={(e) => setFormData({ ...formData, receiverOrgId: e.target.value, receiverEmployeeId: '' })}
                      className="w-full ltr:pl-11 rtl:pr-11 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:ring-4 focus:ring-primary-500/10 focus:border-primary-500 transition-all outline-none font-bold text-slate-800"
                    >
                      <option value="">اختر القسم / الإدارة...</option>
                      {departments.map(dept => (
                        <option key={dept.id} value={dept.id}>{dept.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">المستلم (اختياري)</label>
                  <div className="relative">
                    <Building2 className="absolute ltr:left-4 rtl:right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <select
                      value={formData.receiverEmployeeId}
                      onChange={(e) => setFormData({ ...formData, receiverEmployeeId: e.target.value })}
                      className="w-full ltr:pl-11 rtl:pr-11 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:ring-4 focus:ring-primary-500/10 focus:border-primary-500 transition-all outline-none font-bold text-slate-800"
                    >
                      <option value="">بدون مستلم محدد</option>
                      {receiverEmployees.map(employee => (
                        <option key={employee.id} value={employee.id}>{employee.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">نص الخطاب</label>
                <textarea
                  required
                  rows={12}
                  value={formData.content}
                  onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                  placeholder="نص الخطاب الإداري..."
                  className="w-full px-5 py-4 bg-slate-50 border-2 border-slate-100 rounded-xl focus:ring-4 focus:ring-primary-500/10 focus:border-primary-500 transition-all outline-none resize-none font-serif text-base leading-relaxed text-slate-800"
                ></textarea>
              </div>
            </div>

            {/* Left Column: Classifications & Metadata */}
            <div className="space-y-6">
              <div className="bg-slate-50 rounded-2xl p-6 border-2 border-slate-100 space-y-6">
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-500 flex items-center gap-2">
                    <ShieldCheck className="w-3.5 h-3.5 text-primary-600" />
                    درجة السرية
                  </label>
                  <select
                    value={formData.confidentialityId}
                    onChange={(e) => setFormData({ ...formData, confidentialityId: e.target.value })}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500/20 transition-all outline-none text-sm font-bold"
                  >
                    <option value="">بلا درجة سرية</option>
                    {confidentialities.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-500 flex items-center gap-2">
                    <AlertCircle className="w-3.5 h-3.5 text-primary-600" />
                    درجة الأولوية
                  </label>
                  <select
                    value={formData.priorityId}
                    onChange={(e) => setFormData({ ...formData, priorityId: e.target.value })}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500/20 transition-all outline-none text-sm font-bold"
                  >
                    {priorities.map(priority => <option key={priority.id} value={priority.id}>{priority.label}</option>)}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-500 flex items-center gap-2">
                    <Hash className="w-3.5 h-3.5 text-primary-600" />
                    نوع المراسلة
                  </label>
                  <select
                    value={formData.typeId}
                    onChange={(e) => setFormData({ ...formData, typeId: e.target.value })}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500/20 transition-all outline-none text-sm font-bold"
                  >
                    {types.map(type => <option key={type.id} value={type.id}>{type.label}</option>)}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-500 flex items-center gap-2">
                    <Calendar className="w-3.5 h-3.5 text-primary-600" />
                    موعد الرد المطلوب
                  </label>
                  <input
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500/20 transition-all outline-none text-sm font-bold"
                  />
                </div>
              </div>
            </div>
          </div>
        </form>

        {/* Footer Actions */}
        <div className="px-8 py-6 bg-slate-50 border-t-2 border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 text-slate-400">
            <AlertCircle className="w-5 h-5" />
            <div className="text-right">
              <p className="text-[10px] font-black text-slate-600">نظام الحوكمة الرقمي</p>
              <p className="text-[9px]">تُسجَّل المراسلة في قاعدة البيانات وسجل التدقيق عند الحفظ</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onClose}
              className="px-8 py-3 text-sm font-black text-slate-500 hover:bg-slate-200 rounded-xl transition-all"
            >
              إلغاء
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isSaving}
              className="flex items-center gap-3 px-12 py-3 bg-slate-900 text-white rounded-xl font-black shadow-xl shadow-slate-200 hover:bg-black transition-all active:scale-95 disabled:opacity-60"
            >
              {isSaving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
              <span>{isSaving ? 'جارٍ الحفظ...' : 'اعتماد وإرسال'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
