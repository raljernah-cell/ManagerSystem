import React, { useState, useEffect } from 'react';
import { X, Save, AlertCircle, ShieldAlert, Loader2 } from 'lucide-react';
import { Risk, RiskCategory, RiskStatus, RiskTreatmentStrategy, OrgEntity } from '../types';
import { useSettings } from '../context/SettingsContext';
import { useFirestoreCollection } from '../hooks/useFirestoreCollection';

interface RiskFormProps {
  onClose: () => void;
  onSave: (risk: Risk) => void;
}

const getRiskLevel = (probability: number, impact: number): 'low' | 'medium' | 'high' | 'critical' => {
  const score = probability * impact;
  if (score >= 20) return 'critical';
  if (score >= 12) return 'high';
  if (score >= 6) return 'medium';
  return 'low';
};

export const RiskForm: React.FC<RiskFormProps> = ({ onClose, onSave }) => {
  const { riskCategories, riskStatuses, riskTreatmentStrategies } = useSettings();
  const { data: departments } = useFirestoreCollection<OrgEntity>('departments');
  const [isSaving, setIsSaving] = useState(false);

  const [formData, setFormData] = useState<Partial<Risk>>({
    id: `RSK-${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`,
    title: '',
    description: '',
    categoryId: riskCategories[0]?.id || '',
    statusId: riskStatuses[0]?.id || '',
    inherentProbability: 1,
    inherentImpact: 1,
    inherentLevel: 'low',
    treatmentStrategyId: riskTreatmentStrategies[0]?.id || '',
    mitigation: '',
    actionOwner: '',
    dueDate: new Date().toISOString().split('T')[0],
    residualProbability: 1,
    residualImpact: 1,
    residualLevel: 'low',
    kri: ''
  });

  // Auto-calculate levels when probability or impact changes
  useEffect(() => {
    setFormData(prev => ({
      ...prev,
      inherentLevel: getRiskLevel(prev.inherentProbability as number, prev.inherentImpact as number),
      residualLevel: getRiskLevel(prev.residualProbability as number, prev.residualImpact as number),
    }));
  }, [formData.inherentProbability, formData.inherentImpact, formData.residualProbability, formData.residualImpact]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title?.trim() || !formData.description?.trim()) {
      alert('يرجى كتابة عنوان الخطر ووصفه التفصيلي.');
      return;
    }
    setIsSaving(true);
    try {
      await onSave(formData as Risk);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const levelColors = {
    low: 'bg-emerald-50 text-emerald-600 border-emerald-200',
    medium: 'bg-amber-50 text-amber-600 border-amber-200',
    high: 'bg-orange-50 text-orange-600 border-orange-200',
    critical: 'bg-red-50 text-red-600 border-red-200',
  };

  const levelLabels = {
    low: 'منخفض',
    medium: 'متوسط',
    high: 'مرتفع',
    critical: 'حرج',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-800 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-white/10 rounded-xl">
              <ShieldAlert className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-black">تسجيل خطر جديد</h2>
              <p className="text-[10px] text-slate-300 font-mono">{formData.id}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/10 rounded-full transition-colors text-white/60">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 lg:p-8 custom-scrollbar space-y-8">
          
          {/* Basic Info */}
          <div className="space-y-6 bg-slate-50 p-6 rounded-2xl border border-slate-100">
            <h3 className="font-bold text-slate-800 border-b border-slate-200 pb-2">المعلومات الأساسية</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2 md:col-span-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">عنوان الخطر</label>
                <input 
                  required
                  type="text" 
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:border-primary-500 font-bold text-slate-700 text-sm"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">وصف تفصيلي للخطر</label>
                <textarea 
                  required
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:border-primary-500 font-medium text-slate-700 text-sm resize-none"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">السبب الجذري / المسبب</label>
                <input 
                  type="text" 
                  value={formData.rootCause || ''}
                  onChange={(e) => setFormData({...formData, rootCause: e.target.value})}
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:border-primary-500 font-medium text-slate-700 text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">الأصل المرتبط (الجهة)</label>
                <select 
                  value={formData.linkedAsset || ''}
                  onChange={(e) => setFormData({...formData, linkedAsset: e.target.value})}
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:border-primary-500 font-medium text-slate-700 text-sm"
                >
                  <option value="">-- اختر الجهة --</option>
                  {departments.map(org => (
                    <option key={org.id} value={org.name}>{org.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">تاريخ الإنشاء</label>
                <input 
                  type="date" 
                  required
                  value={formData.creationDate || new Date().toISOString().split('T')[0]}
                  onChange={(e) => setFormData({...formData, creationDate: e.target.value})}
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:border-primary-500 font-bold text-slate-700 text-sm"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">تصنيف الخطر</label>
                <select 
                  value={formData.categoryId}
                  onChange={(e) => setFormData({...formData, categoryId: e.target.value})}
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:border-primary-500 font-bold text-slate-700 text-sm"
                >
                  {riskCategories.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">الحالة الحالية</label>
                <select 
                  value={formData.statusId}
                  onChange={(e) => setFormData({...formData, statusId: e.target.value})}
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:border-primary-500 font-bold text-slate-700 text-sm"
                >
                  {riskStatuses.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Inherent Risk */}
            <div className="space-y-6 bg-slate-50 p-6 rounded-2xl border border-slate-100">
              <h3 className="font-bold text-slate-800 border-b border-slate-200 pb-2">التقييم المتأصل (Inherent)</h3>
              <div className="space-y-4">
                <div>
                  <label className="text-[11px] font-black text-slate-500 flex justify-between mb-2">
                    <span>الاحتمالية (Probability)</span>
                    <span className="text-primary-600">{formData.inherentProbability}</span>
                  </label>
                  <input 
                    type="range" min="1" max="5" 
                    value={formData.inherentProbability} 
                    onChange={e => setFormData({...formData, inherentProbability: parseInt(e.target.value) as any})}
                    className="w-full accent-primary-600"
                  />
                  <div className="flex justify-between text-[9px] text-slate-400 mt-1"><span>نادر</span><span>شبه مؤكد</span></div>
                </div>
                <div>
                  <label className="text-[11px] font-black text-slate-500 flex justify-between mb-2">
                    <span>التأثير (Impact)</span>
                    <span className="text-primary-600">{formData.inherentImpact}</span>
                  </label>
                  <input 
                    type="range" min="1" max="5" 
                    value={formData.inherentImpact} 
                    onChange={e => setFormData({...formData, inherentImpact: parseInt(e.target.value) as any})}
                    className="w-full accent-primary-600"
                  />
                  <div className="flex justify-between text-[9px] text-slate-400 mt-1"><span>طفيف</span><span>كارثي</span></div>
                </div>
                <div className="pt-4 border-t border-slate-200 flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-600">مستوى الخطر المتأصل:</span>
                  <span className={`px-3 py-1 rounded-lg text-xs font-black border ${levelColors[formData.inherentLevel!]}`}>
                    {levelLabels[formData.inherentLevel!]}
                  </span>
                </div>
              </div>
            </div>

            {/* Residual Risk */}
            <div className="space-y-6 bg-emerald-50/30 p-6 rounded-2xl border border-emerald-100">
              <h3 className="font-bold text-slate-800 border-b border-emerald-200 pb-2">التقييم المتبقي (Residual)</h3>
              <div className="space-y-4">
                <div>
                  <label className="text-[11px] font-black text-slate-500 flex justify-between mb-2">
                    <span>الاحتمالية (Probability)</span>
                    <span className="text-emerald-600">{formData.residualProbability}</span>
                  </label>
                  <input 
                    type="range" min="1" max="5" 
                    value={formData.residualProbability} 
                    onChange={e => setFormData({...formData, residualProbability: parseInt(e.target.value) as any})}
                    className="w-full accent-emerald-600"
                  />
                  <div className="flex justify-between text-[9px] text-slate-400 mt-1"><span>نادر</span><span>شبه مؤكد</span></div>
                </div>
                <div>
                  <label className="text-[11px] font-black text-slate-500 flex justify-between mb-2">
                    <span>التأثير (Impact)</span>
                    <span className="text-emerald-600">{formData.residualImpact}</span>
                  </label>
                  <input 
                    type="range" min="1" max="5" 
                    value={formData.residualImpact} 
                    onChange={e => setFormData({...formData, residualImpact: parseInt(e.target.value) as any})}
                    className="w-full accent-emerald-600"
                  />
                  <div className="flex justify-between text-[9px] text-slate-400 mt-1"><span>طفيف</span><span>كارثي</span></div>
                </div>
                <div className="pt-4 border-t border-emerald-200 flex justify-between items-center">
                  <span className="text-xs font-bold text-slate-600">مستوى الخطر المتبقي:</span>
                  <span className={`px-3 py-1 rounded-lg text-xs font-black border ${levelColors[formData.residualLevel!]}`}>
                    {levelLabels[formData.residualLevel!]}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Treatment & Monitoring */}
          <div className="space-y-6 bg-slate-50 p-6 rounded-2xl border border-slate-100">
            <h3 className="font-bold text-slate-800 border-b border-slate-200 pb-2">المعالجة والمراقبة</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">استراتيجية المعالجة</label>
                <select 
                  value={formData.treatmentStrategyId}
                  onChange={(e) => setFormData({...formData, treatmentStrategyId: e.target.value})}
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:border-primary-500 font-bold text-slate-700 text-sm"
                >
                  {riskTreatmentStrategies.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">مؤشر المخاطر (KRI)</label>
                <input 
                  type="text" 
                  value={formData.kri}
                  onChange={(e) => setFormData({...formData, kri: e.target.value})}
                  placeholder="مثال: نسبة الخلل المسموح..."
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:border-primary-500 font-medium text-slate-700 text-sm"
                />
              </div>
              <div className="space-y-2 md:col-span-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">خطة المعالجة / التخفيف (Mitigation)</label>
                <textarea 
                  required
                  rows={2}
                  value={formData.mitigation}
                  onChange={(e) => setFormData({...formData, mitigation: e.target.value})}
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:border-primary-500 font-medium text-slate-700 text-sm resize-none"
                />
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">الجهة / المالك المسؤول</label>
                <select 
                  required
                  value={formData.actionOwner}
                  onChange={(e) => setFormData({...formData, actionOwner: e.target.value})}
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:border-primary-500 font-bold text-slate-700 text-sm"
                >
                  <option value="">-- اختر الجهة المسؤولة --</option>
                  {departments.map(org => (
                    <option key={org.id} value={org.name}>{org.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <label className="text-[11px] font-black text-slate-500 uppercase tracking-wider">تاريخ المراجعة المستهدف</label>
                <input 
                  required
                  type="date" 
                  value={formData.dueDate}
                  onChange={(e) => setFormData({...formData, dueDate: e.target.value})}
                  className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:border-primary-500 font-bold text-slate-700 text-sm"
                />
              </div>
            </div>
          </div>

        </form>

        {/* Footer */}
        <div className="px-8 py-5 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 text-slate-400">
            <AlertCircle className="w-4 h-4" />
            <span className="text-[10px] font-bold">سيتم إضافة الخطر للسجل وحساب مستوى الخطر آلياً</span>
          </div>
          <div className="flex items-center gap-3">
            <button 
              type="button" 
              onClick={onClose}
              className="px-6 py-2.5 text-sm font-bold text-slate-500 hover:bg-slate-200 rounded-xl transition-all"
            >
              إلغاء
            </button>
            <button 
              type="submit"
              disabled={isSaving}
              onClick={handleSubmit}
              className="flex items-center gap-2 px-8 py-2.5 bg-slate-900 text-white rounded-xl font-black shadow-lg shadow-slate-200 hover:bg-black transition-all active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>جاري الحفظ...</span>
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  <span>حفظ واعتماد</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
