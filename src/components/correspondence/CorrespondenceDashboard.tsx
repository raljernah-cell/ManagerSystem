import React from 'react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import { 
  FileText, 
  CheckCircle2, 
  Clock, 
  AlertTriangle,
  TrendingUp,
  Printer
} from 'lucide-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import { Correspondence } from '../../types';

interface CorrespondenceDashboardProps {
  correspondence: Correspondence[];
}

export const CorrespondenceDashboard: React.FC<CorrespondenceDashboardProps> = ({ correspondence }) => {
  const dashboardRef = React.useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = React.useState(false);

  const stats = {
    total: correspondence.length,
    registered: correspondence.filter(c => c.statusCode === 'registered').length,
    replied: correspondence.filter(c => c.statusCode === 'replied').length,
    archived: correspondence.filter(c => c.statusCode === 'archived').length,
    urgent: correspondence.filter(c => c.priorityCode === 'urgent' || c.priorityCode === 'very_urgent').length
  };

  const statusData = [
    { name: 'مسجلة', value: stats.registered, color: '#3b82f6' },
    { name: 'تم الرد', value: stats.replied, color: '#0f172a' },
    { name: 'مؤرشفة', value: stats.archived, color: '#94a3b8' }
  ];

  const priorityData = [
    { name: 'عاجل جداً', value: correspondence.filter(c => c.priorityCode === 'very_urgent').length },
    { name: 'عاجل', value: correspondence.filter(c => c.priorityCode === 'urgent').length },
    { name: 'عادي', value: correspondence.filter(c => c.priorityCode === 'normal').length }
  ];

  const exportDashboardPDF = async () => {
    if (!dashboardRef.current) return;
    
    setIsExporting(true);
    try {
      await document.fonts.ready;
      
      const element = dashboardRef.current;
      const dataUrl = await toPng(element, {
        quality: 1,
        pixelRatio: 2,
        backgroundColor: '#f8fafc',
        cacheBust: true,
      });
      
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4'
      });
      
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      pdf.addImage(dataUrl, 'PNG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
      pdf.save(`REPORT_DASHBOARD_${new Date().getTime()}.pdf`);
    } catch (error) {
      console.error('Export failed:', error);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-8 bg-slate-50 custom-scrollbar">
      <div ref={dashboardRef} className="max-w-7xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-black text-slate-900">نظرة عامة على المراسلات</h2>
            <p className="text-sm font-bold text-slate-500">إحصائيات وأداء الوحدة خلال الفترة الحالية</p>
          </div>
          <div className="flex items-center gap-3">
            <button 
              onClick={exportDashboardPDF}
              disabled={isExporting}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-xs font-black text-slate-700 shadow-sm hover:bg-slate-50 transition-all active:scale-95 disabled:opacity-50"
            >
              {isExporting ? (
                <div className="w-3 h-3 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin"></div>
              ) : (
                <Printer className="w-4 h-4" />
              )}
              تصدير التقرير
            </button>
            <div className="px-4 py-2 bg-white border border-slate-200 rounded-xl shadow-sm flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-green-500" />
              <span className="text-xs font-black text-slate-700">تحديث مباشر</span>
            </div>
          </div>
        </div>

        {/* Quick Stats Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[
            { label: 'إجمالي المراسلات', value: stats.total, icon: <FileText />, color: 'bg-slate-900', text: 'text-white' },
            { label: 'بانتظار الاعتماد', value: stats.registered, icon: <Clock />, color: 'bg-white', text: 'text-blue-600' },
            { label: 'تم الرد عليها', value: stats.replied, icon: <CheckCircle2 />, color: 'bg-white', text: 'text-green-600' },
            { label: 'عاجلة جداً', value: stats.urgent, icon: <AlertTriangle />, color: 'bg-white', text: 'text-red-600' }
          ].map((stat, idx) => (
            <div key={idx} className={`${stat.color} p-6 rounded-2xl border border-slate-200 shadow-sm flex items-center justify-between group hover:scale-[1.02] transition-transform`}>
              <div>
                <p className={`text-xs font-black mb-1 opacity-60 ${stat.color === 'bg-white' ? 'text-slate-500' : 'text-slate-300'}`}>{stat.label}</p>
                <p className={`text-3xl font-black ${stat.text}`}>{stat.value}</p>
              </div>
              <div className={`p-3 rounded-xl ${stat.color === 'bg-white' ? 'bg-slate-50 text-slate-400' : 'bg-white/10 text-white'}`}>
                {stat.icon}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Status Distribution */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="text-sm font-black text-slate-800 mb-6 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary-600" />
              توزيع الحالات الإدارية
            </h3>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {statusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-6 mt-4">
              {statusData.map((s, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: s.color }}></div>
                  <span className="text-[10px] font-black text-slate-500">{s.name}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Priority Levels */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="text-sm font-black text-slate-800 mb-6 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              مستويات الأولوية
            </h3>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={priorityData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis 
                    dataKey="name" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 10, fontWeight: 900, fill: '#64748b' }}
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fontSize: 10, fontWeight: 900, fill: '#64748b' }}
                  />
                  <Tooltip 
                    cursor={{ fill: '#f8fafc' }}
                    contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                    {priorityData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.name === 'عاجل جداً' ? '#ef4444' : entry.name === 'عاجل' ? '#f59e0b' : '#10b981'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Bottom Metrics */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 bg-slate-900 rounded-2xl p-8 text-white relative overflow-hidden">
            <div className="relative z-10">
              <h3 className="text-xl font-black mb-2">كفاءة الأرشفة الرقمية</h3>
              <p className="text-slate-400 text-sm mb-6 max-w-md">تمت أرشفة أكثر من ٩٥٪ من المراسلات الواردة خلال هذا الشهر بنجاح وتوثيقها رقمياً.</p>
              <button className="px-6 py-2 bg-white text-slate-900 rounded-xl text-xs font-black hover:bg-slate-100 transition-colors">
                عرض تقرير الأرشفة
              </button>
            </div>
            <TrendingUp className="absolute -bottom-10 -right-10 w-64 h-64 text-white opacity-5" />
          </div>
          
          <div className="bg-primary-600 rounded-2xl p-8 text-white flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mb-4">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h4 className="text-3xl font-black mb-1">٨٧٪</h4>
            <p className="text-xs font-bold opacity-80">معدل الاعتماد الرقمي السريع</p>
          </div>
        </div>
      </div>
    </div>
  );
};
