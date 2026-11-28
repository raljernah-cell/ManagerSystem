import React, { useState, useRef } from 'react';
import { 
  Calendar, 
  Users, 
  Clock, 
  MapPin, 
  ArrowRight,
  Printer,
  Download,
  CheckSquare,
  MessageSquare,
  Paperclip,
  Save,
  Plus,
  Trash2,
  CheckCircle2,
  XCircle,
  MoreVertical,
  Eye,
  ExternalLink,
  Network,
  Archive,
  X,
  FileCheck,
  HardDrive,
  Sparkles,
  Check
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Meeting, MeetingAttendee, MeetingAgendaItem, MeetingActionItem, Task } from '../../types';
import { useSettings } from '../../context/SettingsContext';
import { useTasks } from '../../context/TaskContext';
import { useArchive } from '../../context/ArchiveContext';
import { exportMeetingToPDF } from '../../utils/meetingExport';
import { initialOrgChart, meetingRooms } from '../../data';
import { TaskSlideOver } from '../tasks/TaskSlideOver';
import { MeetingAgenda } from './tabs/MeetingAgenda';
import { MeetingAttendees } from './tabs/MeetingAttendees';
import { MeetingActions } from './tabs/MeetingActions';
import { FollowUpModal } from './tabs/FollowUpModal';

interface MeetingDetailProps {
  meeting: Meeting;
  onBack: () => void;
  onUpdate: (updatedMeeting: Meeting) => void;
  onCreateFollowUp?: (followUp: Partial<Meeting>) => void;
}

