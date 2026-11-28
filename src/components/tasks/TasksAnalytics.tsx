import React from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, Legend, LineChart, Line 
} from 'recharts';
import { Task } from '../../types';
import { statusLabels, statusColorsHex, priorityLabels } from '../../utils/taskUtils';

import { useSettings } from '../../context/SettingsContext';

interface TasksAnalyticsProps {
  tasks: Task[];
}

export const TasksAnalytics: React.FC<TasksAnalyticsProps> = ({ tasks }) => {
  const { taskStatuses, taskPriorities } = useSettings();
  
  // 1. Tasks by Status
  const statusData = Object.entries(
    tasks.reduce((acc, task) => {
      acc[task.status] = (acc[task.status] || 0) + 1;
      return acc;
    }, {} as Record<string, number>)
  ).map(([statusId, count]) => {
    const statusInfo = taskStatuses.find(s => s.id === statusId);
    return {
      name: statusInfo?.label || statusLabels[statusId as keyof typeof statusLabels] || statusId,
      value: count,
      color: statusInfo?.color || statusColorsHex[statusId as keyof typeof statusColorsHex] || '#cbd5e1'
    };
  });

  // 5. Tasks by Priority
  const priorityData = Object.entries(
    tasks.reduce((acc, task) => {
      acc[task.priority] = (acc[task.priority] || 0) + 1;
      return acc;
    }, {} as Record<string, number>)
  ).map(([priorityId, count]) => {
    const priorityInfo = taskPriorities.find(p => p.id === priorityId);
    return {
      name: priorityInfo?.label || priorityLabels[priorityId as keyof typeof priorityLabels] || priorityId,
      value: count,
      color: priorityInfo?.color || '#cbd5e1'
    };
  });

  // 2. Average Progress by Department
  const deptProgressRaw = tasks.reduce((acc, task) => {
    if (!acc[task.department]) {
      acc[task.department] = { total: 0, count: 0 };
    }
    acc[task.department].total += task.progress;
    acc[task.department].count += 1;
    return acc;
  }, {} as Record<string, { total: number, count: number }>);

  const deptProgress = Object.entries(deptProgressRaw).map(([dept, data]) => ({
    name: dept,
    progress: Math.round((data as any).total / (data as any).count)
  })).sort((a, b) => b.progress - a.progress);

  // 3. Task Load by Assignee (Top 5)
  const assigneeLoadRaw = tasks.reduce((acc, task) => {
    acc[task.assignee] = (acc[task.assignee] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const assigneeLoad = Object.entries(assigneeLoadRaw).map(([name, count]) => ({
    name,
    count: count as number
  })).sort((a, b) => (b.count as number) - (a.count as number)).slice(0, 5);

  // 4. Completion Speed (Lead Time) by Department
  // For tasks that are completed, calculate days from startDate to actualCompletionDate
  const deptSpeedRaw = tasks.filter(t => t.status === 'completed' && t.startDate && t.actualCompletionDate).reduce((acc, task) => {
    const start = new Date(task.startDate!);
    const end = new Date(task.actualCompletionDate!);
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    if (!acc[task.department]) {
      acc[task.department] = { totalDays: 0, count: 0 };
    }
    acc[task.department].totalDays += diffDays;
    acc[task.department].count += 1;
    return acc;
  }, {} as Record<string, { totalDays: number, count: number }>);

  const deptSpeed = Object.entries(deptSpeedRaw).map(([dept, data]) => ({
    name: dept,
    avgDays: Math.round((data as any).totalDays / (data as any).count)
  })).sort((a, b) => a.avgDays - b.avgDays);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-10">
      {/* Status Distribution */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm h-80">
        <h3 className="text-sm font-bold text-slate-800 mb-4">توزيع المهام حسب الحالة</h3>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={statusData}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={80}
              paddingAngle={5}
              dataKey="value"
            >
              {statusData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip 
              contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
            />
            <Legend verticalAlign="bottom" height={36}/>
          </PieChart>
        </ResponsiveContainer>
      </div>

      {/* Department Progress */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm h-80">
        <h3 className="text-sm font-bold text-slate-800 mb-4">متوسط نسبة الإنجاز حسب الإدارة</h3>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={deptProgress} layout="vertical" margin={{ left: 40 }}>
            <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#f1f5f9" />
            <XAxis type="number" domain={[0, 100]} hide />
            <YAxis 
              dataKey="name" 
              type="category" 
              tick={{ fontSize: 10, fill: '#64748b' }} 
              width={100} 
              axisLine={false}
              tickLine={false}
            />
            <Tooltip 
              cursor={{ fill: '#f8fafc' }}
              contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
            />
            <Bar dataKey="progress" fill="#0284c7" radius={[0, 4, 4, 0]} barSize={20} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Completion Speed */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm h-80">
        <h3 className="text-sm font-bold text-slate-800 mb-4">متوسط سرعة الإنجاز (أيام)</h3>
        {deptSpeed.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={deptSpeed} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
              <Tooltip 
                cursor={{ fill: '#f8fafc' }}
                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
              />
              <Bar dataKey="avgDays" fill="#10b981" radius={[4, 4, 0, 0]} barSize={30} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full flex items-center justify-center text-slate-400 text-xs italic">
            لا توجد بيانات مهام مكتملة كافية
          </div>
        )}
      </div>

      {/* Assignee Load */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm h-80">
        <h3 className="text-sm font-bold text-slate-800 mb-4">أكثر الموظفين انشغالاً (عدد المهام)</h3>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={assigneeLoad} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
            <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
            <Tooltip 
              cursor={{ fill: '#f8fafc' }}
              contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
            />
            <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} barSize={30} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Priority Distribution */}
      <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm h-80">
        <h3 className="text-sm font-bold text-slate-800 mb-4">توزيع المهام حسب الأولوية</h3>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={priorityData}
              cx="50%"
              cy="50%"
              innerRadius={60}
              outerRadius={80}
              paddingAngle={5}
              dataKey="value"
            >
              {priorityData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip 
              contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
            />
            <Legend verticalAlign="bottom" height={36}/>
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
