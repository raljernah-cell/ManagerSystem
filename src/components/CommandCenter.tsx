import React, { useEffect, useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, BarChart, Bar } from 'recharts';
import { KPI } from '../types';
import { CheckCircle2 } from 'lucide-react';
import { useTasks } from '../context/TaskContext';
import { api } from '../api/client';

/** `GET /dashboard/summary` — already narrowed to the caller's data scope. */
interface DashboardSummary {
  tasks: {
    total: number;
    completed: number;
    byStatus: { label: string; count: number }[];
  };
  risks: { total: number };
  correspondence: { total: number };
  meetings: { upcomingNext7Days: number };
  employees: { active: number };
  quality: { recordsThisMonth: number };
  archive: { items: number };
}

export const CommandCenter: React.FC = () => {
  const { tasks } = useTasks();
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get<DashboardSummary>('/dashboard/summary')
      .then((data) => {
        if (!active) return;
        setSummary(data);
        setFailed(false);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalTasks = summary?.tasks.total ?? 0;
  const completedTasks = summary?.tasks.completed ?? 0;
  const taskCompletionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;
  const activeRisks = summary?.risks.total ?? 0;
  const pendingCorrespondence = summary?.correspondence.total ?? 0;
  const activeEmployees = summary?.employees.active ?? 0;

  const liveKPIs: KPI[] = [
    { id: '1', label: 'الموظفون النشطون', value: activeEmployees, trend: 'neutral', trendValue: 'نشط', status: 'good' },
    { id: '2', label: 'إنجاز المهام', value: `${taskCompletionRate}%`, trend: 'up', trendValue: `${completedTasks}/${totalTasks}`, status: taskCompletionRate >= 75 ? 'good' : 'warning' },
    { id: '3', label: 'المخاطر المسجلة', value: activeRisks, trend: activeRisks > 0 ? 'down' : 'up', trendValue: `${activeRisks} خطر`, status: activeRisks > 0 ? 'warning' : 'good' },
    { id: '4', label: 'المعاملات الجارية', value: pendingCorrespondence, trend: 'neutral', trendValue: `${pendingCorrespondence} معاملة`, status: 'good' },
    { id: '5', label: 'اجتماعات الأسبوع', value: summary?.meetings.upcomingNext7Days ?? 0, trend: 'up', trendValue: '7 أيام', status: 'good' },
    { id: '6', label: 'سجلات الجودة (هذا الشهر)', value: summary?.quality.recordsThisMonth ?? 0, trend: 'neutral', trendValue: `${summary?.archive.items ?? 0} مؤرشف`, status: 'good' },
  ];

  // Per-department performance from the task rows already loaded by TaskContext.
  const departmentPerformance = Object.values(
    tasks.reduce<Record<string, { name: string; completed: number; pending: number }>>((rows, task) => {
      const name = task.department || 'غير محدد';
      rows[name] = rows[name] ?? { name, completed: 0, pending: 0 };
      if (task.progress >= 100) rows[name].completed += 1;
      else rows[name].pending += 1;
      return rows;
    }, {}),
  ).slice(0, 6);

  const activityData = (summary?.tasks.byStatus ?? []).map((row) => ({ time: row.label, value: row.count }));

  return (
    <div className="p-6 space-y-6">
      {/* Top Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 shrink-0">
        {liveKPIs.map(kpi => (
          <div key={kpi.id} className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 flex flex-col justify-between min-h-[6rem]">
            <span className="text-slate-500 text-xs font-medium">{kpi.label}</span>
            <div className="flex items-baseline justify-between mt-2">
              <span className="text-2xl font-bold text-slate-800">{kpi.value}</span>
              <span className={`text-[10px] font-bold ${
                kpi.status === 'good' ? 'text-emerald-600' : 
                kpi.status === 'warning' ? 'text-orange-600' : 'text-red-600'
              }`}>
                {kpi.trendValue}
              </span>
            </div>
            <div className="w-full bg-slate-100 h-1 rounded-full mt-2">
              <div 
                className="bg-primary-600 h-1 rounded-full transition-all duration-300" 
                style={{ width: kpi.id === '2' ? `${taskCompletionRate}%` : '100%' }}
              ></div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
        {/* Main Chart */}
        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-800 flex items-center gap-2">📊 توزيع وحالة المهام التشغيلية</h3>
            <span className="px-2 py-1 bg-emerald-50 text-emerald-700 text-[11px] font-bold rounded flex items-center">
              <CheckCircle2 className="w-3 h-3 ml-1" />
              بيانات PostgreSQL حية
            </span>
          </div>
          <div className="h-72 w-full flex-1" dir="ltr">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activityData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <XAxis dataKey="time" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
                <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <CartesianGrid vertical={false} stroke="#e2e8f0" strokeDasharray="4 4" />
                <Tooltip 
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  itemStyle={{ color: '#1e293b', fontWeight: 600 }}
                />
                <Area type="monotone" dataKey="value" stroke="#3b82f6" strokeWidth={3} fillOpacity={1} fill="url(#colorValue)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Side Panel */}
        <div className="space-y-6 flex flex-col">
          <div className="bg-indigo-900 text-white rounded-xl shadow-lg p-5 flex flex-col gap-3 relative overflow-hidden">
            <div className="absolute -right-10 -top-10 w-32 h-32 bg-indigo-800 rounded-full opacity-50"></div>
            <div className="flex items-center gap-2">
              <span className="bg-indigo-400/30 p-1 rounded">✨</span>
              <h3 className="font-bold">حالة النظام الفعلي</h3>
            </div>
            <p className="text-[11px] text-indigo-100 leading-relaxed">
              {failed
                ? 'تعذر تحميل ملخص لوحة القيادة من الخادم.'
                : loading
                  ? 'جارٍ تحميل ملخص لوحة القيادة…'
                  : totalTasks === 0 && activeEmployees === 0
                    ? 'النظام جاهز لاستقبال بياناتك. يمكنك البدء بإضافة الموظفين والمهام والأقسام عبر القوائم.'
                    : `تم تسجيل ${activeEmployees} موظف و ${totalTasks} مهمة في قاعدة بيانات PostgreSQL.`}
            </p>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5 flex-1">
            <h3 className="font-bold text-slate-800 mb-4">أداء الأقسام المسجلة</h3>
            {departmentPerformance.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-8">لا توجد أقسام مسجلة حالياً</p>
            ) : (
              <div className="h-48 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={departmentPerformance} layout="vertical" margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                    <XAxis type="number" hide />
                    <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} width={80} />
                    <Tooltip cursor={{fill: 'transparent'}} />
                    <Bar dataKey="completed" stackId="a" fill="#10b981" radius={[0, 4, 4, 0]} />
                    <Bar dataKey="pending" stackId="a" fill="#e2e8f0" radius={[4, 0, 0, 4]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
