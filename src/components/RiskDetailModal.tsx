import React, { useState } from 'react';
import { X, Calendar, User, ShieldAlert, AlertTriangle, Link2, Activity, MessageSquare, History, Edit, Plus, FileText, Download } from 'lucide-react';
import { Risk, RiskTreatmentPlan } from '../types';
import { useSettings } from '../context/SettingsContext';

interface RiskDetailModalProps {
  risk: Risk;
  onClose: () => void;
  onUpdate: (updatedRisk: Risk) => void;
}

export const RiskDetailModal: React.FC<RiskDetailModalProps> = ({ risk, onClose, onUpdate }) => {
  const { riskCategories, riskStatuses, riskTreatmentStrategies } = useSettings();
  const [activeTab, setActiveTab] = useState<'details' | 'treatment' | 'audit'>('details');

  const getCategoryLabel = (id: string) => riskCategories.find(c => c.id === id)?.label || id;
  const getStatusLabel = (id: string) => riskStatuses.find(s => s.id === id)?.label || id;
  const getStatusColor = (id: string) => riskStatuses.find(s => s.id === id)?.color || '#94a3b8';
  const getStrategyLabel = (id: string) => riskTreatmentStrategies.find(s => s.id === id)?.label || id;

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

  const handleAddTreatmentPlan = () => {
    // Logic to add a new treatment plan
    const newPlan: RiskTreatmentPlan = {
      id: `TP-${Date.now()}`,
      strategyId: riskTreatmentStrategies[0]?.id || 'mitigate',
      description: 'خطة معالجة جديدة...',
      owner: 'مالك الخطة',
      startDate: new Date().toISOString().split('T')[0],
      endDate: new Date().toISOString().split('T')[0],
      resources: '',
      completionPercentage: 0,
      status: 'pending'
    };
    onUpdate({ ...risk, treatmentPlans: [...(risk.treatmentPlans || []), newPlan] });
  };

  const updateTreatmentPlanProgress = (planId: string, percentage: number) => {
    const updatedPlans = risk.treatmentPlans?.map(p => 
      p.id === planId ? { ...p, completionPercentage: percentage, status: percentage === 100 ? 'completed' : 'in_progress' } : p
    ) as RiskTreatmentPlan[];
    onUpdate({ ...risk, treatmentPlans: updatedPlans });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-end bg-slate-900/60 backdrop-blur-sm">
      <div className="bg-white w-full max-w-3xl h-full shadow-2xl flex flex-col animate-in slide-in-from-left duration-300">
        
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-200 flex items-center justify-between bg-slate-50 shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-white border border-slate-200 rounded-xl flex items-center justify-center shadow-sm">
              <ShieldAlert className={`w-6 h-6 ${risk.residualLevel === 'critical' || risk.inherentLevel === 'critical' ? 'text-red-500' : 'text-slate-700'}`} />
            </div>
            <div>
              <div className="flex items-center gap-3 mb-1">
                <span className="text-[10px] font-mono font-black text-slate-500 bg-slate-200/50 px-2 py-0.5 rounded-md">{risk.id}</span>
                <span 
                  className="text-[10px] font-black text-white px-2 py-0.5 rounded-md shadow-sm"
                  style={{ backgroundColor: getStatusColor(risk.statusId) }}
                >
                  {getStatusLabel(risk.statusId)}
                </span>
              </div>
              <h2 className="text-xl font-black text-slate-800">{risk.title}</h2>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-slate-200 rounded-full transition-colors text-slate-500">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation */}
        <div className="flex items-center px-6 border-b border-slate-200 bg-white shrink-0">
          {[
            { id: 'details', label: 'تفاصيل الخطر', icon: <FileText className="w-4 h-4" /> },
            { id: 'treatment', label: 'خطط المعالجة', icon: <Activity className="w-4 h-4" /> },
            { id: 'audit', label: 'السجل الزمني (Audit)', icon: <History className="w-4 h-4" /> }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 px-4 py-4 text-sm font-black transition-all border-b-2 -mb-px ${
                activeTab === tab.id 
                  ? 'border-primary-600 text-primary-700' 
                  : 'border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50'
              }`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 lg:p-8 custom-scrollbar bg-slate-50">
          
          {activeTab === 'details' && (
            <div className="space-y-8 animate-in fade-in duration-300">
              
              {/* Description & Cause */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
                <div>
                  <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-wider mb-2">وصف الخطر</h4>
                  <p className="text-sm font-medium text-slate-700 leading-relaxed bg-slate-50 p-4 rounded-xl border border-slate-100">
                    {risk.description}
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-wider mb-2">السبب الجذري / المسبب</h4>
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                      <span className="text-sm font-bold text-slate-700">{risk.rootCause || 'غير محدد'}</span>
                    </div>
                  </div>
                  <div>
                    <h4 className="text-[11px] font-black text-slate-400 uppercase tracking-wider mb-2">الأصل المرتبط (Asset)</h4>
                    <div className="flex items-center gap-2">
                      <Link2 className="w-4 h-4 text-slate-400 shrink-0" />
                      <span className="text-sm font-bold text-slate-700">{risk.linkedAsset || 'غير محدد'}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Assessment Comparison */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-1.5 h-full bg-slate-300"></div>
                  <h4 className="text-sm font-black text-slate-800 mb-4">التقييم المتأصل (Inherent)</h4>
                  <div className="flex items-center justify-between mb-4">
                    <span className={`px-3 py-1 rounded-lg text-xs font-black border ${levelColors[risk.inherentLevel]}`}>
                      {levelLabels[risk.inherentLevel]}
                    </span>
                    <span className="text-2xl font-black text-slate-300">{risk.inherentProbability * risk.inherentImpact}</span>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-1">
                        <span>الاحتمالية (P)</span>
                        <span>{risk.inherentProbability} / 5</span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div className="bg-slate-400 h-full rounded-full" style={{ width: `${(risk.inherentProbability / 5) * 100}%` }}></div>
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-1">
                        <span>التأثير (I)</span>
                        <span>{risk.inherentImpact} / 5</span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div className="bg-slate-400 h-full rounded-full" style={{ width: `${(risk.inherentImpact / 5) * 100}%` }}></div>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative overflow-hidden">
                  <div className="absolute top-0 right-0 w-1.5 h-full bg-emerald-400"></div>
                  <h4 className="text-sm font-black text-slate-800 mb-4">التقييم المتبقي (Residual)</h4>
                  <div className="flex items-center justify-between mb-4">
                    <span className={`px-3 py-1 rounded-lg text-xs font-black border ${levelColors[risk.residualLevel]}`}>
                      {levelLabels[risk.residualLevel]}
                    </span>
                    <span className="text-2xl font-black text-emerald-100">{risk.residualProbability * risk.residualImpact}</span>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-1">
                        <span>الاحتمالية (P)</span>
                        <span>{risk.residualProbability} / 5</span>
                      </div>
                      <div className="w-full bg-emerald-50 h-2 rounded-full overflow-hidden">
                        <div className="bg-emerald-400 h-full rounded-full" style={{ width: `${(risk.residualProbability / 5) * 100}%` }}></div>
                      </div>
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] font-bold text-slate-500 mb-1">
                        <span>التأثير (I)</span>
                        <span>{risk.residualImpact} / 5</span>
                      </div>
                      <div className="w-full bg-emerald-50 h-2 rounded-full overflow-hidden">
                        <div className="bg-emerald-400 h-full rounded-full" style={{ width: `${(risk.residualImpact / 5) * 100}%` }}></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Meta Data */}
              <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                  <div>
                    <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">تصنيف الخطر</span>
                    <span className="text-sm font-bold text-slate-700">{getCategoryLabel(risk.categoryId)}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">تاريخ الإنشاء</span>
                    <span className="text-sm font-bold text-slate-700">{risk.creationDate}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">المالك المسؤول</span>
                    <span className="text-sm font-bold text-slate-700">{risk.actionOwner || 'غير محدد'}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-black text-slate-400 uppercase tracking-wider mb-1">مؤشر المخاطر (KRI)</span>
                    <span className="text-sm font-bold text-slate-700">{risk.kri || 'لا يوجد'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'treatment' && (
            <div className="space-y-6 animate-in fade-in duration-300">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-black text-slate-800">خطط وإجراءات المعالجة</h3>
                <button 
                  onClick={handleAddTreatmentPlan}
                  className="flex items-center gap-2 bg-primary-50 text-primary-700 px-4 py-2 rounded-xl text-xs font-black hover:bg-primary-100 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  إضافة خطة
                </button>
              </div>

              {(!risk.treatmentPlans || risk.treatmentPlans.length === 0) ? (
                <div className="text-center py-12 bg-white rounded-2xl border border-slate-200 border-dashed">
                  <Activity className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500 font-bold text-sm">لا توجد خطط معالجة مسجلة حالياً</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {risk.treatmentPlans.map(plan => (
                    <div key={plan.id} className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm relative group">
                      <div className="absolute top-4 left-4 opacity-0 group-hover:opacity-100 transition-opacity flex gap-2">
                        <button className="p-1.5 text-slate-400 hover:text-primary-600 bg-slate-50 hover:bg-primary-50 rounded-lg">
                          <Edit className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between mb-4">
                        <span className="text-[10px] font-black text-primary-700 bg-primary-50 px-2.5 py-1 rounded-lg uppercase tracking-wider border border-primary-100">
                          {getStrategyLabel(plan.strategyId)}
                        </span>
                        <div className="flex items-center gap-4 text-[10px] font-bold text-slate-500">
                          <div className="flex items-center gap-1.5"><Calendar className="w-3.5 h-3.5" /> {plan.startDate} إلى {plan.endDate}</div>
                          <div className="flex items-center gap-1.5"><User className="w-3.5 h-3.5" /> {plan.owner}</div>
                        </div>
                      </div>
                      <p className="text-sm font-medium text-slate-700 leading-relaxed mb-6">
                        {plan.description}
                      </p>
                      
                      {/* Progress Slider */}
                      <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                        <div className="flex justify-between items-center mb-2">
                          <span className="text-xs font-black text-slate-600">نسبة الإنجاز</span>
                          <span className={`text-xs font-black ${plan.completionPercentage === 100 ? 'text-emerald-600' : 'text-primary-600'}`}>
                            {plan.completionPercentage}%
                          </span>
                        </div>
                        <input 
                          type="range" 
                          min="0" max="100" step="5"
                          value={plan.completionPercentage}
                          onChange={(e) => updateTreatmentPlanProgress(plan.id, parseInt(e.target.value))}
                          className={`w-full ${plan.completionPercentage === 100 ? 'accent-emerald-500' : 'accent-primary-600'}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'audit' && (
            <div className="space-y-6 animate-in fade-in duration-300">
              {(!risk.auditTrail || risk.auditTrail.length === 0) ? (
                <div className="text-center py-12 bg-white rounded-2xl border border-slate-200 border-dashed">
                  <History className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500 font-bold text-sm">لا توجد سجلات متاحة</p>
                </div>
              ) : (
                <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="relative border-r-2 border-slate-100 pr-6 space-y-8">
                    {risk.auditTrail.map((log, index) => (
                      <div key={log.id} className="relative">
                        <div className="absolute -right-[31px] top-1 w-4 h-4 bg-white border-2 border-primary-500 rounded-full shadow-sm"></div>
                        <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-black text-slate-800 text-sm">{log.action}</h4>
                            <span className="text-[10px] font-bold text-slate-400 font-mono">{log.date}</span>
                          </div>
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="font-bold text-slate-500 flex items-center gap-1.5">
                              <User className="w-3.5 h-3.5" />
                              {log.user}
                            </span>
                          </div>
                          {log.details && (
                            <p className="mt-2 text-xs font-medium text-slate-600 bg-white p-2 rounded-lg border border-slate-100">
                              {log.details}
                            </p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

        </div>
      </div>
    </div>
  );
};
