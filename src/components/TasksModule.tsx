import React, { useState, useEffect, useRef } from 'react';
import { Task } from '../types';
import { Calendar, CheckCircle, Clock, Filter, MoreHorizontal, Plus, User, LayoutGrid, List, BarChart3, AlertTriangle, CheckCircle2, ListChecks, Paperclip, MessageSquare, X, Download, FileText, BarChart2, Printer } from 'lucide-react';
import { priorityColors, priorityLabels, statusColors, statusLabels, statusColorsHex, getDateStatus } from '../utils/taskUtils';
import { useSettings } from '../context/SettingsContext';
import { TaskBoard } from './tasks/TaskBoard';
import { TaskSlideOver } from './tasks/TaskSlideOver';
import { CreateTaskModal } from './tasks/CreateTaskModal';
import { TasksAnalytics } from './tasks/TasksAnalytics';
import { TaskReportModal } from './tasks/TaskReportModal';
import { initialOrgChart } from '../data';
import { useAuth } from '../context/AuthContext';
import { useTasks } from '../context/TaskContext';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import * as htmlToImage from 'html-to-image';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell, PieChart, Pie, LineChart, Line, Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis } from 'recharts';

export const TasksModule: React.FC = () => {
  const { currentUser, hasPermission, getDataScope } = useAuth();
  const { 
    facilityName, 
    facilityNameEn, 
    affiliatedEntity, 
    affiliatedEntityEn, 
    departmentName, 
    departmentNameEn, 
    countryName, 
    countryNameEn, 
    logo,
    taskSignatures,
    taskStatuses,
    taskTypes,
    taskPriorities
  } = useSettings();
  const { tasks, setTasks } = useTasks();
  const [filter, setFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'list' | 'board' | 'analytics'>('list');
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [selectedPrintTask, setSelectedPrintTask] = useState<Task | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);


  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [startDateFilter, setStartDateFilter] = useState('');
  const [endDateFilter, setEndDateFilter] = useState('');

  const filteredTasks = tasks.filter(task => {
    // text search
    if (searchQuery && !task.title.includes(searchQuery) && !task.assignee.includes(searchQuery)) {
      return false;
    }
    // dropdown filters
    if (departmentFilter && task.department !== departmentFilter) {
      return false;
    }
    if (statusFilter && task.status !== statusFilter) {
      return false;
    }
    // date range filter
    if (startDateFilter && task.dueDate < startDateFilter) {
      return false;
    }
    if (endDateFilter && task.dueDate > endDateFilter) {
      return false;
    }
    // Data Scope Enforcer (RBAC)
    const scope = getDataScope('tasks');
    if (scope === 'own' && task.assignee !== currentUser?.name) {
      return false;
    }
    if (scope === 'department' && task.department !== currentUser?.department && task.assignee !== currentUser?.name) {
      return false;
    }

    // tab filter
    if (filter === 'my') {
      return task.assignee === currentUser?.name;
    }
    if (filter === 'dept') {
      return task.department === currentUser?.department;
    }
    if (filter === 'delayed') {
      return getDateStatus(task.dueDate, task.status) === 'overdue';
    }
    return true;
  });

  const stats = {
    total: tasks.length,
    todo: tasks.filter(t => t.status === 'pending' || t.status === 'new').length,
    inProgress: tasks.filter(t => t.status === 'in_progress').length,
    delayed: tasks.filter(t => getDateStatus(t.dueDate, t.status) === 'overdue').length,
    completed: tasks.filter(t => t.status === 'completed').length,
    myTasks: tasks.filter(t => t.assignee === currentUser?.name).length
  };

  const handleCreateTask = (newTaskData: Omit<Task, 'id' | 'progress' | 'status' | 'comments' | 'history'>) => {
    const defaultStatus = taskStatuses.length > 0 ? taskStatuses[0].id : 'pending';
    const newTask: Task = {
      ...newTaskData,
      id: `TSK-${Math.floor(1000 + Math.random() * 9000)}`,
      progress: 0,
      status: defaultStatus,
      comments: [],
      history: [
        { id: `h${Date.now()}`, user: currentUser?.name, action: 'تم إنشاء المهمة', date: new Date().toISOString().split('T')[0] }
      ]
    };
    setTasks([newTask, ...tasks]);
    setIsCreateModalOpen(false);
  };

  const [isPrintPreview, setIsPrintPreview] = useState(false);
  const [printOrientation, setPrintOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [isAutoOrientation, setIsAutoOrientation] = useState(true);
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isPrintPreview) {
      document.body.classList.add('is-printing');
      document.body.classList.add(`print-${printOrientation}`);

      // Auto-detect orientation based on content dimensions only if user hasn't selected manually
      if (reportRef.current && isAutoOrientation) {
        // Use a small timeout to allow layout to settle
        const timer = setTimeout(() => {
          const width = reportRef.current?.scrollWidth || 0;
          const height = reportRef.current?.scrollHeight || 0;
          
          const newOrientation = width > height * 1.05 ? 'landscape' : 'portrait';
          if (newOrientation !== printOrientation) {
            setPrintOrientation(newOrientation);
          }
        }, 150);
        return () => clearTimeout(timer);
      }
    } else {
      document.body.classList.remove('is-printing');
      document.body.classList.remove('print-portrait');
      document.body.classList.remove('print-landscape');
      setIsAutoOrientation(true); // Reset for next time
    }
    return () => {
      document.body.classList.remove('is-printing');
      document.body.classList.remove('print-portrait');
      document.body.classList.remove('print-landscape');
    };
  }, [isPrintPreview, printOrientation, isAutoOrientation]);

  const exportToExcel = () => {
    const data = filteredTasks.map(t => ({
      'الرقم': t.id,
      'العنوان': t.title,
      'النوع': t.type,
      'الأولوية': t.priority,
      'الإدارة': t.department,
      'المسؤول': t.assignee,
      'تاريخ البدء': t.startDate,
      'تاريخ الانتهاء': t.dueDate,
      'نسبة الإنجاز': `${t.progress}%`,
      'الحالة': t.status
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "المهام");
    XLSX.writeFile(wb, `tasks_report_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const exportToPDF = () => {
    // Determine default orientation based on view
    if (viewMode === 'board' || viewMode === 'analytics') {
      setPrintOrientation('landscape');
    } else {
      setPrintOrientation('portrait');
    }
    setIsPrintPreview(true);
  };

  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);

  const handleDownloadPDF = async () => {
    if (!reportRef.current || isGeneratingPDF) return;
    
    setIsGeneratingPDF(true);
    try {
      const container = reportRef.current;
      const pages = container.querySelectorAll('.print-page-container');
      
      if (pages.length === 0) {
        throw new Error('No pages found to export');
      }

      const pdf = new jsPDF({
        orientation: printOrientation,
        unit: 'mm',
        format: 'a4'
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();

      for (let i = 0; i < pages.length; i++) {
        const pageElement = pages[i] as HTMLElement;
        
        const dataUrl = await htmlToImage.toPng(pageElement, {
          quality: 1.0,
          pixelRatio: 2,
          backgroundColor: '#ffffff',
          cacheBust: true,
        });

        if (i > 0) {
          pdf.addPage();
        }
        
        pdf.addImage(dataUrl, 'PNG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
      }

      pdf.save(`tasks_report_${new Date().toISOString().split('T')[0]}.pdf`);
    } catch (error) {
      console.error('Error generating PDF with html-to-image:', error);
      
      // Secondary fallback: Try without fonts if it's a CSS access error
      try {
        const container = reportRef.current;
        const pages = container.querySelectorAll('.print-page-container');
        
      const pdf = new jsPDF({
          orientation: printOrientation,
          unit: 'mm',
          format: 'a4'
        });

        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();

        for (let i = 0; i < pages.length; i++) {
          const pageElement = pages[i] as HTMLElement;
          
          const dataUrl = await htmlToImage.toPng(pageElement, {
            quality: 0.95,
            pixelRatio: 1.5,
            backgroundColor: '#ffffff',
            skipFonts: true, 
          });

          if (i > 0) {
            pdf.addPage();
          }

          pdf.addImage(dataUrl, 'PNG', 0, 0, pdfWidth, pdfHeight);
        }

        pdf.save(`tasks_report_${new Date().toISOString().split('T')[0]}.pdf`);
      } catch (fallbackError) {
        console.error('All PDF generation methods failed:', fallbackError);
        alert('عذراً، حدث خطأ أثناء إنشاء ملف PDF. يرجى محاولة استخدام خيار الطباعة بدلاً من ذلك.');
      }
    } finally {
      setIsGeneratingPDF(false);
    }
  };

  const handleSaveEdit = (taskData: Omit<Task, 'id' | 'progress' | 'status' | 'comments' | 'history'>) => {
    if (!editingTask) return;
    const updatedTask: Task = {
      ...editingTask,
      ...taskData,
      history: [
        { id: `h${Date.now()}`, user: 'المستخدم الحالي', action: 'تم تعديل تفاصيل المهمة', date: new Date().toISOString().split('T')[0] },
        ...(editingTask.history || [])
      ]
    };
    handleUpdateTask(updatedTask);
    setEditingTask(null);
  };

  
  const handleDeleteTask = (taskId: string) => {
    setTasks(prev => prev.map(t => {
      if (t.id === taskId) {
        return {
          ...t,
          status: 'closed_non_final',
          history: [
            {
              id: `h${Date.now()}`,
              user: currentUser?.name || 'المستخدم الحالي',
              action: 'تم توقيف المهمة وتجميدها وإغلاقها وتصنيفها في حالة (مغلق غير نهائي)',
              date: new Date().toISOString().split('T')[0]
            },
            ...(t.history || [])
          ]
        };
      }
      return t;
    }));
    setSelectedTask(null);
  };

  const handleUpdateTask = (updatedTask: Task) => {
    setTasks(tasks.map(t => t.id === updatedTask.id ? updatedTask : t));
    setSelectedTask(updatedTask);
  };

  const renderTable = (tasksToRender: Task[] = filteredTasks, groupByStatus: boolean = false) => {
    const renderRow = (task: Task) => {
      const dateStatus = getDateStatus(task.dueDate, task.status);
      const rowClass = dateStatus === 'overdue' 
        ? 'bg-red-50 hover:bg-red-100/80 border-b border-red-100' 
        : dateStatus === 'due_soon' 
        ? 'bg-yellow-50 hover:bg-yellow-100/80 border-b border-yellow-100' 
        : 'hover:bg-slate-50 border-b border-slate-50';
        
      return (
        <tr key={task.id} onClick={() => !isPrintPreview && setSelectedTask(task)} className={`transition-colors group ${!isPrintPreview && 'cursor-pointer'} ${rowClass}`}>
          <td className={`py-3 px-2 font-medium text-slate-500 font-mono ${!isPrintPreview && 'px-5'}`}>{task.id}</td>
          <td className={`py-3 px-2 ${!isPrintPreview && 'px-5'}`}>
            <div className="font-medium text-slate-800 mb-1 break-words whitespace-normal">{task.title}</div>
            <div className={`flex items-center gap-2 ${isPrintPreview ? 'hidden' : ''}`}>
              {task.subTasks && task.subTasks.length > 0 && (
                <div className="flex items-center gap-1 text-[9px] font-medium text-slate-500">
                  <ListChecks className="w-3 h-3 text-slate-400" />
                  {task.subTasks.filter(st => st.completed).length}/{task.subTasks.length}
                </div>
              )}
              {task.attachments && task.attachments.length > 0 && (
                <div className="flex items-center gap-1 text-[9px] font-medium text-slate-500">
                  <Paperclip className="w-3 h-3 text-slate-400" />
                  {task.attachments.length}
                </div>
              )}
              {task.comments && task.comments.length > 0 && (
                <div className="flex items-center gap-1 text-[9px] font-medium text-slate-500">
                  <MessageSquare className="w-3 h-3 text-slate-400" />
                  {task.comments.length}
                </div>
              )}
            </div>
          </td>
          <td className={`py-3 px-2 text-slate-600 break-words whitespace-normal ${!isPrintPreview && 'px-5'}`}>{task.type}</td>
          <td className={`py-3 px-2 ${!isPrintPreview && 'px-5'}`}>
            <span 
              className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium break-words whitespace-normal ${isPrintPreview ? 'bg-transparent text-slate-800 p-0' : ''}`}
              style={!isPrintPreview ? { 
                backgroundColor: `${taskPriorities.find(p => p.id === task.priority)?.color || '#64748b'}20`,
                color: taskPriorities.find(p => p.id === task.priority)?.color || '#64748b'
              } : {}}
            >
              {taskPriorities.find(p => p.id === task.priority)?.label || priorityLabels[task.priority as keyof typeof priorityLabels] || task.priority}
            </span>
          </td>
          <td className={`py-3 px-2 ${!isPrintPreview && 'px-5'}`}>
            <div className="flex items-center">
              <div className={`w-6 h-6 rounded-full bg-slate-100 flex items-center justify-center ml-2 text-slate-400 ${isPrintPreview ? 'hidden' : 'no-print'}`}>
                <User className="w-3 h-3" />
              </div>
              <div className="flex flex-col break-words whitespace-normal">
                <span className="text-slate-700 font-medium">{task.assignee}</span>
                <span className="text-[8px] text-slate-500">{task.department}</span>
              </div>
            </div>
          </td>
          <td className={`py-3 px-2 ${!isPrintPreview && 'px-5'}`}>
            {task.startDate ? (
              <div className="flex items-center text-slate-500 font-mono">
                {task.startDate}
              </div>
            ) : (
              <span className="text-slate-300">-</span>
            )}
          </td>
          <td className={`py-3 px-2 ${!isPrintPreview && 'px-5'}`}>
            <div className="flex items-center text-slate-700 font-bold font-mono">
              {task.dueDate}
            </div>
          </td>
          <td className={`py-3 px-2 ${!isPrintPreview && 'px-5'}`}>
            {task.actualCompletionDate ? (
              <div className="flex items-center text-green-600 font-bold font-mono">
                {task.actualCompletionDate}
              </div>
            ) : (
              <span className="text-slate-300">-</span>
            )}
          </td>
          <td className={`py-3 px-2 text-center ${!isPrintPreview && 'px-5'}`}>
            {task.delayDays && task.delayDays > 0 ? (
              <div className={`inline-flex items-center justify-center rounded font-bold ${isPrintPreview ? 'text-red-700' : 'bg-red-50 text-red-600 px-2 py-0.5 text-[11px]'}`}>
                {task.delayDays}
              </div>
            ) : (
              <span className="text-slate-300">-</span>
            )}
          </td>
          <td className={`py-3 px-2 ${!isPrintPreview && 'px-5'}`}>
            <div className="flex items-center">
              <div className={`w-24 bg-slate-100 h-1.5 rounded-full ml-2 overflow-hidden ${isPrintPreview ? 'hidden' : 'no-print'}`}>
                <div 
                  className={`h-1.5 rounded-full ${task.progress === 100 ? 'bg-green-500' : task.progress > 0 ? 'bg-blue-500' : 'bg-transparent'}`}
                  style={{ width: `${task.progress}%` }}
                ></div>
              </div>
              <span className={`text-[10px] font-bold ${isPrintPreview ? 'mx-auto text-slate-800' : 'text-slate-500'}`}>{task.progress}%</span>
            </div>
          </td>
          <td className={`py-3 px-2 ${!isPrintPreview && 'px-5 no-print'}`}>
            <span 
              className={`font-bold ${isPrintPreview ? 'text-slate-800 text-[9px]' : ''}`}
              style={!isPrintPreview ? { color: taskStatuses.find(s => s.id === task.status)?.color || statusColorsHex[task.status] || '#64748b' } : {}}
            >
              {taskStatuses.find(s => s.id === task.status)?.label || statusLabels[task.status] || task.status}
            </span>
          </td>
          <td className={`py-3 px-5 text-left opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-end gap-1 ${isPrintPreview ? 'hidden' : 'no-print'}`}>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setSelectedPrintTask(task);
              }}
              className="text-slate-400 hover:text-primary-600 p-1 rounded-md hover:bg-primary-50 transition-colors"
              title="طباعة المهمة"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button className="text-slate-400 hover:text-slate-700 p-1 rounded-md hover:bg-slate-200 transition-colors">
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </td>
        </tr>
      );
    };

    const statuses = taskStatuses.length > 0 ? taskStatuses.map(s => s.id) : ['pending', 'in_progress', 'delayed', 'postponed', 'completed', 'cancelled', 'closed_non_final'];

    return (
      <div className={`${isPrintPreview ? 'w-full' : 'overflow-x-auto flex-1 custom-scrollbar'}`}>
        <table className={`w-full text-right border-collapse ${isPrintPreview ? 'text-[10px] table-fixed' : 'text-sm'}`}>
          <thead className={`text-slate-400 border-b uppercase sticky top-0 bg-white z-10 print:static print:bg-transparent ${isPrintPreview ? 'text-[8px]' : 'text-[10px]'}`}>
            <tr>
              <th className={`pb-2 pt-4 px-2 font-medium ${isPrintPreview ? 'w-[5%]' : 'w-24 px-5'}`}>الرقم</th>
              <th className={`pb-2 pt-4 px-2 font-medium ${isPrintPreview ? 'w-[15%]' : 'px-5'}`}>المهمة</th>
              <th className={`pb-2 pt-4 px-2 font-medium ${isPrintPreview ? 'w-[8%]' : 'w-32 px-5'}`}>النوع</th>
              <th className={`pb-2 pt-4 px-2 font-medium ${isPrintPreview ? 'w-[8%]' : 'w-32 px-5'}`}>الأولوية</th>
              <th className={`pb-2 pt-4 px-2 font-medium ${isPrintPreview ? 'w-[12%]' : 'w-40 px-5'}`}>المسؤول</th>
              <th className={`pb-2 pt-4 px-2 font-medium ${isPrintPreview ? 'w-[9%]' : 'w-28 px-5'}`}>تاريخ البدء</th>
              <th className={`pb-2 pt-4 px-2 font-medium ${isPrintPreview ? 'w-[9%]' : 'w-28 px-5'}`}>الانتهاء</th>
              <th className={`pb-2 pt-4 px-2 font-medium ${isPrintPreview ? 'w-[9%]' : 'w-28 px-5'}`}>الإنجاز</th>
              <th className={`pb-2 pt-4 px-2 font-medium ${isPrintPreview ? 'w-[5%]' : 'w-20 px-5'}`}>التأخير</th>
              <th className={`pb-2 pt-4 px-2 font-medium ${isPrintPreview ? 'w-[10%]' : 'w-32 px-5'}`}>نسبة الإنجاز</th>
              <th className={`pb-2 pt-4 px-2 font-medium ${isPrintPreview ? 'w-[10%]' : 'w-24 px-5 no-print'}`}>الحالة</th>
              <th className={`pb-2 pt-4 px-5 font-medium w-12 ${isPrintPreview ? 'hidden' : 'no-print'}`}></th>
            </tr>
          </thead>
          <tbody className={`divide-y divide-slate-50 ${isPrintPreview ? 'text-[9px]' : 'text-xs'}`}>
            {groupByStatus 
              ? statuses.flatMap(status => {
                  const statusTasks = tasksToRender.filter(t => t.status === status);
                  if (statusTasks.length === 0) return [];
                  return [
                    <tr key={`header-${status}`} className="bg-slate-100 print:bg-slate-100/80 print:!border-slate-300">
                      <td colSpan={12} className={`py-2 px-2 font-bold text-slate-800 text-center ${isPrintPreview ? 'text-[10px]' : 'text-sm'}`}>
                        {taskStatuses.find(s => s.id === status)?.label || statusLabels[status as keyof typeof statusLabels] || status} ({statusTasks.length})
                      </td>
                    </tr>,
                    ...statusTasks.map(renderRow)
                  ];
                })
              : tasksToRender.map(renderRow)
            }
          </tbody>
        </table>
      </div>
    );
  };

  const tasksByDepartment = filteredTasks.reduce((acc, task) => {
    const dept = task.department || 'أخرى';
    if (!acc[dept]) acc[dept] = [];
    acc[dept].push(task);
    return acc;
  }, {} as Record<string, Task[]>);

  return (
    <>
      <div className="p-6 flex flex-col h-[calc(100vh-4rem)] hide-on-print">
        {/* KPI Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6 shrink-0">
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold text-slate-500 mb-1">إجمالي المهام</div>
              <div className="text-2xl font-bold text-slate-800">{stats.total}</div>
            </div>
            <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center text-slate-600">
              <BarChart3 className="w-5 h-5" />
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold text-slate-500 mb-1">قيد التنفيذ</div>
              <div className="text-2xl font-bold text-blue-600">{stats.inProgress}</div>
            </div>
            <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold text-slate-500 mb-1">مهام متعثرة</div>
              <div className="text-2xl font-bold text-red-600">{stats.delayed || 0}</div>
            </div>
            <div className="w-10 h-10 rounded-full bg-red-50 flex items-center justify-center text-red-600">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
            <div>
              <div className="text-[10px] font-bold text-slate-500 mb-1">مكتملة (هذا الشهر)</div>
              <div className="text-2xl font-bold text-green-600">{stats.completed}</div>
            </div>
            <div className="w-10 h-10 rounded-full bg-green-50 flex items-center justify-center text-green-600">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 mb-6 shrink-0">
          <div className="flex items-center space-x-reverse space-x-2 shrink-0">
            <button className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${filter === 'all' ? 'bg-primary-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'}`} onClick={() => setFilter('all')}>
              جميع المهام
            </button>
            <button className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${filter === 'my' ? 'bg-primary-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'}`} onClick={() => setFilter('my')}>
              مهامي ({stats.myTasks})
            </button>
            <button className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors ${filter === 'dept' ? 'bg-primary-600 text-white' : 'bg-white text-slate-700 hover:bg-slate-50 border border-slate-200'}`} onClick={() => setFilter('dept')}>
              مهام الإدارة
            </button>
          </div>
          
          <div className="relative flex-grow sm:flex-grow-0 sm:w-64">
            <input 
              type="text" 
              placeholder="ابحث عن مهمة..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-3 pr-10 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-primary-100 focus:border-primary-500 outline-none transition-all"
            />
            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
            </div>
          </div>
          
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-primary-100 focus:border-primary-500 outline-none transition-all bg-white min-w-[140px]"
          >
            <option value="">كل الإدارات</option>
            {initialOrgChart.map(dept => (
              <option key={dept.id} value={dept.name}>{dept.name}</option>
            ))}
          </select>
          
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-lg text-xs focus:ring-2 focus:ring-primary-100 focus:border-primary-500 outline-none transition-all bg-white min-w-[140px]"
          >
            <option value="">كل الحالات</option>
            <option value="new">جديدة</option>
            <option value="pending">بانتظار البدء</option>
            <option value="in_progress">قيد التنفيذ</option>
            <option value="completed">مكتملة</option>
            <option value="delayed">متعثرة</option>
            <option value="postponed">مؤجلة</option>
            <option value="cancelled">ملغاة</option>
            <option value="closed_non_final">مغلق غير نهائي</option>
          </select>

          <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2 py-1">
            <div className="flex items-center gap-1.5 border-l border-slate-100 pl-2">
              <span className="text-[10px] font-bold text-slate-400 whitespace-nowrap">من:</span>
              <input 
                type="date" 
                value={startDateFilter}
                onChange={(e) => setStartDateFilter(e.target.value)}
                className="text-xs outline-none bg-transparent text-slate-600 focus:text-primary-600 transition-colors w-28"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[10px] font-bold text-slate-400 whitespace-nowrap">إلى:</span>
              <input 
                type="date" 
                value={endDateFilter}
                onChange={(e) => setEndDateFilter(e.target.value)}
                className="text-xs outline-none bg-transparent text-slate-600 focus:text-primary-600 transition-colors w-28"
              />
            </div>
            {(startDateFilter || endDateFilter) && (
              <button 
                onClick={() => { setStartDateFilter(''); setEndDateFilter(''); }}
                className="text-slate-400 hover:text-red-500 mr-1 p-1 hover:bg-slate-50 rounded"
                title="إعادة تعيين التاريخ"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-3 ml-auto">
            <div className="flex items-center bg-white border border-slate-200 rounded-lg p-1 shrink-0">
              <button 
                className={`p-1.5 rounded-md transition-colors ${viewMode === 'list' ? 'bg-slate-100 text-primary-600' : 'text-slate-400 hover:text-slate-600'}`}
                onClick={() => setViewMode('list')}
                title="عرض القائمة"
              >
                <List className="w-4 h-4" />
              </button>
              <button 
                className={`p-1.5 rounded-md transition-colors ${viewMode === 'board' ? 'bg-slate-100 text-primary-600' : 'text-slate-400 hover:text-slate-600'}`}
                onClick={() => setViewMode('board')}
                title="عرض اللوحة"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button 
                className={`p-1.5 rounded-md transition-colors ${viewMode === 'analytics' ? 'bg-slate-100 text-primary-600' : 'text-slate-400 hover:text-slate-600'}`}
                onClick={() => setViewMode('analytics')}
                title="لوحة قياس الأداء والتقارير"
              >
                <BarChart2 className="w-4 h-4" />
              </button>
            </div>
            
            <div className="flex items-center gap-1">
              <button 
                onClick={exportToExcel}
                className="p-2 text-slate-500 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors border border-slate-200 bg-white"
                title="تصدير Excel"
              >
                <Download className="w-4 h-4" />
              </button>
              <button 
                onClick={exportToPDF}
                className="px-3 py-2 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-slate-200 bg-white flex items-center gap-2 font-bold text-xs"
                title="تصدير PDF"
              >
                <FileText className="w-4 h-4" />
                <span className="hidden sm:inline">PDF</span>
              </button>
              <button 
                onClick={exportToPDF}
                className="px-3 py-2 text-primary-600 hover:bg-primary-50 rounded-lg transition-colors border border-primary-200 bg-white flex items-center gap-2 font-bold text-xs shadow-sm"
                title="طباعة التقرير الدوري"
              >
                <Printer className="w-4 h-4" />
                <span>معاينة التقرير</span>
              </button>
            </div>
            
            {hasPermission('tasks', 'create') && (
              <button 
                onClick={() => setIsCreateModalOpen(true)}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg text-xs font-bold hover:bg-primary-700 flex items-center justify-center transition-colors shadow-sm whitespace-nowrap"
              >
                <Plus className="w-4 h-4 ml-2" />
                مهمة جديدة
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 min-h-0">
          {viewMode === 'analytics' ? (
            <TasksAnalytics tasks={filteredTasks} />
          ) : viewMode === 'list' ? (
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden h-full flex flex-col">
              {renderTable()}
              <div className="p-4 bg-slate-50/50 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100 shrink-0">
                <div>عرض 1 إلى 4 من 124 مهمة</div>
                <div className="flex space-x-reverse space-x-1">
                  <button className="px-3 py-1 border border-slate-200 rounded hover:bg-white disabled:opacity-50" disabled>السابق</button>
                  <button className="px-3 py-1 bg-white border border-slate-200 rounded font-bold text-primary-600 shadow-sm">1</button>
                  <button className="px-3 py-1 border border-slate-200 rounded hover:bg-white">2</button>
                  <button className="px-3 py-1 border border-slate-200 rounded hover:bg-white">3</button>
                  <button className="px-3 py-1 border border-slate-200 rounded hover:bg-white">التالي</button>
                </div>
              </div>
            </div>
          ) : (
            <TaskBoard tasks={filteredTasks} onTaskClick={(task) => setSelectedTask(task)} />
          )}
        </div>
      </div>

      {/* Print Preview Modal */}
      {isPrintPreview && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 overflow-auto py-8 px-4 print:static print:inset-auto print:bg-transparent print:p-0 print:overflow-visible">
          <style>
            {`
              @media print {
                @page {
                  size: A4 ${printOrientation} !important;
                  margin: 10mm;
                }
              }
            `}
          </style>
          {/* Modal Actions Header - hidden on print */}
          <div className="flex items-center justify-between p-4 mb-4 bg-white rounded-xl shadow-lg border border-slate-200 sticky top-0 z-20 hide-on-print mx-auto w-full max-w-[297mm]">
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-bold text-slate-800">معاينة التقرير النهائي</h2>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
                <button 
                  onClick={() => {
                    setPrintOrientation('portrait');
                    setIsAutoOrientation(false);
                  }}
                  className={`px-3 py-1 text-[10px] font-bold rounded-md transition-all ${printOrientation === 'portrait' ? 'bg-white text-primary-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  رأسي (Portrait)
                </button>
                <button 
                  onClick={() => {
                    setPrintOrientation('landscape');
                    setIsAutoOrientation(false);
                  }}
                  className={`px-3 py-1 text-[10px] font-bold rounded-md transition-all ${printOrientation === 'landscape' ? 'bg-white text-primary-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  أفقي (Landscape)
                </button>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button 
                onClick={handleDownloadPDF}
                disabled={isGeneratingPDF}
                className={`px-4 py-2 text-white rounded-lg font-bold text-sm shadow-md transition-colors flex items-center gap-2 ${
                  isGeneratingPDF ? 'bg-green-400 cursor-not-allowed' : 'bg-green-600 hover:bg-green-700'
                }`}
              >
                {isGeneratingPDF ? (
                  <Clock className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>{isGeneratingPDF ? 'جاري التحميل...' : 'حفظ كـ PDF'}</span>
              </button>
              <button 
                onClick={() => window.print()}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg font-bold text-sm shadow-md hover:bg-primary-700 transition-colors flex items-center gap-2"
              >
                <Printer className="w-4 h-4" />
                <span>بدء الطباعة</span>
              </button>
              <button 
                onClick={() => setIsPrintPreview(false)}
                className="px-4 py-2 bg-slate-100 text-slate-600 rounded-lg font-bold text-sm border border-slate-200 hover:bg-slate-200 transition-colors"
              >
                إغلاق المعاينة
              </button>
            </div>
          </div>

          <div ref={reportRef} className="flex flex-col gap-8 print:gap-0">
            {(Object.entries(tasksByDepartment) as [string, Task[]][]).map(([deptName, deptTasks], index) => {
              const deptStats = {
                total: deptTasks.length,
                completed: deptTasks.filter(t => t.status === 'completed').length,
                inProgress: deptTasks.filter(t => t.status === 'in_progress').length,
                delayed: deptTasks.filter(t => t.status === 'delayed' || getDateStatus(t.dueDate, t.status) === 'overdue').length,
                todo: deptTasks.filter(t => t.status === 'new').length,
              };

              return (
                <div 
                  key={deptName} 
                  className="print-page-container mx-auto bg-white shadow-2xl border border-slate-200 flex flex-col relative print:shadow-none print:border-none print:m-0 overflow-hidden" 
                  style={{ 
                    width: printOrientation === 'p' ? '210mm' : '297mm',
                    height: printOrientation === 'p' ? '297mm' : '210mm',
                    pageBreakBefore: index > 0 ? 'always' : 'auto', 
                    breakBefore: index > 0 ? 'page' : 'auto',
                    boxSizing: 'border-box'
                  }}
                >
                  <div className="p-10 relative flex-1 flex flex-col">
                    {/* Background watermark */}
                    {logo && (
                      <div className="absolute inset-0 z-0 flex items-center justify-center opacity-[0.03] pointer-events-none">
                        <img src={logo} alt="Watermark" className="w-1/2 max-w-md object-contain grayscale" />
                      </div>
                    )}
                    
                    <div className="relative z-10">
                      {/* Formal Header */}
                      <div className="flex items-start justify-between border-b-[3px] border-double border-slate-800 pb-6 mb-8">
                        {/* Right Side (Arabic) */}
                        <div className="text-right flex-1 space-y-1.5">
                          <h2 className="text-sm font-black text-slate-900">{countryName}</h2>
                          <p className="text-slate-800 font-bold text-[13px]">{affiliatedEntity}</p>
                          <p className="text-slate-700 font-bold text-[13px]">{facilityName}</p>
                          <p className="text-slate-600 font-bold text-[12px]">{departmentName}</p>
                        </div>

                        {/* Center (Logo) */}
                        <div className="flex-shrink-0 px-8 flex flex-col items-center justify-center pt-2">
                          {logo ? (
                            <img src={logo} alt="Logo" className="h-24 w-auto object-contain" />
                          ) : (
                            <div className="h-20 w-20 bg-slate-100 rounded-full flex items-center justify-center">
                              <BarChart3 className="w-10 h-10 text-primary-600" />
                            </div>
                          )}
                        </div>

                        {/* Left Side (English) */}
                        <div className="text-left flex-1 space-y-1.5 font-sans">
                          <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider">{countryNameEn}</h2>
                          <p className="text-slate-800 font-bold text-[13px]">{affiliatedEntityEn}</p>
                          <p className="text-slate-700 font-bold text-[13px]">{facilityNameEn}</p>
                          <p className="text-slate-600 font-bold text-[12px]">{departmentNameEn}</p>
                        </div>
                      </div>
                      
                      {/* Official Title Section */}
                      <div className="text-center mb-6">
                        <h1 className="text-2xl font-black text-slate-900 inline-block border-b-2 border-slate-400 pb-2 px-12 mb-4">
                          تقرير مهام {deptName}{(startDateFilter || endDateFilter) ? ` للفترة من تاريخ ${startDateFilter || '---'} إلى تاريخ ${endDateFilter || '---'}` : ''}
                        </h1>
                      </div>

                      <div className="grid grid-cols-4 gap-2 mb-4 text-sm text-center">
                        <div className="bg-slate-50 p-2 rounded-xl border border-slate-200">
                          <div className="text-slate-500 text-[10px] mb-0.5 font-bold">إجمالي المهام</div>
                          <div className="font-black text-base text-slate-800">{deptTasks.length}</div>
                        </div>
                        <div className="bg-slate-50 p-2 rounded-xl border border-slate-200">
                          <div className="text-slate-500 text-[10px] mb-0.5 font-bold">قيد التنفيذ</div>
                          <div className="font-black text-base text-blue-600">{deptStats.inProgress}</div>
                        </div>
                        <div className="bg-slate-50 p-2 rounded-xl border border-slate-200">
                          <div className="text-slate-500 text-[10px] mb-0.5 font-bold">المهام المتعثرة</div>
                          <div className="font-black text-base text-red-600">{deptStats.delayed || 0}</div>
                        </div>
                        <div className="bg-slate-50 p-2 rounded-xl border border-slate-200">
                          <div className="text-slate-500 text-[10px] mb-0.5 font-bold">نسبة الإنجاز</div>
                          <div className="font-black text-base text-green-600">
                            {deptTasks.length > 0 
                              ? Math.round(deptTasks.reduce((acc, t) => acc + t.progress, 0) / deptTasks.length) 
                              : 0}%
                          </div>
                        </div>
                      </div>

                      <div className="border border-slate-200 rounded-lg overflow-hidden print-table-wrapper mb-4">
                        {renderTable(deptTasks, true)}
                      </div>

                      {/* Official Footer */}
                      <div className="mt-10 pt-6 border-t-[3px] border-double border-slate-800">
                        <div className="flex flex-col gap-8">
                          {/* Signatures Grid */}
                          <div className="flex flex-wrap justify-between items-start gap-8 px-12 w-full" dir="ltr">
                            {taskSignatures.map(sig => (
                              <div key={sig.id} className="text-center w-36 shrink-0" dir="rtl">
                                <div className="font-black text-slate-900 text-[10px] mb-1 underline decoration-slate-300 underline-offset-4">{sig.role}</div>
                                <div className="text-slate-700 text-xs font-bold mb-8 min-h-[1.5rem] flex items-center justify-center">{sig.name}</div>
                                <div className="w-full border-b border-slate-400 mx-auto"></div>
                                <div className="text-[8px] text-slate-400 mt-1 uppercase tracking-tighter italic">Signature / التوقيع</div>
                              </div>
                            ))}
                          </div>

                          <div className="mt-12 flex justify-between items-end border-t border-slate-300 pt-3">
                            <div className="text-[10px] text-slate-500 font-medium">
                              <span>طبع بواسطة: </span>
                              <span className="text-slate-700 font-bold">{currentUser?.name}</span>
                            </div>
                            <div className="text-[10px] text-slate-400 font-mono" dir="ltr">
                              {new Date().toLocaleString('ar-SA')}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Summary Page at the end of report */}
            <div 
              className="print-page-container mx-auto bg-white shadow-2xl border border-slate-200 flex flex-col relative print:shadow-none print:border-none print:m-0 overflow-hidden" 
              style={{ 
                width: printOrientation === 'p' ? '210mm' : '297mm',
                height: printOrientation === 'p' ? '297mm' : '210mm',
                pageBreakBefore: 'always', 
                breakBefore: 'page',
                boxSizing: 'border-box'
              }}
            >
              <div className="p-10 relative flex-1 flex flex-col">
                {logo && (
                  <div className="absolute inset-0 z-0 flex items-center justify-center opacity-[0.03] pointer-events-none">
                    <img src={logo} alt="Watermark" className="w-1/2 max-w-md object-contain grayscale" />
                  </div>
                )}
                
                <div className="relative z-10 flex-1 flex flex-col">
                  {/* Formal Header */}
                  <div className="flex items-start justify-between border-b-[3px] border-double border-slate-800 pb-6 mb-8">
                    <div className="text-right flex-1 space-y-1.5">
                      <h2 className="text-sm font-black text-slate-900">{countryName}</h2>
                      <p className="text-slate-800 font-bold text-[13px]">{affiliatedEntity}</p>
                      <p className="text-slate-700 font-bold text-[13px]">{facilityName}</p>
                      <p className="text-slate-600 font-bold text-[12px]">{departmentName}</p>
                    </div>
                    <div className="flex-shrink-0 px-8 flex flex-col items-center justify-center pt-2">
                      {logo ? (
                        <img src={logo} alt="Logo" className="h-24 w-auto object-contain" />
                      ) : (
                        <div className="h-20 w-20 bg-slate-100 rounded-full flex items-center justify-center">
                          <BarChart3 className="w-10 h-10 text-primary-600" />
                        </div>
                      )}
                    </div>
                    <div className="text-left flex-1 space-y-1.5 font-sans">
                      <h2 className="text-sm font-black text-slate-900 uppercase tracking-wider">{countryNameEn}</h2>
                      <p className="text-slate-800 font-bold text-[13px]">{affiliatedEntityEn}</p>
                      <p className="text-slate-700 font-bold text-[13px]">{facilityNameEn}</p>
                      <p className="text-slate-600 font-bold text-[12px]">{departmentNameEn}</p>
                    </div>
                  </div>

                  <div className="text-center mb-6">
                    <h1 className="text-2xl font-black text-slate-900 inline-block border-b-2 border-slate-400 pb-1 px-12 mb-2">
                      التقرير التحليلي لإحصائيات المهام
                    </h1>
                    <p className="text-slate-500 text-xs font-bold uppercase tracking-widest">Comprehensive Task Analytics & Performance Report</p>
                  </div>

                  {/* Detailed Performance Table */}
                  <div className="mb-8">
                    <div className="flex items-center gap-2 mb-3">
                      <div className="h-4 w-1 bg-slate-800"></div>
                      <h3 className="text-xs font-black text-slate-800 uppercase">تحليل الأداء التفصيلي حسب الإدارات</h3>
                    </div>
                    <div className="overflow-hidden rounded-xl border border-slate-300">
                      <table className="w-full text-[10px] text-right border-collapse">
                        <thead>
                          <tr className="bg-slate-100 text-slate-800 font-bold border-b border-slate-300">
                            <th className="p-2.5 border-l border-slate-200">اسم الإدارة</th>
                            <th className="p-2.5 border-l border-slate-200 text-center">المكتملة</th>
                            <th className="p-2.5 border-l border-slate-200 text-center">المتعثرة</th>
                            <th className="p-2.5 border-l border-slate-200 text-center text-blue-700">قيد التنفيذ</th>
                            <th className="p-2.5 border-l border-slate-200 text-center text-red-600 bg-red-50/50">نسبة الإنجاز</th>
                            <th className="p-2.5 border-l border-slate-200 text-center font-black">الإجمالي</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(Object.entries(tasksByDepartment) as [string, Task[]][]).map(([deptName, deptTasks]) => {
                            const stats = {
                              completed: deptTasks.filter(t => t.status === 'completed').length,
                              delayed: deptTasks.filter(t => t.status === 'delayed' || getDateStatus(t.dueDate, t.status) === 'overdue').length,
                              inProgress: deptTasks.filter(t => t.status === 'in_progress').length,
                              total: deptTasks.length
                            };
                            const completionRate = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;
                            return (
                              <tr key={deptName} className="border-b border-slate-200 hover:bg-slate-50 transition-colors">
                                <td className="p-2.5 border-l border-slate-200 font-bold text-slate-900">{deptName}</td>
                                <td className="p-2.5 border-l border-slate-200 text-center font-bold text-green-600 bg-green-50/20">{stats.completed}</td>
                                <td className="p-2.5 border-l border-slate-200 text-center font-bold text-red-600 bg-red-50/20">{stats.delayed}</td>
                                <td className="p-2.5 border-l border-slate-200 text-center font-bold text-blue-600">{stats.inProgress}</td>
                                <td className="p-2.5 border-l border-slate-200 text-center">
                                  <div className="flex flex-col items-center gap-1">
                                    <div className="w-16 bg-slate-200 h-1 rounded-full overflow-hidden">
                                      <div className={`h-full ${completionRate > 70 ? 'bg-green-500' : completionRate > 30 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${completionRate}%` }}></div>
                                    </div>
                                    <span className="font-black text-[10px] text-slate-800">{completionRate}%</span>
                                  </div>
                                </td>
                                <td className="p-2.5 border-l border-slate-200 text-center font-black bg-slate-50">{stats.total}</td>
                              </tr>
                            );
                          })}
                          <tr className="bg-slate-900 text-white font-black">
                            <td className="p-2.5 border-l border-slate-700">الإجمالي العام</td>
                            <td className="p-2.5 border-l border-slate-700 text-center">{(Object.values(tasksByDepartment) as Task[][]).reduce((acc, dt) => acc + dt.filter(t => t.status === 'completed').length, 0)}</td>
                            <td className="p-2.5 border-l border-slate-700 text-center text-red-400">{(Object.values(tasksByDepartment) as Task[][]).reduce((acc, dt) => acc + dt.filter(t => t.status === 'delayed' || getDateStatus(t.dueDate, t.status) === 'overdue').length, 0)}</td>
                            <td className="p-2.5 border-l border-slate-700 text-center">{(Object.values(tasksByDepartment) as Task[][]).reduce((acc, dt) => acc + dt.filter(t => t.status === 'in_progress').length, 0)}</td>
                            <td className="p-2.5 border-l border-slate-700 text-center bg-slate-800">
                              {(() => {
                                const totalTasks = (Object.values(tasksByDepartment) as Task[][]).reduce((acc, dt) => acc + dt.length, 0);
                                const totalCompleted = (Object.values(tasksByDepartment) as Task[][]).reduce((acc, dt) => acc + dt.filter(t => t.status === 'completed').length, 0);
                                return totalTasks > 0 ? Math.round((totalCompleted / totalTasks) * 100) : 0;
                              })()}%
                            </td>
                            <td className="p-2.5 border-l border-slate-700 text-center bg-slate-800">{(Object.values(tasksByDepartment) as Task[][]).reduce((acc, dt) => acc + dt.length, 0)}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Visual Analytics Dashboard */}
                  <div className="flex items-center gap-2 mb-3 mt-4">
                    <div className="h-4 w-1 bg-slate-800"></div>
                    <h3 className="text-xs font-black text-slate-800 uppercase">لوحة المؤشرات البيانية والرسوم التوضيحية</h3>
                  </div>

                  <div className="grid grid-cols-2 gap-4 mb-10">
                    {/* Donut Chart: Status Distribution */}
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 h-[250px] flex flex-col">
                      <h3 className="text-[10px] font-bold text-slate-800 mb-2 text-center">توزيع المهام حسب الحالة</h3>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={[
                              { name: 'مكتملة', value: (Object.values(tasksByDepartment) as Task[][]).reduce((acc, dt) => acc + dt.filter(t => t.status === 'completed').length, 0), color: '#10b981' },
                              { name: 'متعثرة', value: (Object.values(tasksByDepartment) as Task[][]).reduce((acc, dt) => acc + dt.filter(t => t.status === 'delayed' || getDateStatus(t.dueDate, t.status) === 'overdue').length, 0), color: '#ef4444' },
                              { name: 'قيد التنفيذ', value: (Object.values(tasksByDepartment) as Task[][]).reduce((acc, dt) => acc + dt.filter(t => t.status === 'in_progress').length, 0), color: '#3b82f6' },
                              { name: 'مؤجلة', value: (Object.values(tasksByDepartment) as Task[][]).reduce((acc, dt) => acc + dt.filter(t => t.status === 'postponed').length, 0), color: '#f59e0b' },
                              { name: 'ملغية', value: (Object.values(tasksByDepartment) as Task[][]).reduce((acc, dt) => acc + dt.filter(t => t.status === 'cancelled').length, 0), color: '#94a3b8' },
                            ].filter(d => d.value > 0)}
                            cx="50%"
                            cy="50%"
                            innerRadius={45}
                            outerRadius={60}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {[
                              { color: '#10b981' }, { color: '#ef4444' }, { color: '#3b82f6' }, { color: '#f59e0b' }, { color: '#94a3b8' }
                            ].map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                          <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '8px' }} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Bar Chart: Average Progress by Dept */}
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 h-[250px] flex flex-col">
                      <h3 className="text-[10px] font-bold text-slate-800 mb-2 text-center">متوسط نسبة الإنجاز حسب الإدارة</h3>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          layout="vertical"
                          data={(Object.entries(tasksByDepartment) as [string, Task[]][]).map(([deptName, deptTasks]) => ({
                            name: deptName,
                            progress: Math.round(deptTasks.reduce((acc, t) => acc + t.progress, 0) / deptTasks.length)
                          })).sort((a, b) => b.progress - a.progress)}
                          margin={{ left: 50, right: 10 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#e2e8f0" />
                          <XAxis type="number" domain={[0, 100]} hide />
                          <YAxis dataKey="name" type="category" tick={{ fontSize: 8 }} width={60} />
                          <Tooltip />
                          <Bar dataKey="progress" fill="#0284c7" radius={[0, 4, 4, 0]} barSize={15} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Bar Chart: Completion Speed */}
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 h-[250px] flex flex-col">
                      <h3 className="text-[10px] font-bold text-slate-800 mb-2 text-center">متوسط سرعة الإنجاز (أيام)</h3>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={(Object.entries(tasksByDepartment) as [string, Task[]][]).map(([deptName, deptTasks]) => {
                            const completedTasks = deptTasks.filter(t => t.status === 'completed' && t.startDate && t.actualCompletionDate);
                            if (completedTasks.length === 0) return { name: deptName, avgDays: 0 };
                            
                            const totalDays = completedTasks.reduce((acc, t) => {
                              const start = new Date(t.startDate!);
                              const end = new Date(t.actualCompletionDate!);
                              return acc + Math.ceil(Math.abs(end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
                            }, 0);
                            
                            return {
                              name: deptName,
                              avgDays: Math.round(totalDays / completedTasks.length)
                            };
                          }).filter(d => d.avgDays > 0)}
                        >
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 8 }} />
                          <YAxis tick={{ fontSize: 8 }} />
                          <Tooltip />
                          <Bar dataKey="avgDays" fill="#10b981" radius={[4, 4, 0, 0]} barSize={25} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Bar Chart: Workload by Assignee */}
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 h-[250px] flex flex-col">
                      <h3 className="text-[10px] font-bold text-slate-800 mb-2 text-center">أكثر الموظفين انشغالاً (عدد المهام)</h3>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={(Object.entries(
                            filteredTasks.reduce((acc, task) => {
                              acc[task.assignee] = (acc[task.assignee] || 0) + 1;
                              return acc;
                            }, {} as Record<string, number>)
                          ) as [string, number][])
                          .sort((a, b) => b[1] - a[1])
                          .slice(0, 5)
                          .map(([name, count]) => ({ name, count }))}
                        >
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 8 }} />
                          <YAxis tick={{ fontSize: 8 }} />
                          <Tooltip />
                          <Bar dataKey="count" fill="#8b5cf6" radius={[4, 4, 0, 0]} barSize={25} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Bar Chart: Delay Percentage by Dept */}
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 h-[250px] flex flex-col">
                      <h3 className="text-[10px] font-bold text-slate-800 mb-2 text-center">نسبة التأخير حسب الإدارة (%)</h3>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={(Object.entries(tasksByDepartment) as [string, Task[]][]).map(([deptName, deptTasks]) => {
                            const total = deptTasks.length;
                            const delayed = deptTasks.filter(t => t.status === 'delayed' || getDateStatus(t.dueDate, t.status) === 'overdue').length;
                            return {
                              name: deptName,
                              percentage: total > 0 ? Math.round((delayed / total) * 100) : 0
                            };
                          })}
                        >
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 8 }} angle={-15} textAnchor="end" height={40} />
                          <YAxis tick={{ fontSize: 8 }} unit="%" />
                          <Tooltip />
                          <Bar dataKey="percentage" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={20} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Radar Chart: Department Performance Comparison */}
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 h-[250px] flex flex-col">
                      <h3 className="text-[10px] font-bold text-slate-800 mb-2 text-center">مقارنة كفاءة الإدارات (Radar Analysis)</h3>
                      <ResponsiveContainer width="100%" height="100%">
                        <RadarChart cx="50%" cy="50%" outerRadius="60%" data={(Object.entries(tasksByDepartment) as [string, Task[]][]).map(([deptName, deptTasks]) => {
                          const total = deptTasks.length;
                          const completed = deptTasks.filter(t => t.status === 'completed').length;
                          const delayed = deptTasks.filter(t => t.status === 'delayed' || getDateStatus(t.dueDate, t.status) === 'overdue').length;
                          const highPriority = deptTasks.filter(t => t.priority === 'critical' || t.priority === 'high').length;
                          
                          return {
                            subject: deptName,
                            'الإنجاز': total > 0 ? Math.round((completed / total) * 100) : 0,
                            'الالتزام': total > 0 ? 100 - Math.round((delayed / total) * 100) : 0,
                            'الأولوية': total > 0 ? Math.round((highPriority / total) * 100) : 0,
                            fullMark: 100,
                          };
                        })}>
                          <PolarGrid />
                          <PolarAngleAxis dataKey="subject" tick={{ fontSize: 7 }} />
                          <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 7 }} />
                          <Radar name="نسبة الإنجاز" dataKey="الإنجاز" stroke="#10b981" fill="#10b981" fillOpacity={0.6} />
                          <Radar name="الالتزام" dataKey="الالتزام" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.6} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: '8px' }} />
                        </RadarChart>
                      </ResponsiveContainer>
                    </div>

                    {/* Bar Chart: Status by Dept */}
                    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 h-[280px] flex flex-col col-span-2">
                      <h3 className="text-[10px] font-bold text-slate-800 mb-2 text-center">تحليل توزيع حالات المهام حسب الإدارة</h3>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={(Object.entries(tasksByDepartment) as [string, Task[]][]).map(([deptName, deptTasks]) => ({
                            name: deptName,
                            'المكتملة': deptTasks.filter(t => t.status === 'completed').length,
                            'المتعثرة': deptTasks.filter(t => t.status === 'delayed' || getDateStatus(t.dueDate, t.status) === 'overdue').length,
                            'قيد التنفيذ': deptTasks.filter(t => t.status === 'in_progress').length,
                            'مؤجلة': deptTasks.filter(t => t.status === 'postponed').length,
                            'ملغية': deptTasks.filter(t => t.status === 'cancelled').length,
                          }))}
                        >
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                          <XAxis dataKey="name" tick={{ fontSize: 8 }} angle={-10} textAnchor="end" />
                          <YAxis tick={{ fontSize: 8 }} />
                          <Tooltip />
                          <Legend wrapperStyle={{ fontSize: '8px' }} />
                          <Bar dataKey="المكتملة" fill="#10b981" stackId="a" />
                          <Bar dataKey="المتعثرة" fill="#ef4444" stackId="a" />
                          <Bar dataKey="قيد التنفيذ" fill="#3b82f6" stackId="a" />
                          <Bar dataKey="مؤجلة" fill="#f59e0b" stackId="a" />
                          <Bar dataKey="ملغية" fill="#94a3b8" stackId="a" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Official Footer for Summary Page */}
                  <div className="mt-auto pt-6 border-t-[3px] border-double border-slate-800">
                    <div className="flex flex-col gap-8">
                      <div className="flex flex-wrap justify-between items-start gap-8 px-12 w-full" dir="ltr">
                        {taskSignatures.map(sig => (
                          <div key={sig.id} className="text-center w-36 shrink-0" dir="rtl">
                            <div className="font-black text-slate-900 text-[10px] mb-1 underline decoration-slate-300 underline-offset-4">{sig.role}</div>
                            <div className="text-slate-700 text-xs font-bold mb-8 min-h-[1.5rem] flex items-center justify-center">{sig.name}</div>
                            <div className="w-full border-b border-slate-400 mx-auto"></div>
                            <div className="text-[8px] text-slate-400 mt-1 uppercase tracking-tighter italic">Signature / التوقيع</div>
                          </div>
                        ))}
                      </div>
                      <div className="mt-8 flex justify-between items-end border-t border-slate-300 pt-3">
                        <div className="text-[10px] text-slate-500 font-medium">
                          <span>طبع بواسطة: </span>
                          <span className="text-slate-700 font-bold">{currentUser?.name}</span>
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono" dir="ltr">
                          {new Date().toLocaleString('ar-SA')}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedTask && (
        <TaskSlideOver 
          task={selectedTask} 
          onClose={() => setSelectedTask(null)} 
          onUpdate={handleUpdateTask} 
          onEdit={() => setEditingTask(selectedTask)}
          onDelete={() => handleDeleteTask(selectedTask.id)}
        />
      )}
      
      {isCreateModalOpen && (
        <CreateTaskModal onClose={() => setIsCreateModalOpen(false)} onSave={handleCreateTask} />
      )}

      {editingTask && (
        <CreateTaskModal 
          initialTask={editingTask} 
          onClose={() => setEditingTask(null)} 
          onSave={handleSaveEdit} 
        />
      )}

      {selectedPrintTask && (
        <TaskReportModal
          task={selectedPrintTask}
          onClose={() => setSelectedPrintTask(null)}
        />
      )}
    </>
  );
};