export const MeetingDetail: React.FC<MeetingDetailProps> = ({ meeting, onBack, onUpdate, onCreateFollowUp }) => {
  const { 
    meetingStatuses, 
    meetingRooms, 
    meetingActionStatuses, 
    meetingPriorityStatuses,
    meetingSignatures,
    facilityName,
    affiliatedEntity,
    departmentName,
    logo
  } = useSettings();
  const { setTasks: setGlobalTasks } = useTasks();
  const [activeTab, setActiveTab] = useState<'details' | 'agenda' | 'minutes' | 'actions' | 'attendees' | 'approvals' | 'archive'>('details');
  const [minutes, setMinutes] = useState(meeting.minutes || '');
  const [agenda, setAgenda] = useState<MeetingAgendaItem[]>(meeting.agenda || []);
  const [attendees, setAttendees] = useState<MeetingAttendee[]>(meeting.attendees || []);
  const [actionItems, setActionItems] = useState<MeetingActionItem[]>(meeting.actionItems || []);
  const [approvals, setApprovals] = useState<Record<string, { approved: boolean; date: string }>>(meeting.approvals || {});
  const [isSaving, setIsSaving] = useState(false);
  const [attachments, setAttachments] = useState(meeting.attachments || []);
  const [isDragging, setIsDragging] = useState(false);
  
  const [viewingAttachment, setViewingAttachment] = useState<any | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState<any | null>(null);
  const [editingAction, setEditingAction] = useState<MeetingActionItem | null>(null);
  const [selectedTaskAction, setSelectedTaskAction] = useState<Task | null>(null);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);
  const [followUpData, setFollowUpData] = useState<Partial<Meeting> | null>(null);
  
  const containerRef = useRef<HTMLDivElement>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form states for new items
  const [newAgenda, setNewAgenda] = useState({ title: '', duration: 15, presenter: '' });
  const [newAction, setNewAction] = useState({ 
    task: '', 
    assignee: '', 
    dueDate: '', 
    status: meetingActionStatuses[0]?.id || 'pending', 
    priority: meetingPriorityStatuses[0]?.id || 'medium',
    executingEntity: '',
    followUpPerson: '',
    progress: 0,
    actualCompletionDate: '',
    createdAt: new Date().toISOString().split('T')[0]
  });
  const [newAttendee, setNewAttendee] = useState({ name: '', role: '', department: '', isRequired: true });

  const room = meetingRooms.find(r => r.id === meeting.roomId);
  const status = meetingStatuses.find(s => s.id === meeting.statusId);

  const handleSave = () => {
    setIsSaving(true);
    setTimeout(() => {
      onUpdate({
        ...meeting,
        minutes,
        agenda,
        attendees,
        actionItems,
        attachments,
        approvals
      });
      setIsSaving(false);
    }, 800);
  };

  const handleCreateFollowUp = (modalData: { date: string; startTime: string; endTime: string; roomId: string }) => {
    if (!onCreateFollowUp) return;
    
    // Filter incomplete action items
    const incompleteActions = actionItems.filter(a => {
      const actionStatus = meetingActionStatuses.find(s => s.id === a.status);
      return actionStatus?.label !== 'مكتمل' && actionStatus?.label !== 'ملغى' && actionStatus?.label !== 'Completed' && actionStatus?.label !== 'Cancelled';
    });
    
    onCreateFollowUp({
      title: `متابعة: ${meeting.title}`,
      typeId: meeting.typeId,
      statusId: 'scheduled',
      roomId: modalData.roomId,
      organizer: meeting.organizer,
      attendees: attendees.map(a => ({ ...a, isPresent: false })), // Reset attendance
      agenda: agenda.map(a => ({...a, id: Math.random().toString(36).substr(2, 9)})), 
      actionItems: incompleteActions.map(a => ({...a, id: Math.random().toString(36).substr(2, 9), createdAt: modalData.date})),
      date: modalData.date,
      startTime: modalData.startTime,
      endTime: modalData.endTime,
      parentMeetingId: meeting.id,
      changeLog: [
        `تم إنشاء الاجتماع كاجتماع إلحاقي للاجتماع: ${meeting.title}`,
        `تم ترحيل ${incompleteActions.length} قرارات غير مكتملة من الاجتماع السابق.`
      ]
    });
  };

  const handleFileUpload = (files: FileList | null) => {
    if (!files) return;
    
    const newAttachments = Array.from(files).map(file => ({
      id: Math.random().toString(36).substr(2, 9),
      name: file.name,
      size: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
      type: file.type
    }));
    
    setAttachments(prev => [...prev, ...newAttachments]);
  };

  const onDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const onDragLeave = () => {
    setIsDragging(false);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFileUpload(e.dataTransfer.files);
  };

  const removeAttachment = (id: string, name: string) => {
    setConfirmingDelete({ id, name });
  };

  const updateActionItem = (updatedAction: MeetingActionItem) => {
    setActionItems(prev => prev.map(a => a.id === updatedAction.id ? updatedAction : a));
    setEditingAction(null);
  };

  const mapActionToTask = (action: MeetingActionItem): Task => {
    return {
      id: action.id,
      title: action.task,
      type: 'توصية اجتماع',
      priority: (action.priority as any) || 'medium',
      assignee: action.assignee,
      department: action.executingEntity || '',
      dueDate: action.dueDate,
      progress: action.progress || 0,
      status: action.status,
      actualCompletionDate: action.actualCompletionDate,
      description: `توصية من اجتماع: ${meeting.title}`,
      comments: [],
      history: [],
      subTasks: [],
      attachments: []
    };
  };

  const handleUpdateTaskFromSlideOver = (updatedTask: Task) => {
    setActionItems(prev => prev.map(a => {
      if (a.id === updatedTask.id) {
        return {
          ...a,
          task: updatedTask.title,
          assignee: updatedTask.assignee,
          dueDate: updatedTask.dueDate,
          status: updatedTask.status,
          executingEntity: updatedTask.department,
          progress: updatedTask.progress,
          actualCompletionDate: updatedTask.actualCompletionDate,
          priority: updatedTask.priority
        };
      }
      return a;
    }));
    setSelectedTaskAction(updatedTask);
  };

  const confirmDelete = () => {
    if (confirmingDelete) {
      setAttachments(prev => prev.filter(a => a.id !== confirmingDelete.id));
      setConfirmingDelete(null);
    }
  };

  const cancelDelete = () => {
    setConfirmingDelete(null);
  };

  const openAttachment = (file: any) => {
    setViewingAttachment(file);
  };

  const { addToArchive } = useArchive();
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };
  
  const handleArchive = async () => {
    setIsExporting(true);
    try {
      const pdfBase64 = await exportMeetingToPDF({
        meeting,
        minutes,
        agenda,
        attendees,
        actionItems,
        approvals,
        settings: {
          facilityName,
          affiliatedEntity,
          departmentName,
          logo,
          meetingStatuses,
          meetingPriorityStatuses,
          meetingActionStatuses,
          meetingSignatures,
          meetingRooms
        }
      });
      
      addToArchive({
        title: `محضر اجتماع: ${meeting.title}`,
        type: 'meeting',
        date: meeting.date,
        snapshot: { ...meeting, minutes, agenda, attendees, actionItems, attachments, approvals },
        pdfBase64
      });
      showToast('تم تحميل المحضر مباشرة إلى جهازك وحفظ نسخة معتمدة في الأرشيف العام بنجاح');
    } catch (error) {
      console.error('Error archiving PDF:', error);
      showToast('حدث خطأ أثناء تصدير المحضر. يرجى المحاولة مرة أخرى.');
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = async () => {
    setIsExporting(true);
    try {
      await exportMeetingToPDF({
        meeting,
        minutes,
        agenda,
        attendees,
        actionItems,
        approvals,
        settings: {
          facilityName,
          affiliatedEntity,
          departmentName,
          logo,
          meetingStatuses,
          meetingPriorityStatuses,
          meetingActionStatuses,
          meetingSignatures,
          meetingRooms
        }
      });
      showToast(`تم تصدير وتحميل محضر "${meeting.title}" بصيغة PDF فوراً`);
    } catch (error) {
      console.error('Error exporting PDF:', error);
      showToast('حدث خطأ أثناء تحميل ملف الـ PDF');
    } finally {
      setIsExporting(false);
    }
  };

  const toggleAttendance = (id: string) => {
    setAttendees(prev => prev.map(a => a.id === id ? { ...a, isPresent: !a.isPresent } : a));
  };

  const addAgendaItem = () => {
    if (!newAgenda.title) return;
    setAgenda(prev => [...prev, { ...newAgenda, id: Date.now().toString() }]);
    setNewAgenda({ title: '', duration: 15, presenter: '' });
  };

  const addActionItem = () => {
    if (!newAction.task) return;
    const newActionItem = { ...newAction, id: Date.now().toString() };
    setActionItems(prev => [...prev, newActionItem]);
    
    // Sync to Tasks
    const newTask = mapActionToTask(newActionItem);
    setGlobalTasks(prev => [...prev, newTask]);

    setNewAction({ 
      task: '', 
      assignee: '', 
      dueDate: '', 
      status: meetingActionStatuses[0]?.id || 'pending', 
      priority: meetingPriorityStatuses[0]?.id || 'medium',
      executingEntity: '',
      followUpPerson: '',
      progress: 0,
      actualCompletionDate: '',
      createdAt: new Date().toISOString().split('T')[0]
    });
  };

  const addAttendee = () => {
    if (!newAttendee.name) return;
    setAttendees(prev => [...prev, { ...newAttendee, id: Date.now().toString(), isPresent: false }]);
    setNewAttendee({ name: '', role: '', department: '', isRequired: true });
  };

  const calculateDelay = (dueDate: string, actualDate?: string) => {
    if (!dueDate || !actualDate) return null;
    const due = new Date(dueDate);
    const actual = new Date(actualDate);
    const diffTime = actual.getTime() - due.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
  };

  return (
    <div className="flex flex-col h-full bg-white relative">
      {/* Detail Header */}
      <div className="bg-slate-900 text-white p-6 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto">
          <div className="flex items-center gap-4 mb-6">
            <button 
              onClick={onBack}
              className="p-2 hover:bg-white/10 rounded-full transition-all"
            >
              <ArrowRight className="w-5 h-5 rtl:rotate-0 ltr:rotate-180" />
            </button>
            <div className="flex-1">
              <div className="flex items-center gap-3 mb-1">
                <span className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 bg-blue-500 rounded-full">
                  Meeting ID: {meeting.id}
                </span>
                <span 
                  className="text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full"
                  style={{ backgroundColor: `${status?.color}40`, color: status?.color }}
                >
                  {status?.label}
                </span>
              </div>
              <h1 className="text-2xl font-black">{meeting.title}</h1>
            </div>
            
            <div className="flex items-center gap-2">
              {onCreateFollowUp && (
                <button 
                  onClick={() => setShowFollowUpModal(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/40 rounded-xl text-xs font-black transition-all"
                  title="إنشاء اجتماع إلحاقي مع نقل القرارات غير المكتملة"
                >
                  <Calendar className="w-4 h-4" />
                  اجتماع إلحاقي
                </button>
              )}
              <button 
                onClick={handleArchive}
                className="flex items-center gap-2 px-4 py-2 bg-amber-500/20 text-amber-100 hover:bg-amber-500/40 rounded-xl text-xs font-black transition-all"
                title="أرشفة المحضر كنسخة غير قابلة للتعديل"
              >
                <Save className="w-4 h-4" />
                أرشفة
              </button>
              <button 
                onClick={() => setShowPrintPreview(true)}
                className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-black transition-all"
              >
                <Printer className="w-4 h-4" />
                معاينة المحضر
              </button>
              <button 
                onClick={handlePrint}
                className="flex items-center gap-2 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-black transition-all"
              >
                <Printer className="w-4 h-4" />
                تصدير PDF
              </button>
              <button 
                onClick={handleSave}
                disabled={isSaving}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 rounded-xl text-xs font-black transition-all shadow-lg shadow-blue-900/20"
              >
                {isSaving ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Save className="w-4 h-4" />}
                {isSaving ? 'جاري الحفظ...' : 'حفظ التغييرات'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 py-4 border-t border-white/10">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/5 rounded-lg">
                <Calendar className="w-4 h-4 text-blue-400" />
              </div>
              <div>
                <div className="text-[10px] font-black opacity-50 uppercase">التاريخ</div>
                <div className="text-sm font-bold">{meeting.date}</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/5 rounded-lg">
                <Clock className="w-4 h-4 text-blue-400" />
              </div>
              <div>
                <div className="text-[10px] font-black opacity-50 uppercase">الوقت</div>
                <div className="text-sm font-bold">{meeting.startTime} - {meeting.endTime}</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/5 rounded-lg">
                <MapPin className="w-4 h-4 text-blue-400" />
              </div>
              <div>
                <div className="text-[10px] font-black opacity-50 uppercase">المكان</div>
                <div className="text-sm font-bold">{room?.name}</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/5 rounded-lg">
                <Users className="w-4 h-4 text-blue-400" />
              </div>
              <div>
                <div className="text-[10px] font-black opacity-50 uppercase">المنظم</div>
                <div className="text-sm font-bold">{meeting.organizer}</div>
              </div>
            </div>
          </div>

          {/* Tabs Nav - Moved into Header for better hierarchy */}
          <div className="flex gap-8 mt-4">
            {[
              { id: 'details', label: 'المعلومات الأساسية', icon: Calendar },
              { id: 'agenda', label: 'محاور الاجتماع', icon: CheckSquare },
              { id: 'minutes', label: 'محضر الاجتماع', icon: MessageSquare },
              { id: 'actions', label: 'التوصيات والقرارات', icon: Plus },
              { id: 'attendees', label: 'المشاركين والحضور', icon: Users },
              { id: 'approvals', label: 'الاعتمادات', icon: CheckCircle2 },
              { id: 'archive', label: 'الأرشيف', icon: Archive },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`py-3 text-xs font-black flex items-center gap-2 border-b-2 transition-all ${activeTab === tab.id ? 'border-blue-500 text-blue-400' : 'border-transparent text-white/50 hover:text-white/80'}`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Detail Content */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Tab Panels */}
        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar bg-slate-50/30">
          <div className="max-w-6xl mx-auto">
            <FollowUpModal 
        isOpen={showFollowUpModal} 
        onClose={() => setShowFollowUpModal(false)}
        onConfirm={handleCreateFollowUp}
        rooms={meetingRooms}
      />
      <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.2 }}
              >
                {activeTab === 'minutes' && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <h2 className="text-xl font-black text-slate-900">توثيق وقائع ومناقشات الاجتماع</h2>
                        <p className="text-xs text-slate-500 font-bold mt-0.5">تدوين التفاصيل والقرارات لاعتمادها وتصديرها رسمياً بنقرة واحدة</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={handlePrint}
                          disabled={isExporting}
                          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-xs font-black transition-all shadow-md shadow-blue-500/20"
                        >
                          {isExporting ? <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> : <Download className="w-4 h-4" />}
                          تصدير وتحميل المحضر (PDF)
                        </button>
                        <button
                          onClick={() => setShowPrintPreview(true)}
                          className="flex items-center gap-2 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-black transition-all"
                        >
                          <Eye className="w-4 h-4" />
                          معاينة
                        </button>
                      </div>
                    </div>
                    <div className="bg-[#fcfcf9] border-2 border-slate-200 rounded-2xl p-8 shadow-inner min-h-[500px]">
                      <textarea 
                        className="w-full h-full bg-transparent border-none focus:ring-0 text-slate-800 leading-relaxed font-amiri text-lg min-h-[450px]"
                        placeholder="ابدأ بتدوين محضر الاجتماع هنا..."
                        value={minutes}
                        onChange={(e) => setMinutes(e.target.value)}
                      />
                    </div>
                  </div>
                )}

                {activeTab === 'agenda' && (
                  <MeetingAgenda
                    agenda={agenda}
                    setAgenda={setAgenda}
                    newAgenda={newAgenda}
                    setNewAgenda={setNewAgenda}
                    addAgendaItem={addAgendaItem}
                  />
                )}

                {activeTab === 'actions' && (
                  <MeetingActions
                    actionItems={actionItems}
                    setActionItems={setActionItems}
                    newAction={newAction}
                    setNewAction={setNewAction}
                    addActionItem={addActionItem}
                    meetingPriorityStatuses={meetingPriorityStatuses}
                    meetingActionStatuses={meetingActionStatuses}
                    setSelectedTaskAction={setSelectedTaskAction}
                    mapActionToTask={mapActionToTask}
                    calculateDelay={calculateDelay}
                  />
                )}

                {activeTab === 'attendees' && (
                  <MeetingAttendees
                    attendees={attendees}
                    setAttendees={setAttendees}
                    newAttendee={newAttendee}
                    setNewAttendee={setNewAttendee}
                    addAttendee={addAttendee}
                    toggleAttendance={toggleAttendance}
                  />
                )}

                {activeTab === 'details' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-6">
                      <h2 className="text-xl font-black text-slate-900">بيانات الاجتماع الأساسية</h2>
                      <div className="bg-white p-6 border border-slate-200 rounded-2xl shadow-sm space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                          <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-400 uppercase">اسم الاجتماع</label>
                            <div className="text-sm font-bold text-slate-900">{meeting.title}</div>
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-400 uppercase">المكان / القاعة</label>
                            <div className="text-sm font-bold text-slate-900">{room?.name}</div>
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-400 uppercase">التاريخ</label>
                            <div className="text-sm font-bold text-slate-900">
                              {meeting.date} 
                              {meeting.parentMeetingId && <span className="text-xs text-slate-500 font-normal"> (اجتماع إلحاقي)</span>}
                            </div>
                          </div>
                          <div className="space-y-1">
                            <label className="text-[10px] font-black text-slate-400 uppercase">الوقت</label>
                            <div className="text-sm font-bold text-slate-900">{meeting.startTime} - {meeting.endTime}</div>
                          </div>
                        </div>
                        <div className="pt-4 border-t border-slate-100 space-y-1">
                          <label className="text-[10px] font-black text-slate-400 uppercase">المنظم</label>
                          <div className="text-sm font-bold text-slate-900">{meeting.organizer}</div>
                        </div>
                      </div>

                      <h2 className="text-xl font-black text-slate-900 pt-4">إحصائيات الحضور</h2>
                      <div className="grid grid-cols-3 gap-4">
                        <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-sm text-center">
                          <div className="text-[10px] font-black text-slate-400 uppercase mb-1">الإجمالي</div>
                          <div className="text-xl font-black text-slate-900">{attendees.length}</div>
                        </div>
                        <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-sm text-center">
                          <div className="text-[10px] font-black text-green-500 uppercase mb-1">حاضر</div>
                          <div className="text-xl font-black text-green-600">{attendees.filter(a => a.isPresent).length}</div>
                        </div>
                        <div className="bg-white p-4 border border-slate-200 rounded-2xl shadow-sm text-center">
                          <div className="text-[10px] font-black text-rose-500 uppercase mb-1">غائب</div>
                          <div className="text-xl font-black text-rose-600">{attendees.filter(a => !a.isPresent).length}</div>
                        </div>
                      </div>
                      
                      {meeting.changeLog && (
                        <div className="pt-4">
                          <h2 className="text-xl font-black text-slate-900 pb-4">تقرير الاجتماع الإلحاقي</h2>
                          <div className="bg-white p-6 border border-slate-200 rounded-2xl shadow-sm space-y-2">
                            {meeting.changeLog.map((log, index) => (
                              <div key={index} className="flex items-start gap-2 text-sm text-slate-700">
                                <div className="w-1.5 h-1.5 bg-blue-500 rounded-full mt-2" />
                                {log}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-6">
                      <h2 className="text-xl font-black text-slate-900">المرفقات والوثائق</h2>
                      <input 
                        type="file" 
                        ref={fileInputRef} 
                        className="hidden" 
                        multiple 
                        onChange={(e) => handleFileUpload(e.target.files)}
                      />
                      <div 
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={onDragOver}
                        onDragLeave={onDragLeave}
                        onDrop={onDrop}
                        className={`bg-white border-2 border-dashed rounded-2xl p-8 flex flex-col items-center justify-center text-center group transition-all cursor-pointer ${
                          isDragging ? 'border-blue-500 bg-blue-50/50' : 'border-slate-200 hover:border-blue-400'
                        }`}
                      >
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center mb-3 transition-all ${
                          isDragging ? 'bg-blue-500 text-white' : 'bg-slate-50 text-slate-400 group-hover:bg-blue-50 group-hover:text-blue-500'
                        }`}>
                          <Paperclip className="w-6 h-6" />
                        </div>
                        <div className="text-sm font-bold text-slate-900 mb-1">
                          {isDragging ? 'أفلت الملفات الآن' : 'اسحب الملفات هنا أو اضغط للرفع'}
                        </div>
                        <div className="text-[10px] font-black text-slate-400 uppercase">PDF, DOCX, XLSX (MAX 10MB)</div>
                      </div>
                      
                      <div className="space-y-2">
                        {attachments.map(file => (
                          <div 
                            key={file.id} 
                            onClick={() => openAttachment(file)}
                            className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-xl hover:border-blue-200 hover:bg-blue-50/10 transition-all cursor-pointer group/file"
                          >
                            <div className="flex items-center gap-3">
                              <div className="p-2 bg-blue-50 text-blue-600 rounded-lg group-hover/file:bg-blue-100 transition-all">
                                <Download className="w-4 h-4" />
                              </div>
                              <div>
                                <div className="text-xs font-bold text-slate-900">{file.name}</div>
                                <div className="text-[9px] font-black text-slate-400 uppercase">{file.size}</div>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openAttachment(file);
                                }}
                                className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-all"
                                title="فتح الملف"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </button>
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  removeAttachment(file.id, file.name);
                                }}
                                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-all"
                                title="حذف"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'approvals' && (
                  <div className="space-y-6">
                    <h2 className="text-xl font-black text-slate-900">الاعتمادات الرقمية</h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {meetingSignatures.map(sig => {
                        const isApproved = approvals[sig.id]?.approved;
                        return (
                          <div key={sig.id} className="bg-white p-6 border border-slate-200 rounded-2xl shadow-sm space-y-4">
                            <div className="flex items-start justify-between">
                              <div>
                                <div className="text-[10px] font-black text-slate-400 uppercase mb-1">{sig.role}</div>
                                <div className="text-base font-bold text-slate-900">{sig.name}</div>
                              </div>
                              <div className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${isApproved ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                                {isApproved ? 'تم الاعتماد' : 'بانتظار الاعتماد'}
                              </div>
                            </div>
                            
                            {isApproved && (
                              <div className="text-xs font-bold text-slate-500 flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                تاريخ الاعتماد: {approvals[sig.id].date}
                              </div>
                            )}

                            <div className="pt-4 border-t border-slate-100">
                              <button
                                onClick={() => {
                                  setApprovals(prev => ({
                                    ...prev,
                                    [sig.id]: {
                                      approved: !isApproved,
                                      date: new Date().toLocaleDateString('ar-SA')
                                    }
                                  }));
                                }}
                                className={`w-full py-2.5 rounded-xl text-sm font-bold transition-all ${isApproved ? 'bg-slate-50 text-slate-600 hover:bg-slate-100 border border-slate-200' : 'bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-100'}`}
                              >
                                {isApproved ? 'إلغاء الاعتماد' : 'اعتماد المحضر'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                      {meetingSignatures.length === 0 && (
                        <div className="col-span-full py-12 text-center bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl text-slate-400">
                          لا يوجد توقيعات مضافة لهذا الاجتماع
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {activeTab === 'archive' && (
                  <div className="space-y-6">
                    <h2 className="text-xl font-black text-slate-900">الأرشيف</h2>
                    {meeting.archivedVersions && meeting.archivedVersions.length > 0 ? (
                      meeting.archivedVersions.map(ver => (
                        <div key={ver.id} className="p-6 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-4">
                          <div className="flex justify-between">
                            <span className="text-sm font-bold text-slate-900">تاريخ الأرشفة: {new Date(ver.archivedAt).toLocaleString('ar-SA')}</span>
                            <span className="text-sm font-bold text-slate-500">مؤرشف بواسطة: {ver.archivedBy}</span>
                          </div>
                          <div className="text-sm text-slate-600">
                            اجتماع رقم: {ver.snapshot.id}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="p-8 text-center text-slate-400 bg-white border border-slate-200 rounded-2xl">لا توجد نسخ مؤرشفة لهذا الاجتماع.</div>
                    )}
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Document Viewer Modal */}
      <AnimatePresence>
        {viewingAttachment && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl w-full max-w-4xl h-[80vh] flex flex-col shadow-2xl overflow-hidden"
            >
              {/* Modal Header */}
              <div className="p-6 bg-slate-900 text-white flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div className="p-2 bg-blue-500 rounded-xl">
                    <Paperclip className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-black text-lg">{viewingAttachment.name}</h3>
                    <div className="text-[10px] font-black opacity-50 uppercase tracking-widest">{viewingAttachment.size} • {viewingAttachment.type}</div>
                  </div>
                </div>
                <button 
                  onClick={() => setViewingAttachment(null)}
                  className="p-2 hover:bg-white/10 rounded-full transition-all"
                >
                  <XCircle className="w-6 h-6" />
                </button>
              </div>
              
              {/* Modal Body / Preview */}
              <div className="flex-1 bg-slate-100 p-8 flex items-center justify-center overflow-auto">
                <div className="w-full max-w-2xl bg-white aspect-[3/4] shadow-xl p-12 relative">
                  {/* Watermark */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-[0.03] select-none">
                    <div className="text-[120px] font-black -rotate-45">HEALTH ERP</div>
                  </div>
                  
                  <div className="relative space-y-6">
                    <div className="flex justify-between items-center border-b pb-4">
                      <div className="text-xl font-black">معاينة الوثيقة</div>
                      <div className="text-xs font-bold text-slate-400">نظام إدارة الحوكمة</div>
                    </div>
                    
                    <div className="space-y-4 text-right" dir="rtl">
                      <div className="h-4 bg-slate-100 rounded w-3/4"></div>
                      <div className="h-4 bg-slate-100 rounded w-1/2"></div>
                      <div className="h-4 bg-slate-100 rounded w-full"></div>
                      <div className="h-4 bg-slate-100 rounded w-5/6"></div>
                    </div>
                    
                    <div className="pt-8 flex flex-col items-center justify-center text-center space-y-4">
                      <div className="p-6 bg-blue-50 text-blue-600 rounded-3xl">
                        <Paperclip className="w-12 h-12" />
                      </div>
                      <div>
                        <h4 className="text-lg font-black text-slate-900">هذه معاينة افتراضية للملف</h4>
                        <p className="text-sm font-bold text-slate-500 max-w-xs mt-2">
                          في البيئة الحقيقية، سيتم تحميل الملف من الخادم وعرضه مباشرة هنا (PDF Viewer, Image, etc).
                        </p>
                      </div>
                      <button className="px-6 py-3 bg-slate-900 text-white rounded-xl font-black text-xs flex items-center gap-2 hover:bg-slate-800 transition-all">
                        <Download className="w-4 h-4" />
                        تحميل النسخة الأصلية
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {confirmingDelete && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-3xl w-full max-w-sm flex flex-col shadow-2xl overflow-hidden p-8 text-center"
            >
              <div className="w-16 h-16 bg-rose-50 text-rose-500 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <Trash2 className="w-8 h-8" />
              </div>
              
              <h3 className="text-xl font-black text-slate-900 mb-2">تأكيد الحذف</h3>
              <p className="text-sm font-bold text-slate-500 mb-8 leading-relaxed">
                هل أنت متأكد من رغبتك في حذف الملف <span className="text-slate-900">"{confirmingDelete.name}"</span>؟ لا يمكن التراجع عن هذه العملية.
              </p>
              
              <div className="grid grid-cols-2 gap-3">
                <button 
                  onClick={cancelDelete}
                  className="px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl font-black text-xs transition-all"
                >
                  إلغاء
                </button>
                <button 
                  onClick={confirmDelete}
                  className="px-6 py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-black text-xs shadow-lg shadow-rose-100 transition-all"
                >
                  نعم، احذف الملف
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Recommendation Modal */}
      <AnimatePresence>
        {editingAction && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md"
            onClick={() => setEditingAction(null)}
          >
            <motion.div
              initial={{ y: 20, opacity: 0, scale: 0.95 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 20, opacity: 0, scale: 0.95 }}
              className="bg-white rounded-[40px] w-full max-w-2xl overflow-hidden shadow-2xl flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-8 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-blue-600 text-white rounded-2xl flex items-center justify-center shadow-lg shadow-blue-100">
                    <CheckSquare className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-slate-900 leading-tight">تعديل التوصية / القرار</h3>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mt-0.5">متابعة تنفيذ مخرجات الاجتماع</p>
                  </div>
                </div>
                <button 
                  onClick={() => setEditingAction(null)}
                  className="w-10 h-10 bg-white border border-slate-200 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-500 hover:border-rose-100 transition-all shadow-sm"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-8 space-y-6 overflow-y-auto max-h-[70vh]">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">التوصية أو القرار المتخذ</label>
                  <textarea 
                    className="w-full bg-slate-50 border-none rounded-3xl text-sm focus:ring-4 focus:ring-blue-100 p-6 min-h-[120px] font-bold text-slate-900 transition-all"
                    placeholder="اكتب التوصية هنا..."
                    value={editingAction.task || ''}
                    onChange={(e) => setEditingAction({...editingAction, task: e.target.value})}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">الجهة المنفذة</label>
                    <select 
                      className="w-full bg-slate-50 border-none rounded-2xl text-sm focus:ring-4 focus:ring-blue-100 py-4 font-bold text-slate-900"
                      value={editingAction.executingEntity || ''}
                      onChange={(e) => setEditingAction({...editingAction, executingEntity: e.target.value, assignee: ''})}
                    >
                      <option value="">اختر الجهة...</option>
                      {initialOrgChart.map(entity => (
                        <option key={entity.id} value={entity.name}>{entity.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">المسؤول عن التنفيذ</label>
                    <select 
                      className="w-full bg-slate-50 border-none rounded-2xl text-sm focus:ring-4 focus:ring-blue-100 py-4 font-bold text-slate-900"
                      value={editingAction.assignee || ''}
                      onChange={(e) => setEditingAction({...editingAction, assignee: e.target.value})}
                      disabled={!editingAction.executingEntity}
                    >
                      <option value="">اختر الموظف...</option>
                      {initialOrgChart.find(e => e.name === editingAction.executingEntity)?.members.map(member => (
                        <option key={member} value={member}>{member}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">المسؤول عن المتابعة</label>
                    <input 
                      type="text" 
                      className="w-full bg-slate-50 border-none rounded-2xl text-sm focus:ring-4 focus:ring-blue-100 py-4 font-bold text-slate-900"
                      value={editingAction.followUpPerson || ''}
                      onChange={(e) => setEditingAction({...editingAction, followUpPerson: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">تاريخ الاستحقاق</label>
                    <input 
                      type="date" 
                      className="w-full bg-slate-50 border-none rounded-2xl text-sm focus:ring-4 focus:ring-blue-100 py-4 font-bold text-slate-900"
                      value={editingAction.dueDate || ''}
                      onChange={(e) => setEditingAction({...editingAction, dueDate: e.target.value})}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-end">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">الأولوية</label>
                    <select 
                      className="w-full bg-slate-50 border-none rounded-2xl text-sm focus:ring-4 focus:ring-blue-100 py-4 font-bold text-slate-900"
                      value={editingAction.priority || ''}
                      onChange={(e) => setEditingAction({...editingAction, priority: e.target.value})}
                    >
                      {meetingPriorityStatuses.map(priority => (
                        <option key={priority.id} value={priority.id}>{priority.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">الحالة التشغيلية</label>
                    <select 
                      className="w-full bg-slate-50 border-none rounded-2xl text-sm focus:ring-4 focus:ring-blue-100 py-4 font-bold text-slate-900"
                      value={editingAction.status || ''}
                      onChange={(e) => setEditingAction({...editingAction, status: e.target.value})}
                    >
                      {meetingActionStatuses.map(status => (
                        <option key={status.id} value={status.id}>{status.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">تاريخ الإنجاز الفعلي</label>
                    <input 
                      type="date" 
                      className="w-full bg-slate-50 border-none rounded-2xl text-sm focus:ring-4 focus:ring-blue-100 py-4 font-bold text-slate-900"
                      value={editingAction.actualCompletionDate || ''}
                      onChange={(e) => setEditingAction({...editingAction, actualCompletionDate: e.target.value})}
                    />
                  </div>
                </div>

                <div className="space-y-3">
                    <div className="flex justify-between items-center">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">نسبة الإنجاز</label>
                      <span className="text-sm font-black text-blue-600 bg-blue-50 px-3 py-1 rounded-full">{editingAction.progress || 0}%</span>
                    </div>
                    <input 
                      type="range" 
                      min="0" 
                      max="100" 
                      step="5"
                      className="w-full h-3 bg-slate-100 rounded-full appearance-none cursor-pointer accent-blue-600"
                      value={editingAction.progress || 0}
                      onChange={(e) => setEditingAction({...editingAction, progress: parseInt(e.target.value)})}
                    />
                  </div>
                </div>

              <div className="p-8 bg-slate-50 border-t border-slate-100 flex gap-4">
                <button 
                  onClick={() => setEditingAction(null)}
                  className="flex-1 py-4 bg-white border border-slate-200 text-slate-600 rounded-2xl font-black text-sm hover:bg-slate-100 transition-all"
                >
                  إلغاء التعديلات
                </button>
                <button 
                  onClick={() => updateActionItem(editingAction)}
                  className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-black text-sm hover:bg-blue-700 shadow-xl shadow-blue-100 transition-all"
                >
                  حفظ التغييرات
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {selectedTaskAction && (
        <TaskSlideOver 
          task={selectedTaskAction} 
          onClose={() => setSelectedTaskAction(null)} 
          onUpdate={handleUpdateTaskFromSlideOver}
          onEdit={() => {
            const action = actionItems.find(a => a.id === selectedTaskAction.id);
            if (action) {
              setEditingAction(action);
              setSelectedTaskAction(null);
            }
          }}
          onDelete={() => {
            setActionItems(prev => prev.filter(a => a.id !== selectedTaskAction.id));
            setSelectedTaskAction(null);
          }}
        />
      )}

      {/* Hidden Print Container or Preview Modal */}
      <div 
        className={showPrintPreview ? "fixed inset-0 z-[100] bg-slate-900/80 backdrop-blur-sm overflow-y-auto py-8" : "fixed -left-[2000px] top-0"} 
        style={!showPrintPreview ? { display: 'none' } : {}}
        ref={containerRef}
      >
        <div className="max-w-[210mm] mx-auto relative flex flex-col items-center">
          {/* Preview Toolbar */}
          {showPrintPreview && (
            <div className="sticky top-4 w-[210mm] flex justify-between items-center bg-slate-900 text-white p-4 rounded-2xl shadow-2xl z-50 mb-6" dir="rtl">
              <h3 className="font-bold">معاينة المحضر قبل الطباعة</h3>
              <div className="flex gap-2">
                <button onClick={handlePrint} className="bg-blue-600 hover:bg-blue-700 px-4 py-2 rounded-xl text-sm font-bold flex items-center gap-2 transition-colors">
                  <Printer className="w-4 h-4"/> تحميل PDF
                </button>
                <button onClick={() => setShowPrintPreview(false)} className="bg-white/10 hover:bg-white/20 p-2 rounded-xl text-sm font-bold transition-colors">
                  <X className="w-5 h-5"/>
                </button>
              </div>
            </div>
          )}

          <div ref={printRef} className="w-[210mm] p-12 bg-white text-slate-900 font-cairo shadow-2xl" dir="rtl">
            {/* Print Header - Official Format */}
            <div className="flex justify-between items-start border-b-[3px] border-slate-800 pb-6 mb-8">
              <div className="text-right space-y-1.5 w-1/3">
                <h2 className="text-xl font-bold text-slate-900">{affiliatedEntity}</h2>
                <h3 className="text-lg font-semibold text-slate-800">{facilityName}</h3>
                <h4 className="text-base font-medium text-slate-600">{departmentName}</h4>
              </div>
              
              <div className="flex flex-col items-center w-1/3">
                {logo ? (
                  <img src={logo} alt="الشعار" className="h-20 w-20 object-contain mb-3" />
                ) : (
                  <div className="h-20 w-20 bg-slate-50 border border-slate-200 rounded-full flex items-center justify-center mb-3">
                    <span className="text-slate-400 text-xs">شعار الجهة</span>
                  </div>
                )}
                <h1 className="text-2xl font-black text-slate-900">محضر اجتماع</h1>
              </div>

              <div className="text-left w-1/3 space-y-1.5">
                <div className="text-base font-bold text-slate-600">رقم المرجع: <span className="text-slate-900 font-black">{meeting.id}</span></div>
                <div className="text-base font-bold text-slate-600">تاريخ الاجتماع: <span className="text-slate-900 font-black">{meeting.date}</span></div>
              </div>
            </div>

          <div className="space-y-8">
            {/* Basic Info Details */}
            <div className="grid grid-cols-2 gap-6 bg-slate-50 border border-slate-200 p-5 rounded-xl text-base">
              <div className="space-y-3">
                <div className="flex gap-2"><span className="font-bold text-slate-500 w-28">موضوع الاجتماع:</span> <span className="font-bold text-slate-900">{meeting.title}</span></div>
                <div className="flex gap-2"><span className="font-bold text-slate-500 w-28">مكان الاجتماع:</span> <span className="font-bold text-slate-900">{room?.name}</span></div>
              </div>
              <div className="space-y-3">
                <div className="flex gap-2"><span className="font-bold text-slate-500 w-28">وقت البدء:</span> <span className="font-bold text-slate-900">{meeting.startTime}</span></div>
                <div className="flex gap-2"><span className="font-bold text-slate-500 w-28">وقت الانتهاء:</span> <span className="font-bold text-slate-900">{meeting.endTime}</span></div>
              </div>
            </div>

            {/* Agenda Section */}
            <section>
              <h3 className="text-lg font-black text-slate-800 mb-4 flex items-center gap-2">
                <div className="w-2 h-6 bg-blue-600 rounded-full"></div>
                محاور الاجتماع
              </h3>
              <table className="w-full border-collapse border border-slate-200 text-sm">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-200 p-3 text-center w-12 font-bold text-slate-700">#</th>
                    <th className="border border-slate-200 p-3 text-right font-bold text-slate-700">الموضوع</th>
                    <th className="border border-slate-200 p-3 text-right w-48 font-bold text-slate-700">المقدم</th>
                    <th className="border border-slate-200 p-3 text-center w-24 font-bold text-slate-700">المدة</th>
                  </tr>
                </thead>
                <tbody>
                  {agenda.map((item, i) => (
                    <tr key={item.id} className="even:bg-slate-50">
                      <td className="border border-slate-200 p-3 text-center font-medium text-slate-600">{i + 1}</td>
                      <td className="border border-slate-200 p-3 font-bold text-slate-800">{item.title}</td>
                      <td className="border border-slate-200 p-3 text-slate-700">{item.presenter}</td>
                      <td className="border border-slate-200 p-3 text-center text-slate-700">{item.duration} د</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* Minutes Section */}
            <section>
              <h3 className="text-lg font-black text-slate-800 mb-4 flex items-center gap-2">
                <div className="w-2 h-6 bg-emerald-500 rounded-full"></div>
                وقائع الاجتماع والمناقشات
              </h3>
              <div className="text-base leading-relaxed whitespace-pre-wrap border border-slate-200 p-6 bg-slate-50/50 rounded-xl text-slate-800 font-medium min-h-[100px]">
                {minutes || 'لم يتم تدوين أي وقائع للاجتماع.'}
              </div>
            </section>

            {/* Action Items Section */}
            <section>
              <h3 className="text-lg font-black text-slate-800 mb-4 flex items-center gap-2">
                <div className="w-2 h-6 bg-amber-500 rounded-full"></div>
                التوصيات والقرارات والمهام
              </h3>
              <table className="w-full border-collapse border border-slate-200 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-200 p-2 text-center w-8 font-bold text-slate-700">#</th>
                    <th className="border border-slate-200 p-2 text-right font-bold text-slate-700">التوصية / القرار</th>
                    <th className="border border-slate-200 p-2 text-right font-bold text-slate-700">المسؤول</th>
                    <th className="border border-slate-200 p-2 text-center w-24 font-bold text-slate-700">تاريخ القرار</th>
                    <th className="border border-slate-200 p-2 text-center w-24 font-bold text-slate-700">تاريخ الاستحقاق</th>
                    <th className="border border-slate-200 p-2 text-center w-20 font-bold text-slate-700">الإنجاز</th>
                    <th className="border border-slate-200 p-2 text-center w-20 font-bold text-slate-700">التأخير</th>
                    <th className="border border-slate-200 p-2 text-center w-20 font-bold text-slate-700">الأولوية</th>
                    <th className="border border-slate-200 p-2 text-center w-20 font-bold text-slate-700">الحالة</th>
                  </tr>
                </thead>
                <tbody>
                  {actionItems.map((action, index) => {
                    const priority = meetingPriorityStatuses.find(p => p.id === action.priority);
                    const status = meetingActionStatuses.find(s => s.id === action.status);
                    
                    const calculateDelay = (dueDate: string, actualDate?: string) => {
                      if (!dueDate) return null;
                      const due = new Date(dueDate);
                      const actual = actualDate ? new Date(actualDate) : new Date();
                      
                      // Normalize times to midnight for date-only comparison
                      due.setHours(0, 0, 0, 0);
                      actual.setHours(0, 0, 0, 0);
                      
                      const diffTime = actual.getTime() - due.getTime();
                      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                      return diffDays;
                    };
                    
                    const delay = calculateDelay(action.dueDate, action.actualCompletionDate);
                    
                    return (
                      <tr key={action.id} className="even:bg-slate-50">
                        <td className="border border-slate-200 p-2 text-center font-medium text-slate-600">{index + 1}</td>
                        <td className="border border-slate-200 p-2 font-bold text-slate-800">{action.task}</td>
                        <td className="border border-slate-200 p-2 text-slate-700">{action.assignee} {action.executingEntity && `(${action.executingEntity})`}</td>
                        <td className="border border-slate-200 p-2 text-center text-slate-600">{action.createdAt || meeting.date}</td>
                        <td className="border border-slate-200 p-2 text-center text-slate-600">{action.dueDate || '-'}</td>
                        <td className="border border-slate-200 p-2 text-center font-bold text-slate-700">{action.progress || 0}%</td>
                        <td className="border border-slate-200 p-2 text-center">
                          {delay !== null && delay > 0 ? (
                            <span className="text-rose-600 font-bold">{delay} يوم</span>
                          ) : (
                            <span className="text-slate-500">-</span>
                          )}
                        </td>
                        <td className="border border-slate-200 p-2 text-center font-bold text-slate-700">{priority?.label || 'متوسط'}</td>
                        <td className="border border-slate-200 p-2 text-center font-bold text-slate-700">{status?.label || 'غير معروف'}</td>
                      </tr>
                    );
                  })}
                  {actionItems.length === 0 && (
                    <tr>
                      <td colSpan={9} className="border border-slate-200 p-6 text-center text-slate-400 font-medium">لا توجد توصيات أو قرارات مسجلة.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </section>

            {/* Attendees Section */}
            <section>
              <h3 className="text-lg font-black text-slate-800 mb-4 flex items-center gap-2">
                <div className="w-2 h-6 bg-indigo-500 rounded-full"></div>
                سجل الحضور والمشاركة
              </h3>
              <div className="grid grid-cols-2 gap-4">
                {attendees.map(a => (
                  <div key={a.id} className="flex justify-between items-center border border-slate-200 p-3 rounded-lg bg-slate-50/50">
                    <div>
                      <div className="font-bold text-slate-800 text-sm">{a.name}</div>
                      <div className="text-xs text-slate-500">{a.role} {a.department && `- ${a.department}`}</div>
                    </div>
                    {a.isPresent ? (
                      <div className="flex items-center gap-2 text-sm font-bold">
                        <span className="text-slate-400">التوقيع:</span>
                        <span className="w-16 border-b border-dashed border-slate-400 inline-block"></span>
                      </div>
                    ) : (
                      <span className="text-rose-600 font-bold text-sm bg-rose-50 px-3 py-1 rounded-full">غائب</span>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Signatures */}
            {meetingSignatures && meetingSignatures.length > 0 && (
              <div className="pt-16 mt-8 border-t-[3px] border-slate-200 flex justify-around items-start text-center">
                {meetingSignatures.map(sig => {
                  const isApproved = approvals[sig.id]?.approved;
                  return (
                    <div key={sig.id} className="flex-1 px-4 relative">
                      <div className="text-base font-bold text-slate-900 mb-8">{sig.role}</div>
                      {isApproved && (
                        <div className="absolute top-8 left-1/2 -translate-x-1/2 flex flex-col items-center">
                          <div className="border-2 border-emerald-500 text-emerald-600 px-3 py-1 rounded-lg text-[10px] font-black transform -rotate-12 bg-white">
                            معتمد إلكترونياً
                          </div>
                          <div className="text-[10px] text-emerald-600 mt-1">{approvals[sig.id].date}</div>
                        </div>
                      )}
                      <div className={`text-sm font-bold text-slate-600 border-t ${isApproved ? 'border-solid border-slate-800' : 'border-dashed border-slate-400'} pt-2 mx-8`}>
                        {sig.name}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>

      {/* Floating Toast Feedback */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.9 }}
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[200] bg-slate-900 text-white px-6 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 border border-slate-700"
          >
            <div className="p-1.5 bg-emerald-500 rounded-full text-white">
              <Check className="w-4 h-4" />
            </div>
            <span className="text-sm font-bold">{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
