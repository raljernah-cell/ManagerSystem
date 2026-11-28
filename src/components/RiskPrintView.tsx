import React from 'react';
import { Risk, RiskCategory, RiskStatus, RiskTreatmentStrategy } from '../types';
import { ShieldAlert, Activity } from 'lucide-react';

interface RiskPrintViewProps {
  risks: Risk[];
  categories: RiskCategory[];
  statuses: RiskStatus[];
  strategies: RiskTreatmentStrategy[];
}

const levelLabels = {
  low: 'منخفض',
  medium: 'متوسط',
  high: 'مرتفع',
  critical: 'حرج',
};

const levelColors = {
  low: 'bg-emerald-50 text-emerald-600 border-emerald-200',
  medium: 'bg-amber-50 text-amber-600 border-amber-200',
  high: 'bg-orange-50 text-orange-600 border-orange-200',
  critical: 'bg-red-50 text-red-600 border-red-200',
};

export const RiskPrintView: React.FC<RiskPrintViewProps> = ({ risks, categories, statuses, strategies }) => {
  const getCategoryLabel = (id: string) => categories.find(c => c.id === id)?.label || id;
  const getStatusLabel = (id: string) => statuses.find(s => s.id === id)?.label || id;
  const getStrategyLabel = (id: string) => strategies.find(s => s.id === id)?.label || id;

  const currentDate = new Date().toLocaleDateString('ar-SA');

  return (
    <div className="hidden print:block w-full bg-white text-slate-900" dir="rtl">
      {/* Report Header */}
      <div className="flex items-center justify-between border-b-2 border-slate-800 pb-4 mb-6">
        <div className="flex items-center gap-3">
          <ShieldAlert className="w-8 h-8 text-slate-800" />
          <div>
            <h1 className="text-2xl font-black text-slate-900">تقرير سجل المخاطر المؤسسية</h1>
            <p className="text-sm text-slate-500 font-bold">تقرير دوري - إدارة المخاطر</p>
          </div>
        </div>
        <div className="text-left">
          <p className="text-sm font-bold text-slate-600">تاريخ الإصدار: <span className="font-mono">{currentDate}</span></p>
          <p className="text-sm font-bold text-slate-600">إجمالي المخاطر النشطة: <span className="font-mono text-lg">{risks.length}</span></p>
        </div>
      </div>

      {/* Dashboard Summary */}
      <div className="grid grid-cols-4 gap-4 mb-8">
        <div className="p-4 border border-slate-300 rounded-lg bg-slate-50">
          <h3 className="text-[10px] font-black text-slate-500 mb-1">مخاطر حرجة (قبل المعالجة)</h3>
          <p className="text-2xl font-black text-slate-800">{risks.filter(r => r.inherentLevel === 'critical').length}</p>
        </div>
        <div className="p-4 border border-slate-300 rounded-lg bg-slate-50">
          <h3 className="text-[10px] font-black text-slate-500 mb-1">مخاطر مرتفعة (قبل المعالجة)</h3>
          <p className="text-2xl font-black text-slate-800">{risks.filter(r => r.inherentLevel === 'high').length}</p>
        </div>
        <div className="p-4 border border-slate-300 rounded-lg bg-slate-50">
          <h3 className="text-[10px] font-black text-slate-500 mb-1">مخاطر حرجة (بعد المعالجة)</h3>
          <p className="text-2xl font-black text-slate-800">{risks.filter(r => r.residualLevel === 'critical').length}</p>
        </div>
        <div className="p-4 border border-slate-300 rounded-lg bg-slate-50">
          <h3 className="text-[10px] font-black text-slate-500 mb-1">مخاطر قيد المعالجة / مفتوحة</h3>
          <p className="text-2xl font-black text-slate-800">{risks.filter(r => r.statusId !== 'closed').length}</p>
        </div>
      </div>

      {/* Risk Table */}
      <h2 className="text-lg font-black text-slate-800 mb-4 border-b border-slate-200 pb-2">تفاصيل سجل المخاطر</h2>
      <table className="w-full text-right border-collapse border border-slate-300 text-xs">
        <thead className="bg-slate-100">
          <tr>
            <th className="border border-slate-300 p-2 font-bold w-16">الرمز</th>
            <th className="border border-slate-300 p-2 font-bold w-48">وصف الخطر / التصنيف</th>
            <th className="border border-slate-300 p-2 font-bold">الخطر المتأصل</th>
            <th className="border border-slate-300 p-2 font-bold w-64">استراتيجية المعالجة / المالك</th>
            <th className="border border-slate-300 p-2 font-bold">الخطر المتبقي</th>
            <th className="border border-slate-300 p-2 font-bold">الحالة</th>
          </tr>
        </thead>
        <tbody>
          {risks.map((risk, idx) => (
            <tr key={risk.id} className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}>
              <td className="border border-slate-300 p-2 align-top font-mono text-[10px] text-slate-600">{risk.id}</td>
              <td className="border border-slate-300 p-2 align-top">
                <p className="font-bold text-slate-800 mb-1">{risk.title}</p>
                <p className="text-[10px] text-slate-500 mb-1">{risk.description}</p>
                <span className="inline-block bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded text-[9px] font-bold">
                  {getCategoryLabel(risk.categoryId)}
                </span>
              </td>
              <td className="border border-slate-300 p-2 align-top">
                <span className="font-bold">{levelLabels[risk.inherentLevel]}</span>
                <div className="text-[10px] text-slate-500 mt-1">P:{risk.inherentProbability} x I:{risk.inherentImpact}</div>
              </td>
              <td className="border border-slate-300 p-2 align-top">
                <span className="text-[10px] font-bold text-primary-700 bg-primary-50 px-1.5 py-0.5 rounded border border-primary-100 inline-block mb-1">
                  {getStrategyLabel(risk.treatmentStrategyId || 'mitigate')}
                </span>
                <p className="text-[10px] text-slate-600 leading-tight mb-1 line-clamp-2">
                  {risk.mitigation || (risk.treatmentPlans?.[0]?.description || '-')}
                </p>
                <div className="text-[9px] text-slate-500 font-bold">
                  المالك: {risk.actionOwner || '-'} | الموعد: {risk.dueDate || '-'}
                </div>
              </td>
              <td className="border border-slate-300 p-2 align-top">
                <span className="font-bold">{levelLabels[risk.residualLevel]}</span>
                <div className="text-[10px] text-slate-500 mt-1">P:{risk.residualProbability} x I:{risk.residualImpact}</div>
              </td>
              <td className="border border-slate-300 p-2 align-top">
                <span className="font-bold">{getStatusLabel(risk.statusId)}</span>
                {risk.kri && (
                  <div className="mt-1 pt-1 border-t border-slate-200 text-[9px] text-slate-500">
                    KRI: {risk.kri}
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      
      <div className="mt-8 text-center text-[10px] text-slate-400 border-t border-slate-200 pt-4">
        تم تصدير هذا التقرير آلياً من نظام إدارة المخاطر. جميع الحقوق محفوظة © {new Date().getFullYear()}
      </div>
    </div>
  );
};
