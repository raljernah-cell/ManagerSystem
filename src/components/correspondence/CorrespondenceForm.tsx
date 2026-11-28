import React, { useState } from 'react';
import { 
  X, 
  Send, 
  Save, 
  Paperclip, 
  User, 
  Building2,
  AlertCircle,
  Hash,
  ShieldCheck,
  Share2,
  Plus,
  PenTool,
  Bell,
  Calendar,
  Briefcase,
  FileText,
  LayoutTemplate
} from 'lucide-react';
import { CorrespondenceType, CorrespondencePriority } from '../../types';
import { useSettings } from '../../context/SettingsContext';
import { SignatureModal } from './SignatureModal';

interface CorrespondenceFormProps {
  onClose: () => void;
  onSave: (data: any) => void;
  types: CorrespondenceType[];
  priorities: CorrespondencePriority[];
}

export const CorrespondenceForm: React.FC<CorrespondenceFormProps> = ({ 
  onClose, 
  onSave,
  types,
  priorities
}) => {
  const { correspondenceConfidentialities } = useSettings();
  const [isSigning, setIsSigning] = useState(false);
  const [signatureImage, setSignatureImage] = useState<string | null>(null);
  
  const [formData, setFormData] = useState({
    title: '',
    receiver: '',
    receiverDepartment: '',
    content: '',
    typeId: types[0]?.id || 'internal',
    priorityId: 'normal',
    confidentialityId: 'public',
    distributionList: [] as string[],
    templateId: 'custom' as string,
    dueDate: '',
    serialNumber: `2026/${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}/COR`
  });

  const templates = [
    { 
      id: 'circular', 
      label: 'تعميم إداري', 
      desc: 'لإبلاغ الأقسام بقرار', 
      icon: <Bell className="w-5 h-5 text-amber-500" />,
      data: {
        title: 'تعميم إداري رقم ( ) بشأن ',
        content: 'السلام عليكم ورحمة الله وبركاته،\n\nنظراً لأهمية العمل وتطوير الأداء، نود إحاطتكم علماً بأنه تقرر الآتي:\n1. \n2. \n3. \n\nلذا نأمل من الجميع الالتزام بما ورد أعلاه اعتباراً من تاريخه.\n\nوتقبلوا تحياتنا،',
        typeId: 'internal',
        priorityId: 'high'
      }
    },
    { 
      id: 'meeting', 
      label: 'دعوة اجتماع', 
      desc: 'لجدولة اجتماع رسمي', 
      icon: <Calendar className="w-5 h-5 text-blue-500" />,
      data: {
        title: 'دعوة لحضور اجتماع ',
        content: 'السلام عليكم ورحمة الله وبركاته،\n\nيسرنا دعوتكم لحضور الاجتماع المقرر عقده يوم ( ) الموافق ( ) في تمام الساعة ( ) في قاعة الاجتماعات.\n\nجدول الأعمال:\n1. \n2. \n3. \n\nنأمل منكم الحضور في الموعد المحدد.\n\nوتقبلوا تحياتنا،',
        typeId: 'internal',
        priorityId: 'normal'
      }
    },
    { 
      id: 'task', 
      label: 'تكليف عمل', 
      desc: 'لإصدار تكليف بمهمة', 
      icon: <Briefcase className="w-5 h-5 text-emerald-500" />,
      data: {
        title: 'تكليف بمهمة عمل: ',
        content: 'السلام عليكم ورحمة الله وبركاته،\n\nبناءً على متطلبات العمل، يتم تكليفكم بالمهمة التالية:\n\nوصف المهمة:\n\n\nالمهام المطلوبة:\n- \n- \n\nموعد التسليم المتوقع: ( )\n\nمع تمنياتنا لكم بالتوفيق،',
        typeId: 'internal',
        priorityId: 'high'
      }
    },
    { 
      id: 'official', 
      label: 'خطاب رسمي', 
      desc: 'للجهات الخارجية', 
      icon: <FileText className="w-5 h-5 text-purple-500" />,
      data: {
        title: 'الموضوع: ',
        content: 'سعادة / (المسمى الوظيفي)\nالمحترم\nالسلام عليكم ورحمة الله وبركاته،\n\nإشارة إلى الموضوع أعلاه، نود إفادتكم بالتالي:\n\n\n\nشاكرين ومقدرين حسن تعاونكم معنا.\n\nوتقبلوا خالص التحية والتقدير،',
        typeId: 'external',
        priorityId: 'normal'
      }
    }
  ];

  const handleSelectTemplate = (template: typeof templates[0]) => {
    setFormData({
      ...formData,
      templateId: template.id,
      title: template.data.title,
      content: template.data.content,
      typeId: types.find(t => t.id === template.data.typeId)?.id || types[0]?.id || 'internal',
      priorityId: template.data.priorityId
    });
  };

  const [newDept, setNewDept] = useState('');

  const addDept = () => {
    if (newDept.trim() && !formData.distributionList.includes(newDept.trim())) {
      setFormData({
        ...formData,
        distributionList: [...formData.distributionList, newDept.trim()]
      });
      setNewDept('');
    }
  };

  const removeDept = (dept: string) => {
    setFormData({
      ...formData,
      distributionList: formData.distributionList.filter(d => d !== dept)
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      ...formData,
      id: Date.now().toString(),
      date: new Date().toISOString().split('T')[0],
      sender: 'مدير النظام',
      senderDepartment: 'إدارة النظام',
      statusId: signatureImage ? 'signed' : 'new',
      signatureImage,
      templateId: formData.templateId,
      dueDate: formData.dueDate || undefined,
      history: [
        { 
          action: 'إنشاء المراسلة', 
          user: 'مدير النظام', 
          date: new Date().toLocaleString('ar-SA'),
          signature: signatureImage || undefined
        }
      ]
    });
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
              <p className="text-[10px] text-slate-400 font-mono">الرقم المرجعي الإداري: {formData.serialNumber}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors text-white/60">
            <X className="w-7 h-7" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 lg:p-10 custom-scrollbar space-y-8">
          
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
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  placeholder="أدخل عنوان المراسلة الرسمي..."
                  className="w-full px-5 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:ring-4 focus:ring-primary-500/10 focus:border-primary-500 transition-all outline-none font-bold text-slate-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">موجه إلى</label>
                  <div className="relative">
                    <User className="absolute ltr:left-4 rtl:right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      required
                      type="text" 
                      value={formData.receiver}
                      onChange={(e) => setFormData({...formData, receiver: e.target.value})}
                      placeholder="اسم المستلم الرباعي..."
                      className="w-full ltr:pl-11 rtl:pr-11 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:ring-4 focus:ring-primary-500/10 focus:border-primary-500 transition-all outline-none font-bold text-slate-800"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">الإدارة / القسم</label>
                  <div className="relative">
                    <Building2 className="absolute ltr:left-4 rtl:right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      required
                      type="text" 
                      value={formData.receiverDepartment}
                      onChange={(e) => setFormData({...formData, receiverDepartment: e.target.value})}
                      placeholder="الجهة المستفيدة..."
                      className="w-full ltr:pl-11 rtl:pr-11 py-3 bg-slate-50 border-2 border-slate-100 rounded-xl focus:ring-4 focus:ring-primary-500/10 focus:border-primary-500 transition-all outline-none font-bold text-slate-800"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">نص الخطاب</label>
                <textarea 
                  required
                  rows={12}
                  value={formData.content}
                  onChange={(e) => setFormData({...formData, content: e.target.value})}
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
                    onChange={(e) => setFormData({...formData, confidentialityId: e.target.value})}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500/20 transition-all outline-none text-sm font-bold"
                  >
                    {correspondenceConfidentialities.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-500 flex items-center gap-2">
                    <AlertCircle className="w-3.5 h-3.5 text-primary-600" />
                    درجة الأولوية
                  </label>
                  <select 
                    value={formData.priorityId}
                    onChange={(e) => setFormData({...formData, priorityId: e.target.value})}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500/20 transition-all outline-none text-sm font-bold"
                  >
                    {priorities.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-500 flex items-center gap-2">
                    <Hash className="w-3.5 h-3.5 text-primary-600" />
                    نوع المراسلة
                  </label>
                  <select 
                    value={formData.typeId}
                    onChange={(e) => setFormData({...formData, typeId: e.target.value})}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary-500/20 transition-all outline-none text-sm font-bold"
                  >
                    {types.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                </div>
              </div>

              {/* Distribution List Input */}
              <div className="bg-slate-50 rounded-2xl p-6 border-2 border-slate-100 space-y-4">
                <label className="text-[11px] font-black text-slate-500 flex items-center gap-2">
                  <Share2 className="w-3.5 h-3.5 text-primary-600" />
                  قائمة التوزيع (صورة إلى)
                </label>
                <div className="flex gap-2">
                  <input 
                    type="text" 
                    value={newDept}
                    onChange={(e) => setNewDept(e.target.value)}
                    placeholder="اسم القسم/الإدارة..."
                    className="flex-1 px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs outline-none focus:border-primary-500"
                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addDept())}
                  />
                  <button 
                    type="button" 
                    onClick={addDept}
                    className="p-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {formData.distributionList.map(dept => (
                    <span key={dept} className="flex items-center gap-1 px-2 py-1 bg-white border border-slate-200 rounded text-[9px] font-bold text-slate-600">
                      {dept}
                      <button onClick={() => removeDept(dept)} className="text-slate-400 hover:text-red-500">
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <div className="bg-slate-50 rounded-2xl p-6 border-2 border-slate-100 space-y-4">
                <label className="text-[11px] font-black text-slate-500 flex items-center gap-2">
                  <PenTool className="w-3.5 h-3.5 text-primary-600" />
                  التوقيع الإلكتروني
                </label>
                {signatureImage ? (
                  <div className="relative group bg-white border border-slate-200 rounded-xl p-2 h-24 flex items-center justify-center">
                    <img src={signatureImage} alt="signature" className="h-full w-auto object-contain mix-blend-multiply" />
                    <button 
                      type="button"
                      onClick={() => setSignatureImage(null)}
                      className="absolute top-1 right-1 p-1 bg-red-100 text-red-500 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <button 
                    type="button"
                    onClick={() => setIsSigning(true)}
                    className="w-full py-4 border-2 border-dashed border-slate-300 rounded-xl text-slate-400 hover:text-primary-600 hover:border-primary-400 transition-all flex flex-col items-center gap-1"
                  >
                    <PenTool className="w-5 h-5" />
                    <span className="text-[10px] font-black">إضافة توقيع إلكتروني</span>
                  </button>
                )}
              </div>

              <div className="bg-slate-50 rounded-2xl p-6 border-2 border-slate-300 border-dashed text-center">
                <Paperclip className="w-6 h-6 text-slate-400 mx-auto mb-2" />
                <h4 className="text-xs font-black text-slate-800">إرفاق المستندات المؤيدة</h4>
                <p className="text-[9px] text-slate-400 mb-3">PDF, Images (Max 10MB)</p>
                <button type="button" className="px-4 py-1.5 bg-white border border-slate-200 rounded-lg text-[10px] font-black text-slate-700 hover:bg-slate-100 transition-colors shadow-sm">
                  رفع الملفات
                </button>
              </div>
            </div>
          </div>
        </form>

        {isSigning && (
          <SignatureModal 
            onClose={() => setIsSigning(false)}
            onSave={(data) => {
              setSignatureImage(data.signature);
              if (data.referrals) {
                setFormData(prev => ({
                  ...prev,
                  distributionList: Array.from(new Set([...prev.distributionList, ...data.referrals!]))
                }));
              }
              setIsSigning(false);
            }}
          />
        )}

        {/* Footer Actions */}
        <div className="px-8 py-6 bg-slate-50 border-t-2 border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3 text-slate-400">
            <AlertCircle className="w-5 h-5" />
            <div className="text-right">
              <p className="text-[10px] font-black text-slate-600">نظام الحوكمة الرقمي</p>
              <p className="text-[9px]">سيتم أرشفة المراسلة وتوثيق وقت الإرسال بدقة</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <button 
              type="button" 
              className="px-8 py-3 text-sm font-black text-slate-500 hover:bg-slate-200 rounded-xl transition-all"
            >
              حفظ كمسودة رسمية
            </button>
            <button 
              onClick={handleSubmit}
              className="flex items-center gap-3 px-12 py-3 bg-slate-900 text-white rounded-xl font-black shadow-xl shadow-slate-200 hover:bg-black transition-all active:scale-95"
            >
              <Send className="w-5 h-5" />
              <span>اعتماد وإرسال</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
