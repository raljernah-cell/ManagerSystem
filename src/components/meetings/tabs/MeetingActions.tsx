import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { MeetingActionItem, MeetingActionStatus, MeetingPriorityStatus, Task } from '../../../types';
import { useEmployees, useOrgEntities } from '../../../api/reference';

interface MeetingActionsProps {
  actionItems: MeetingActionItem[];
  setActionItems: React.Dispatch<React.SetStateAction<MeetingActionItem[]>>;
  newAction: any;
  setNewAction: React.Dispatch<React.SetStateAction<any>>;
  addActionItem: () => void;
  removeActionItem: (id: string) => void;
  meetingPriorityStatuses: MeetingPriorityStatus[];
  meetingActionStatuses: MeetingActionStatus[];
  setSelectedTaskAction: (task: Task) => void;
  mapActionToTask: (action: MeetingActionItem) => Task;
  calculateDelay: (dueDate: string, actualDate?: string) => number | null;
}

export const MeetingActions: React.FC<MeetingActionsProps> = ({
  actionItems,
  setActionItems,
  newAction,
  setNewAction,
  addActionItem,
  removeActionItem,
  meetingPriorityStatuses,
  meetingActionStatuses,
  setSelectedTaskAction,
  mapActionToTask,
  calculateDelay
}) => {
  const { departments } = useOrgEntities();
  const { employees } = useEmployees();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black text-slate-900">توصيات وقرارات الاجتماع</h2>
      </div>

      {/* Add Action Form */}
      <div className="p-5 bg-white border border-slate-200 rounded-2xl shadow-sm flex flex-col gap-4">
        <div className="space-y-1">
          <label className="text-[10px] font-black text-slate-400 uppercase">نص التوصية / القرار</label>
          <textarea 
            className="w-full bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500 h-20 py-3"
            placeholder="اكتب القرار المتخذ هنا..."
            value={newAction.task || ''}
            onChange={(e) => setNewAction({...newAction, task: e.target.value})}
          />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-[10px] font-black text-slate-400 uppercase">الجهة المنفذة (الهيكل التنظيمي)</label>
            <select 
              className="w-full bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500 py-3"
              value={newAction.executingEntityId || ''}
              onChange={(e) => {
                const org = departments.find(item => item.id === e.target.value);
                setNewAction({
                  ...newAction,
                  executingEntityId: e.target.value,
                  executingEntity: org?.name ?? '',
                  assignee: '',
                  assigneeId: '',
                });
              }}
            >
              <option value="">اختر الجهة...</option>
              {departments.map(entity => (
                <option key={entity.id} value={entity.id}>{entity.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-black text-slate-400 uppercase">المسؤول عن التنفيذ (موظف الجهة)</label>
            <select 
              className="w-full bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500 py-3"
              value={newAction.assigneeId || ''}
              onChange={(e) => {
                const employee = employees.find(item => item.id === e.target.value);
                setNewAction({
                  ...newAction,
                  assigneeId: e.target.value,
                  assignee: employee?.name ?? '',
                });
              }}
              disabled={!newAction.executingEntityId}
            >
              <option value="">اختر الموظف...</option>
              {employees.map(employee => (
                <option key={employee.id} value={employee.id}>{employee.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-black text-slate-400 uppercase">المسؤول عن المتابعة</label>
            <select 
              className="w-full bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500 py-3"
              value={newAction.followUpId || ''}
              onChange={(e) => {
                const employee = employees.find(item => item.id === e.target.value);
                setNewAction({
                  ...newAction,
                  followUpId: e.target.value,
                  followUpPerson: employee?.name ?? '',
                });
              }}
            >
              <option value="">اختر الموظف...</option>
              {employees.map(employee => (
                <option key={employee.id} value={employee.id}>{employee.name}</option>
              ))}
            </select>
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1">
            <label className="text-[10px] font-black text-slate-400 uppercase">الأولوية</label>
            <select 
              className="w-full bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500 py-3"
              value={newAction.priority || ''}
              onChange={(e) => setNewAction({...newAction, priority: e.target.value})}
            >
              {meetingPriorityStatuses.map(priority => (
                <option key={priority.id} value={priority.id}>{priority.label}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-black text-slate-400 uppercase">الحالة</label>
            <select 
              className="w-full bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500 py-3"
              value={newAction.status || ''}
              onChange={(e) => setNewAction({...newAction, status: e.target.value as any})}
            >
              {meetingActionStatuses.map(status => (
                <option key={status.id} value={status.id}>{status.label}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-black text-slate-400 uppercase">تاريخ الاستحقاق</label>
            <input 
              type="date" 
              className="w-full bg-slate-50 border-none rounded-xl text-sm focus:ring-2 focus:ring-blue-500 py-3 px-4"
              value={newAction.dueDate || ''}
              onChange={(e) => setNewAction({...newAction, dueDate: e.target.value})}
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button 
            onClick={addActionItem}
            className="bg-blue-600 text-white px-6 py-2.5 rounded-xl hover:bg-blue-700 transition-all shadow-lg shadow-blue-100 font-black text-xs"
          >
            إضافة توصية
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-3xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1200px] border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              <th className="px-4 py-4 text-center text-[10px] font-black text-slate-400 uppercase w-12">#</th>
              <th className="px-4 py-4 text-center text-[10px] font-black text-slate-400 uppercase">تاريخ القرار</th>
              <th className="px-6 py-4 text-right text-[10px] font-black text-slate-400 uppercase">التوصية / القرار</th>
              <th className="px-6 py-4 text-right text-[10px] font-black text-slate-400 uppercase">المسؤول / الجهة</th>
              <th className="px-4 py-4 text-center text-[10px] font-black text-slate-400 uppercase">الاستحقاق</th>
              <th className="px-4 py-4 text-center text-[10px] font-black text-slate-400 uppercase">الإنجاز الفعلي</th>
              <th className="px-4 py-4 text-center text-[10px] font-black text-slate-400 uppercase">التأخير</th>
              <th className="px-4 py-4 text-center text-[10px] font-black text-slate-400 uppercase">الأولوية</th>
              <th className="px-4 py-4 text-center text-[10px] font-black text-slate-400 uppercase">الحالة</th>
              <th className="px-6 py-4 text-center text-[10px] font-black text-slate-400 uppercase">الإنجاز</th>
              <th className="px-4 py-4"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {actionItems.map((action, index) => (
              <tr 
                key={action.id} 
                className="hover:bg-slate-50 transition-all cursor-pointer group"
                onClick={() => setSelectedTaskAction(mapActionToTask(action))}
              >
                <td className="px-4 py-4 text-center">
                  <span className="text-xs font-bold text-slate-400">{index + 1}</span>
                </td>
                <td className="px-4 py-4 text-center">
                  <span className="text-xs font-bold text-slate-600">{action.createdAt}</span>
                </td>
                <td className="px-6 py-4">
                  <p className="font-bold text-slate-900 text-sm line-clamp-2">{action.task}</p>
                </td>
                <td className="px-6 py-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 bg-slate-100 text-slate-600 rounded-full flex items-center justify-center text-[8px] font-black">
                        {action.assignee?.charAt(0) || '?'}
                      </div>
                      <span className="text-xs font-bold text-slate-700">{action.assignee}</span>
                    </div>
                    {action.executingEntity && (
                      <div className="text-[9px] font-black text-blue-500 bg-blue-50 px-1.5 py-0.5 rounded w-fit">
                        {action.executingEntity}
                      </div>
                    )}
                  </div>
                </td>
                <td className="px-4 py-4 text-center">
                  <span className="text-xs font-bold text-slate-600">{action.dueDate || '-'}</span>
                </td>
                <td className="px-4 py-4 text-center">
                  <span className="text-xs font-bold text-slate-600">{action.actualCompletionDate || '-'}</span>
                </td>
                <td className="px-4 py-4 text-center">
                  {(() => {
                    const delay = calculateDelay(action.dueDate, action.actualCompletionDate);
                    if (delay === null) return <span className="text-slate-300">-</span>;
                    if (delay === 0) return <span className="text-green-500 text-[10px] font-black">في الموعد</span>;
                    return (
                      <span className="text-rose-500 text-[10px] font-black bg-rose-50 px-2 py-0.5 rounded-full">
                        {delay} يوم
                      </span>
                    );
                  })()}
                </td>
                <td className="px-4 py-4 text-center">
                  {(() => {
                    const priorityObj = meetingPriorityStatuses.find(p => p.id === action.priority);
                    return (
                      <span 
                        className="text-[9px] font-black px-2 py-1 rounded-full whitespace-nowrap"
                        style={{ 
                          backgroundColor: priorityObj ? `${priorityObj.color}15` : '#f1f5f9',
                          color: priorityObj?.color || '#64748b'
                        }}
                      >
                        {priorityObj?.label || 'متوسط'}
                      </span>
                    );
                  })()}
                </td>
                <td className="px-4 py-4 text-center">
                  {(() => {
                    const statusObj = meetingActionStatuses.find(s => s.id === action.status);
                    return (
                      <span 
                        className="text-[9px] font-black px-2 py-1 rounded-full whitespace-nowrap"
                        style={{ 
                          backgroundColor: statusObj ? `${statusObj.color}15` : '#f1f5f9',
                          color: statusObj?.color || '#64748b'
                        }}
                      >
                        {statusObj?.label || 'غير معروف'}
                      </span>
                    );
                  })()}
                </td>
                <td className="px-6 py-4">
                  <div className="w-24 mx-auto space-y-1">
                    <div className="flex justify-between text-[9px] font-black text-slate-400 uppercase">
                      <span>{action.progress || 0}%</span>
                    </div>
                    <div className="w-full h-1 bg-slate-100 rounded-full overflow-hidden">
                      <div 
                        className={`h-full transition-all duration-500 ${
                          action.status === 'completed' ? 'bg-green-500' : 'bg-blue-500'
                        }`}
                        style={{ width: `${action.progress || 0}%` }}
                      ></div>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-4 text-left">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      removeActionItem(action.id);
                    }}
                    className="text-slate-300 hover:text-rose-500 p-2 rounded-lg hover:bg-rose-50 transition-all opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            {actionItems.length === 0 && (
              <tr>
                <td colSpan={11} className="px-6 py-12 text-center text-slate-400 text-sm">لا توجد توصيات أو قرارات مسجلة.</td>
              </tr>
            )}
          </tbody>
        </table>
        </div>
      </div>
    </div>
  );
};
