import React, { useEffect, useState } from 'react';
import { Task, Attachment } from '../../types';
import { useEmployees, useOrgEntities } from '../../api/reference';
import { downloadFile, formatBytes, linkFile, listAttachments, uploadFile, type ApiAttachment } from '../../api/storage';
import { useAuth } from '../../context/AuthContext';
import { Calendar, User, Clock, CheckCircle2, MessageSquare, History, Paperclip, X, AlertTriangle, ListChecks, FileText, Download, Lock } from 'lucide-react';
import { Trash2, Plus } from 'lucide-react';
import { priorityColors, priorityLabels, statusColors, statusLabels, statusColorsHex } from '../../utils/taskUtils';
import { useTaskLookups } from '../../api/taskLookups';

interface TaskSlideOverProps {
  task: Task;
  onClose: () => void;
  onUpdate?: (task: Task) => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

export const TaskSlideOver: React.FC<TaskSlideOverProps> = ({ task, onClose, onUpdate, onEdit, onDelete }) => {
  const { taskStatuses, taskPriorities } = useTaskLookups();
  const { currentUser, currentRole, hasPermission } = useAuth();
  const { departments } = useOrgEntities();
  const { employees } = useEmployees();
  const [activeTab, setActiveTab] = useState<'details' | 'comments' | 'history'>('details');

  // Find dynamic status info
  const currentStatusInfo = taskStatuses.find(s => s.id === task.status);
  const statusLabel = currentStatusInfo?.label || statusLabels[task.status as keyof typeof statusLabels] || task.status;
  const statusColor = currentStatusInfo?.color || statusColorsHex[task.status as keyof typeof statusColorsHex] || '#64748b';

  // Find dynamic priority info
  const currentPriorityInfo = taskPriorities.find(p => p.id === task.priority);
  const priorityLabel = currentPriorityInfo?.label || priorityLabels[task.priority as keyof typeof priorityLabels] || task.priority;
  const priorityColor = currentPriorityInfo?.color || '#64748b';
  // Sub-tasks are read straight from the task prop: the provider reloads the
  // server truth after each save, so this list always holds real server ids.
  const subTasks = task.subTasks ?? [];
  const [newComment, setNewComment] = useState('');
  const [newCommentAttachments, setNewCommentAttachments] = useState<Attachment[]>([]);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [newSubTaskTitle, setNewSubTaskTitle] = useState('');
  const [newSubTaskAssignee, setNewSubTaskAssignee] = useState('');
  const [newSubTaskDepartment, setNewSubTaskDepartment] = useState('');
  // Attachments are rows of `EntityAttachment` linked to this task's server id;
  // the bytes stay in the file store, never in the task payload.
  const [attachments, setAttachments] = useState<ApiAttachment[]>([]);
  const [attachBusy, setAttachBusy] = useState(false);
  const [attachError, setAttachError] = useState<string | null>(null);
  // Comment attachments are still session-only, so they keep the legacy preview.
  const [viewingFile, setViewingFile] = useState<{ name: string; type?: string } | null>(null);

  useEffect(() => {
    let active = true;
    listAttachments('task', task.id)
      .then((items) => {
        if (active) setAttachments(items);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [task.id]);

  const handleUploadAttachments = async (files: FileList) => {
    setAttachBusy(true);
    setAttachError(null);
    try {
      for (const file of Array.from(files)) {
        const uploaded = await uploadFile(file);
        await linkFile(uploaded.id, 'task', task.id);
      }
      setAttachments(await listAttachments('task', task.id));
    } catch (error) {
      setAttachError(error instanceof Error ? error.message : 'تعذر رفع المرفق');
    } finally {
      setAttachBusy(false);
    }
  };

  // Permission Logic
  const departmentInfo = departments.find(d => d.name === task.department);
  const isAdmin = currentRole?.isSystemAdmin;
  const isAssignee = task.assignee === currentUser?.name;
  const isManager = Boolean(departmentInfo?.managerName) && departmentInfo?.managerName === currentUser?.name;
  
  // Apply Matrix permissions and Data Scope
  const hasEditPerm = hasPermission('tasks', 'edit');
  const hasDeletePerm = hasPermission('tasks', 'delete');
  const canEdit = hasEditPerm && (
    isAdmin || 
    isManager || 
    isAssignee || 
    (currentUser?.department === task.department) // If they have edit perm in their department scope
  );
  const canManageTask = canEdit;
  const canDelete = hasDeletePerm && (isAdmin || isManager || isAssignee);
  // User said "تحرير المهمة" (edit task). I'll restrict Edit and Delete and Status change to authorized users.

  const toggleSubTask = (id: string) => {
    if (!canEdit || !onUpdate) return; // Prevent unauthorized subtask toggling
    const updatedSubTasks = subTasks.map(st => st.id === id ? { ...st, completed: !st.completed } : st);
    const completedCount = updatedSubTasks.filter(st => st.completed).length;
    const progress = Math.round((completedCount / updatedSubTasks.length) * 100);

    onUpdate({
      ...task,
      subTasks: updatedSubTasks,
      progress: progress > 0 ? progress : task.progress
    });
  };

  
  const handleAddSubTask = () => {
    if (!newSubTaskTitle.trim() || !canEdit) return;
    const newSubTask = {
      id: `ST-${Date.now()}`,
      title: newSubTaskTitle.trim(),
      completed: false,
      assignee: newSubTaskAssignee.trim(),
      department: newSubTaskDepartment
    };
    const updatedSubTasks = [...subTasks, newSubTask];
    setNewSubTaskTitle('');
    setNewSubTaskAssignee('');
    setNewSubTaskDepartment('');

    if (onUpdate) {
      const completedCount = updatedSubTasks.filter(st => st.completed).length;
      const progress = Math.round((completedCount / updatedSubTasks.length) * 100);
      onUpdate({
        ...task,
        subTasks: updatedSubTasks,
        progress,
        history: [
          {
            id: `h${Date.now()}`,
            user: currentUser?.name,
            action: `تمت إضافة مهمة فرعية: ${newSubTaskTitle.trim()}`,
            date: new Date().toISOString().split('T')[0]
          },
          ...(task.history || [])
        ]
      });
    }
  };

  const handleAddComment = () => {
    // Attachments are not uploaded yet, so a comment without text has nothing
    // that could be saved on the server.
    if (!newComment.trim() || !onUpdate) return;
    
    const updatedTask = {
      ...task,
      comments: [
        {
          id: `c${Date.now()}`,
          user: currentUser?.name,
          text: newComment,
          date: new Date().toISOString().split('T')[0],
          attachments: newCommentAttachments.length > 0 ? newCommentAttachments : undefined
        },
        ...(task.comments || [])
      ]
    };
    onUpdate(updatedTask);
    setNewComment('');
    setNewCommentAttachments([]);
  };

  const handleEscalate = () => {
    if (!onUpdate || !canManageTask) return;
    const updatedTask: Task = {
      ...task,
      priority: 'critical',
      history: [
        {
          id: `h${Date.now()}`,
          user: currentUser?.name,
          action: 'تم تصعيد المهمة للأهمية',
          date: new Date().toISOString().split('T')[0]
        },
        ...(task.history || [])
      ]
    };
    onUpdate(updatedTask);
  };

  const handleApprove = () => {
    if (!onUpdate || !canManageTask) return;
    const updatedTask: Task = {
      ...task,
      progress: 100,
      status: 'completed',
      history: [
        {
          id: `h${Date.now()}`,
          user: currentUser?.name,
          action: 'تم اعتماد الإنجاز وإغلاق المهمة',
          date: new Date().toISOString().split('T')[0]
        },
        ...(task.history || [])
      ]
    };
    onUpdate(updatedTask);
  };

  return (
    <>
      <div className="fixed inset-0 bg-slate-900/20 backdrop-blur-sm z-40" onClick={onClose}></div>
      <div className="fixed top-0 bottom-0 left-0 w-[450px] bg-white shadow-2xl z-50 flex flex-col transform transition-transform duration-300">
        
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div>
            <div className="text-[10px] font-bold text-slate-400 font-mono mb-1">{task.reference ?? task.id}</div>
            <h2 className="text-lg font-bold text-slate-800 leading-tight">{task.title}</h2>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-md transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {task.status === 'closed_non_final' && (
          <div className="px-6 py-2.5 bg-slate-800 text-slate-100 text-xs font-bold flex items-center justify-between border-b border-slate-700">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-amber-400" />
              <span>هذه المهمة مجمدة ومغلقة بحالة (مغلق غير نهائي)</span>
            </div>
            <span className="text-[10px] bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded font-mono">مجمد وإغلاق غير نهائي</span>
          </div>
        )}

        {!canEdit && task.status !== 'closed_non_final' && (
          <div className="px-6 py-2 bg-amber-50 text-amber-700 text-[10px] font-bold flex items-center gap-2 border-b border-amber-100">
            <AlertTriangle className="w-3 h-3" />
            عرض فقط: لا تملك صلاحية تعديل هذه المهمة
          </div>
        )}

        {/* Status Bar */}
        <div className="flex px-6 py-3 border-b border-slate-100 bg-white gap-2 text-xs">
          <span 
            className={`px-2.5 py-1 rounded-md font-bold border`}
            style={{ 
              backgroundColor: `${priorityColor}20`,
              color: priorityColor,
              borderColor: `${priorityColor}40`
            }}
          >
            {priorityLabel}
          </span>
          
          <select 
            className={`px-2.5 py-1 rounded-md font-bold border outline-none cursor-pointer appearance-none ${!canEdit ? 'pointer-events-none opacity-80' : ''}`}
            style={{ 
              backgroundColor: currentStatusInfo ? `${currentStatusInfo.color}20` : undefined,
              color: currentStatusInfo ? currentStatusInfo.color : undefined,
              borderColor: currentStatusInfo ? `${currentStatusInfo.color}40` : undefined
            }}
            value={task.status}
            disabled={!canEdit}
            onChange={(e) => {
              if (onUpdate) {
                const newStatus = e.target.value;
                const newStatusInfo = taskStatuses.find(s => s.id === newStatus);
                const newLabel = newStatusInfo?.label || statusLabels[newStatus] || newStatus;
                
                const progress = newStatus === 'completed' ? 100 : (newStatus === 'pending' || newStatus === 'new' ? 0 : task.progress);
                onUpdate({
                  ...task,
                  status: newStatus,
                  progress,
                  history: [
                    {
                      id: `h${Date.now()}`,
                      user: currentUser?.name,
                      action: `تم تغيير حالة المهمة إلى ${newLabel}`,
                      date: new Date().toISOString().split('T')[0]
                    },
                    ...(task.history || [])
                  ]
                });
              }
            }}
          >
            {taskStatuses.length > 0 ? (
              taskStatuses.map(s => (
                <option key={s.id} value={s.id}>{s.label}</option>
              ))
            ) : (
              Object.entries(statusLabels).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))
            )}
          </select>

          <span className="px-2.5 py-1 rounded-md font-bold bg-slate-100 text-slate-600 border border-slate-200">
            {task.type}
          </span>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-100 px-6 shrink-0">
          <button 
            className={`pb-3 pt-4 px-4 text-xs font-bold border-b-2 transition-colors ${activeTab === 'details' ? 'border-primary-600 text-primary-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
            onClick={() => setActiveTab('details')}
          >
            التفاصيل
          </button>
          <button 
            className={`pb-3 pt-4 px-4 text-xs font-bold border-b-2 transition-colors ${activeTab === 'comments' ? 'border-primary-600 text-primary-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
            onClick={() => setActiveTab('comments')}
          >
            التعليقات
          </button>
          <button 
            className={`pb-3 pt-4 px-4 text-xs font-bold border-b-2 transition-colors ${activeTab === 'history' ? 'border-primary-600 text-primary-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
            onClick={() => setActiveTab('history')}
          >
            سجل المهام
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          {activeTab === 'details' && (
            <div className="space-y-6">
              
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                  <div className="flex items-center text-xs font-bold text-slate-500 mb-2">
                    <Calendar className="w-4 h-4 ml-1.5" />
                    الجدول الزمني
                  </div>
                  <div className="text-sm font-bold text-slate-800">{task.dueDate}</div>
                </div>
                
                <div className="bg-slate-50 p-3 rounded-lg border border-slate-100">
                  <div className="flex items-center text-xs font-bold text-slate-500 mb-2">
                    <User className="w-4 h-4 ml-1.5" />
                    المسؤول
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-800">{task.assignee}</div>
                    <div className="text-[10px] text-slate-500">{task.department}</div>
                  </div>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold text-slate-800 mb-3 flex items-center">
                  <CheckCircle2 className="w-4 h-4 ml-1.5 text-primary-600" />
                  نسبة الإنجاز ({task.progress}%)
                </h3>
                <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                  <div 
                    className={`h-2 rounded-full ${task.progress === 100 ? 'bg-green-500' : task.progress > 0 ? 'bg-blue-500' : 'bg-transparent'}`}
                    style={{ width: `${task.progress}%` }}
                  ></div>
                </div>
              </div>

              {task.description && (
                <div>
                  <h3 className="text-xs font-bold text-slate-800 mb-3 flex items-center">
                    <MessageSquare className="w-4 h-4 ml-1.5 text-primary-600" />
                    الوصف والتفاصيل
                  </h3>
                  <div className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-4 rounded-lg border border-slate-100">
                    {task.description}
                  </div>
                </div>
              )}

              {true && (
                <div>
                  <h3 className="text-xs font-bold text-slate-800 mb-3 flex items-center justify-between">
                    <div className="flex items-center">
                      <ListChecks className="w-4 h-4 ml-1.5 text-primary-600" />
                      المهام الفرعية
                    </div>
                    <span className="text-[10px] font-bold text-slate-500">
                      {subTasks.filter(st => st.completed).length} من {subTasks.length}
                    </span>
                  </h3>
                  <div className="space-y-2">
                    {subTasks.map(subTask => (
                      <label key={subTask.id} className="flex items-start gap-3 p-3 bg-white border border-slate-100 rounded-lg cursor-pointer hover:bg-slate-50 transition-colors">
                        <input 
                          type="checkbox" 
                          checked={subTask.completed}
                          onChange={() => toggleSubTask(subTask.id)}
                          className="mt-0.5 w-4 h-4 text-primary-600 rounded border-slate-300 focus:ring-primary-500"
                        />
                        <div className="flex-1">
                          <span className={`text-xs ${subTask.completed ? 'text-slate-400 line-through' : 'text-slate-700 font-medium'}`}>
                            {subTask.title}
                          </span>
                          {(subTask.assignee || subTask.department) && (
                            <div className="flex items-center gap-3 mt-2 text-[10px]">
                              {subTask.department && (
                                <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded flex items-center gap-1.5 border border-slate-200">
                                  <FileText className="w-3 h-3" />
                                  {subTask.department}
                                </span>
                              )}
                              {subTask.assignee && (
                                <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded flex items-center gap-1.5 border border-slate-200">
                                  <User className="w-3 h-3" />
                                  {subTask.assignee}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </label>
                    ))}
                  </div>
                  
                  {canEdit && (
                    <div className="flex flex-col gap-2 mt-3 p-3 bg-slate-50/50 rounded-lg border border-slate-200 border-dashed">
                      <input
                        type="text"
                        value={newSubTaskTitle}
                        onChange={(e) => setNewSubTaskTitle(e.target.value)}
                        placeholder="عنوان المهمة الفرعية..."
                        className="w-full text-xs border border-slate-200 rounded-md px-3 py-2 outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 bg-white"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && newSubTaskTitle.trim()) {
                            e.preventDefault();
                            handleAddSubTask();
                          }
                        }}
                      />
                      <div className="flex gap-2">
                        <select
                          value={newSubTaskDepartment}
                          onChange={(e) => setNewSubTaskDepartment(e.target.value)}
                          className="flex-1 text-xs border border-slate-200 rounded-md px-2 py-2 outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 bg-white"
                        >
                          <option value="">تحديد الإدارة (اختياري)</option>
                          {departments.map(dept => (
                            <option key={dept.id} value={dept.name}>{dept.name}</option>
                          ))}
                        </select>
                        <select
                          value={newSubTaskAssignee}
                          onChange={(e) => setNewSubTaskAssignee(e.target.value)}
                          className="flex-1 text-xs border border-slate-200 rounded-md px-2 py-2 outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 bg-white"
                        >
                          <option value="">المسؤول (اختياري)</option>
                          {employees
                            .filter(employee => !newSubTaskDepartment || employee.department === newSubTaskDepartment)
                            .map(employee => (
                              <option key={employee.id} value={employee.name}>{employee.name}</option>
                            ))}
                        </select>
                      </div>
                      <button
                        onClick={handleAddSubTask}
                        disabled={!newSubTaskTitle.trim()}
                        className="w-full mt-1 bg-primary-600 text-white hover:bg-primary-700 px-3 py-2 rounded-md transition-colors disabled:opacity-50 text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Plus className="w-4 h-4" />
                        إضافة المهمة الفرعية
                      </button>
                    </div>
                  )}
                  
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-bold text-slate-800 flex items-center">
                    <Paperclip className="w-4 h-4 ml-1.5 text-primary-600" />
                    المرفقات والوثائق
                  </h3>
                  <div className="relative overflow-hidden inline-block">
                    <button
                      disabled={attachBusy}
                      className="text-slate-500 hover:text-primary-600 transition-colors px-2.5 py-1.5 rounded-md hover:bg-primary-50 flex items-center gap-1.5 text-xs font-medium border border-transparent hover:border-primary-100 disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{attachBusy ? 'جارٍ الرفع…' : 'إرفاق ملف'}</span>
                    </button>
                    <input
                      type="file"
                      multiple
                      className="absolute top-0 left-0 w-full h-full opacity-0 cursor-pointer"
                      onChange={(e) => {
                        if (e.target.files?.length) void handleUploadAttachments(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>
                {attachError && <p className="text-[10px] font-bold text-red-600 mb-2">{attachError}</p>}
                {attachments.length === 0 ? (
                  <p className="text-[10px] text-slate-400">لا توجد مرفقات بعد.</p>
                ) : (
                  <div className="grid grid-cols-1 gap-2">
                    {attachments.map((doc) => (
                      <div key={doc.id} className="flex items-center justify-between p-3 bg-white border border-slate-100 rounded-lg group hover:border-slate-300 transition-colors">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-8 h-8 rounded bg-primary-50 flex items-center justify-center text-primary-600 shrink-0">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-700 group-hover:text-primary-600 transition-colors truncate">{doc.originalName}</div>
                            <div className="text-[10px] text-slate-400">{formatBytes(doc.sizeBytes)} • {doc.mimeType}</div>
                          </div>
                        </div>
                        <button onClick={() => void downloadFile(doc)} className="text-slate-400 hover:text-primary-600 p-1.5 rounded-md hover:bg-primary-50 transition-colors shrink-0" title="تنزيل الملف">
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

                    {activeTab === 'comments' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-2">
                <textarea 
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  className="w-full border border-slate-200 rounded-lg p-3 text-xs focus:ring-2 focus:ring-primary-100 focus:border-primary-500 outline-none transition-all resize-none h-24"
                  placeholder="أضف تعليقاً أو تحديثاً للحالة..."
                ></textarea>
                
                {newCommentAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {newCommentAttachments.map(att => (
                      <div key={att.id} className="flex items-center gap-2 bg-slate-100 px-2 py-1.5 rounded-md text-[10px] border border-slate-200">
                        <FileText className="w-3 h-3 text-slate-500" />
                        <span className="text-slate-700 font-medium truncate max-w-[120px]">{att.name}</span>
                        <button 
                          onClick={() => setNewCommentAttachments(prev => prev.filter(a => a.id !== att.id))}
                          className="text-slate-400 hover:text-red-500 mr-1"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    <p className="text-[10px] font-bold text-amber-600">
                      رفع المرفقات غير مدعوم بعد: لن يُحفظ إلا نص التعليق.
                    </p>
                  </div>
                )}
                
                <div className="flex justify-between items-center">
                  <div className="relative overflow-hidden inline-block">
                    <button 
                      className="text-slate-500 hover:text-primary-600 transition-colors px-2.5 py-1.5 rounded-md hover:bg-primary-50 flex items-center gap-1.5 text-xs font-medium border border-transparent hover:border-primary-100"
                    >
                      <Paperclip className="w-4 h-4" />
                      <span>إرفاق ملف</span>
                    </button>
                    <input 
                      type="file" 
                      className="absolute top-0 left-0 w-full h-full opacity-0 cursor-pointer"
                      onChange={(e) => {
                        if (e.target.files && e.target.files.length > 0) {
                          const file = e.target.files[0];
                          const ext = file.name.split('.').pop() || 'file';
                          setNewCommentAttachments(prev => [...prev, {
                            id: `att-${Date.now()}`,
                            name: file.name,
                            size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
                            type: ext
                          }]);
                        }
                      }}
                    />
                  </div>
                  <button 
                    onClick={handleAddComment}
                    disabled={!newComment.trim()}
                    className="bg-primary-600 text-white text-xs font-bold px-4 py-2 rounded hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    إرسال التعليق
                  </button>
                </div>
              </div>

              <div className="space-y-4 mt-6">
                {task.comments?.map(comment => (
                  <div key={comment.id} className="flex gap-3">
                    <div className="w-8 h-8 rounded-full bg-slate-200 flex-shrink-0 flex items-center justify-center text-slate-500 mt-1">
                      <User className="w-4 h-4" />
                    </div>
                    <div className="flex-1">
                      <div className="bg-slate-50 border border-slate-100 rounded-lg p-3">
                        <div className="flex justify-between items-start mb-2">
                          <span className="text-xs font-bold text-slate-800">{comment.user}</span>
                          <span className="text-[9px] text-slate-400">{comment.date}</span>
                        </div>
                        {comment.text && <p className="text-xs text-slate-600 mb-2 leading-relaxed whitespace-pre-wrap">{comment.text}</p>}
                        
                        {comment.attachments && comment.attachments.length > 0 && (
                          <div className="flex flex-col gap-2 mt-2 pt-2 border-t border-slate-200/60">
                            {comment.attachments.map(doc => (
                              <div key={doc.id} onClick={() => setViewingFile({name: doc.name, type: doc.type})} className="flex items-center justify-between p-2 bg-white border border-slate-100 rounded-md group hover:border-slate-300 transition-colors cursor-pointer">
                                <div className="flex items-center gap-2">
                                  <div className="w-6 h-6 rounded bg-primary-50 flex items-center justify-center text-primary-600">
                                    <FileText className="w-3 h-3" />
                                  </div>
                                  <div>
                                    <div className="text-[10px] font-bold text-slate-700 group-hover:text-primary-600 transition-colors line-clamp-1">{doc.name}</div>
                                    <div className="text-[8px] text-slate-400">{doc.size}</div>
                                  </div>
                                </div>
                                <button onClick={() => setViewingFile({name: doc.name, type: doc.type})} className="text-slate-400 hover:text-primary-600 p-1 rounded hover:bg-primary-50 transition-colors" title="فتح الملف">
                                  <Download className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          {activeTab === 'history' && (
            <div className="relative border-r-2 border-slate-100 mr-4 pr-6 space-y-6">
              {task.history?.map((event, index) => (
                <div key={event.id} className="relative">
                  <div className="absolute -right-[29px] w-3 h-3 bg-white border-2 border-primary-500 rounded-full mt-1"></div>
                  <div className="text-[10px] text-slate-400 mb-1">{event.date}</div>
                  <div className="text-xs text-slate-700">
                    <span className="font-bold text-slate-800">{event.user}</span> {event.action}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between shrink-0">
          {canManageTask && (
            <button 
              onClick={handleEscalate}
              className="text-xs font-bold text-red-600 bg-red-50 px-4 py-2 rounded hover:bg-red-100 transition-colors flex items-center"
            >
              <AlertTriangle className="w-4 h-4 ml-1.5" />
              تصعيد المهمة
            </button>
          )}
          {!canManageTask && <div></div>}
          <div className="flex gap-2">
            
            {onDelete && canDelete && (
              <button 
                onClick={() => setShowDeleteConfirm(true)}
                className="text-xs font-bold text-red-600 bg-white border border-red-200 px-3 py-2 rounded hover:bg-red-50 transition-colors flex items-center justify-center"
                title="حذف المهمة"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            {canEdit && (
              <button 
                onClick={onEdit}
                className="text-xs font-bold text-slate-600 bg-white border border-slate-200 px-4 py-2 rounded hover:bg-slate-50 transition-colors"
              >
                تعديل
              </button>
            )}
            
            {canManageTask && (
              <button 
                onClick={handleApprove}
                className="text-xs font-bold text-white bg-green-600 px-4 py-2 rounded hover:bg-green-700 transition-colors flex items-center"
              >
                <CheckCircle2 className="w-4 h-4 ml-1.5" />
                اعتماد الإنجاز
              </button>
            )}
          </div>
        </div>
      </div>
    
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-800 mx-auto flex items-center justify-center mb-4">
              <Lock className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-800 mb-2">تأكيد الحذف والإغلاق</h3>
            <p className="text-sm text-slate-600 mb-6 leading-relaxed">
              هل أنت متأكد من الحذف؟ عند الحذف سيتم توقيف هذا العنصر وتجميده وإغلاقه وتصنيفه في حالة الفلتر <span className="font-bold text-slate-900 font-mono bg-slate-100 px-1.5 py-0.5 rounded">"مغلق غير نهائي"</span>.
            </p>
            <div className="flex gap-3 justify-center">
              <button 
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors flex-1"
              >
                إلغاء
              </button>
              <button 
                onClick={() => {
                  setShowDeleteConfirm(false);
                  if (onDelete) onDelete();
                }}
                className="px-4 py-2 text-xs font-bold text-white bg-slate-800 hover:bg-slate-900 rounded-md transition-colors flex-1"
              >
                تأكيد الحذف والإغلاق
              </button>
            </div>
          </div>
        </div>
      )}

    
      {viewingFile && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[80] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-4xl h-[80vh] flex flex-col overflow-hidden relative">
            <div className="flex items-center justify-between p-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded bg-primary-50 flex items-center justify-center text-primary-600">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800" dir="ltr">{viewingFile.name}</h3>
                  <p className="text-xs text-slate-500">معاينة الملف</p>
                </div>
              </div>
              <button 
                onClick={() => setViewingFile(null)}
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 hover:bg-slate-200 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 bg-slate-100 flex items-center justify-center p-8">
               <div className="bg-white p-12 rounded-lg shadow-sm border border-slate-200 flex flex-col items-center justify-center text-center max-w-sm w-full">
                  <FileText className="w-16 h-16 text-slate-300 mb-4" />
                  <p className="text-sm font-bold text-slate-700 mb-2">لا يمكن عرض محتوى الملف فعلياً في هذه النسخة التجريبية</p>
                  <p className="text-xs text-slate-500" dir="ltr">{viewingFile.name}</p>
               </div>
            </div>
          </div>
        </div>
      )}

    </>
  );
};
