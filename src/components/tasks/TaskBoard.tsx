import React from 'react';
import { Task } from '../../types';
import { priorityColors, priorityLabels } from '../../utils/taskUtils';
import { Calendar, User, MessageSquare, Paperclip, ListChecks } from 'lucide-react';
import { useTaskLookups } from '../../api/taskLookups';

interface TaskBoardProps {
  tasks: Task[];
  onTaskClick: (task: Task) => void;
}

export const TaskBoard: React.FC<TaskBoardProps> = ({ tasks, onTaskClick }) => {
  const { taskStatuses, taskPriorities } = useTaskLookups();
  
  // Use defined statuses as columns
  const columns = taskStatuses.length > 0 
    ? taskStatuses.map(s => ({ id: s.id, title: s.label, status: s.id, color: s.color }))
    : [
        { id: 'pending', title: 'قيد الانتظار', status: 'pending', color: '#64748b' },
        { id: 'in_progress', title: 'قيد التنفيذ', status: 'in_progress', color: '#3b82f6' },
        { id: 'completed', title: 'مكتملة', status: 'completed', color: '#10b981' }
      ];

  return (
    <div className="flex gap-4 h-full overflow-x-auto pb-4 custom-scrollbar">
      {columns.map(col => {
        const columnTasks = tasks.filter(task => task.status === col.status);
        
        return (
          <div key={col.id} className="flex-shrink-0 w-80 flex flex-col bg-slate-100/50 rounded-xl border border-slate-200 h-full">
            <div className="p-4 border-b border-slate-200/60 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-2 h-4 rounded-full" style={{ backgroundColor: col.color }}></div>
                <h3 className="font-bold text-slate-700 text-sm">{col.title}</h3>
              </div>
              <span className="bg-white text-slate-500 text-[10px] font-bold px-2 py-0.5 rounded-full border border-slate-200 shadow-sm">
                {columnTasks.length}
              </span>
            </div>
            
            <div className="flex-1 p-3 space-y-3 overflow-y-auto custom-scrollbar min-h-0">
              {columnTasks.map(task => (
                <div 
                  key={task.id} 
                  onClick={() => onTaskClick(task)}
                  className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-all cursor-pointer group"
                >
                  <div className="flex justify-between items-start mb-2">
                    <span className="text-[10px] font-mono font-bold text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded">{task.reference ?? task.id}</span>
                    <span 
                      className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border`}
                      style={{ 
                        backgroundColor: `${taskPriorities.find(p => p.id === task.priority)?.color || '#64748b'}20`,
                        color: taskPriorities.find(p => p.id === task.priority)?.color || '#64748b',
                        borderColor: `${taskPriorities.find(p => p.id === task.priority)?.color || '#64748b'}40`
                      }}
                    >
                      {taskPriorities.find(p => p.id === task.priority)?.label || priorityLabels[task.priority as keyof typeof priorityLabels] || task.priority}
                    </span>
                  </div>
                  
                  <h4 className="text-sm font-bold text-slate-800 mb-2 leading-tight group-hover:text-primary-600 transition-colors">
                    {task.title}
                  </h4>
                  
                  <div className="text-[10px] text-slate-500 mb-4 line-clamp-2 leading-relaxed">
                    {task.description || task.type}
                  </div>

                  <div className="flex items-center gap-3 mb-4">
                    {task.subTasks && task.subTasks.length > 0 && (
                      <div className="flex items-center gap-1 text-[10px] font-medium text-slate-500 bg-slate-50 px-1.5 py-0.5 rounded">
                        <ListChecks className="w-3 h-3 text-slate-400" />
                        {task.subTasks.filter(st => st.completed).length}/{task.subTasks.length}
                      </div>
                    )}
                    {task.attachments && task.attachments.length > 0 && (
                      <div className="flex items-center gap-1 text-[10px] font-medium text-slate-500">
                        <Paperclip className="w-3 h-3 text-slate-400" />
                        {task.attachments.length}
                      </div>
                    )}
                    {task.comments && task.comments.length > 0 && (
                      <div className="flex items-center gap-1 text-[10px] font-medium text-slate-500">
                        <MessageSquare className="w-3 h-3 text-slate-400" />
                        {task.comments.length}
                      </div>
                    )}
                  </div>
                  
                  <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 border border-slate-200">
                        <User className="w-3 h-3" />
                      </div>
                      <span className="text-[10px] font-bold text-slate-600">{task.assignee}</span>
                    </div>
                    <div className="flex flex-col gap-1.5 items-end">
                      <div className={`flex items-center gap-1.5 text-[10px] font-bold px-2 py-1 rounded-md border ${task.delayDays && task.delayDays > 0 ? 'bg-red-50 text-red-600 border-red-100' : 'bg-slate-50 text-slate-500 border-slate-100'}`}>
                        <Calendar className="w-3 h-3" />
                        {task.dueDate}
                        {task.delayDays && task.delayDays > 0 && ` (+${task.delayDays} أيام)`}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-16 bg-slate-100 h-1 rounded-full overflow-hidden">
                          <div 
                            className={`h-1 rounded-full ${task.progress === 100 ? 'bg-green-500' : task.progress > 0 ? 'bg-blue-500' : 'bg-transparent'}`}
                            style={{ width: `${task.progress}%` }}
                          ></div>
                        </div>
                        <span className="text-[9px] font-bold text-slate-500">{task.progress}%</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
};
