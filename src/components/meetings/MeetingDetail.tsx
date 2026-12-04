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
  Save,
  Plus,
  Eye,
  Check,
  X,
  Paperclip
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Meeting, MeetingAttendee, MeetingAgendaItem, MeetingActionItem, MeetingRoom, MeetingStatus, Task } from '../../types';
import { useSettings } from '../../context/SettingsContext';
import { exportMeetingToPDF } from '../../utils/meetingExport';
import { useEmployees, useOrgEntities } from '../../api/reference';
import { TaskSlideOver } from '../tasks/TaskSlideOver';
import { MeetingAgenda } from './tabs/MeetingAgenda';
import { MeetingAttendees } from './tabs/MeetingAttendees';
import { MeetingActions } from './tabs/MeetingActions';
import { FollowUpModal } from './tabs/FollowUpModal';
import { useAuth } from '../../context/AuthContext';
import { AttachmentPanel } from '../attachments/AttachmentPanel';

interface MeetingDetailProps {
  meeting: Meeting;
  onBack: () => void;
  /** Persists the minutes only; rejects when the server refuses the write. */
  onUpdate: (minutes: string) => Promise<void> | void;
  onCreateFollowUp?: (followUp: Partial<Meeting>) => void;
  statuses: MeetingStatus[];
  rooms: MeetingRoom[];
  /** Child rows are written immediately; each rejects when the server refuses. */
  onAddAgendaItem: (item: { title: string; duration: number; presenter: string }) => Promise<MeetingAgendaItem>;
  onRemoveAgendaItem: (id: string) => Promise<void>;
  onAddAttendee: (attendee: { name: string; role: string; departmentId: string; isRequired: boolean }) => Promise<MeetingAttendee>;
  onToggleAttendance: (attendee: MeetingAttendee) => Promise<MeetingAttendee>;
  onRemoveAttendee: (id: string) => Promise<void>;
  onAddActionItem: (action: Omit<MeetingActionItem, 'id'>) => Promise<MeetingActionItem>;
  onUpdateActionItem: (action: MeetingActionItem) => Promise<MeetingActionItem>;
  onRemoveActionItem: (id: string) => Promise<void>;
}

export const MeetingDetail: React.FC<MeetingDetailProps> = ({
  meeting,
  onBack,
  onUpdate,
  onCreateFollowUp,
  statuses,
  rooms,
  onAddAgendaItem,
  onRemoveAgendaItem,
  onAddAttendee,
  onToggleAttendance,
  onRemoveAttendee,
  onAddActionItem,
  onUpdateActionItem,
  onRemoveActionItem,
}) => {
  const {
    meetingActionStatuses, 
    meetingPriorityStatuses,
    meetingSignatures,
    facilityName,
    affiliatedEntity,
    departmentName,
    logo
  } = useSettings();
  const { hasPermission } = useAuth();
  const [activeTab, setActiveTab] = useState<'details' | 'agenda' | 'minutes' | 'actions' | 'attendees' | 'attachments'>('details');
  const [minutes, setMinutes] = useState(meeting.minutes || '');
  const [agenda, setAgenda] = useState<MeetingAgendaItem[]>(meeting.agenda || []);
  const [attendees, setAttendees] = useState<MeetingAttendee[]>(meeting.attendees || []);
  const [actionItems, setActionItems] = useState<MeetingActionItem[]>(meeting.actionItems || []);
  const [isSaving, setIsSaving] = useState(false);
  const [editingAction, setEditingAction] = useState<MeetingActionItem | null>(null);
  const [selectedTaskAction, setSelectedTaskAction] = useState<Task | null>(null);
  const [showPrintPreview, setShowPrintPreview] = useState(false);
  const [showFollowUpModal, setShowFollowUpModal] = useState(false);
  
  const containerRef = useRef<HTMLDivElement>(null);
  const printRef = useRef<HTMLDivElement>(null);
  const { departments: orgEntities } = useOrgEntities();
  const { employees } = useEmployees();

  const emptyNewAction = () => ({
    task: '',
    assignee: '',
    assigneeId: '',
    dueDate: new Date().toLocaleDateString('en-CA'),
    status: meetingActionStatuses[0]?.id || 'pending',
    priority: meetingPriorityStatuses[0]?.id || 'medium',
    executingEntity: '',
    executingEntityId: '',
    followUpPerson: '',
    followUpId: '',
    progress: 0,
    actualCompletionDate: '',
    createdAt: new Date().toLocaleDateString('en-CA'),
  });

  // Form states for new items
  const [newAgenda, setNewAgenda] = useState({ title: '', duration: 15, presenter: '' });
  const [newAction, setNewAction] = useState(() => emptyNewAction());
  const [newAttendee, setNewAttendee] = useState({ name: '', role: '', departmentId: '', isRequired: true });

  const meetingStatuses = statuses;
  const meetingRooms = rooms;
  const room = meetingRooms.find(r => r.id === meeting.roomId);
  const status = meetingStatuses.find(s => s.id === meeting.statusId);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await onUpdate(minutes);
      showToast('تم حفظ نص المحضر في الخادم. المحاور والحضور والتوصيات تُحفظ فور إضافتها.');
    } catch (saveError) {
      showToast(saveError instanceof Error ? saveError.message : 'تعذر حفظ المحضر.');
    } finally {
      setIsSaving(false);
    }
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
      roomId: modalData.roomId,
      attendees: attendees.map(a => ({ ...a, isPresent: false })),
      agenda,
      actionItems: incompleteActions,
      date: modalData.date,
      startTime: modalData.startTime,
      endTime: modalData.endTime,
    });
  };

  const updateActionItem = async (updatedAction: MeetingActionItem) => {
    try {
      const saved = await onUpdateActionItem(updatedAction);
      setActionItems(prev => prev.map(a => a.id === saved.id ? saved : a));
      setEditingAction(null);
    } catch (updateError) {
      showToast(updateError instanceof Error ? updateError.message : 'تعذر حفظ التوصية.');
    }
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
    const current = actionItems.find(a => a.id === updatedTask.id);
    if (!current) return;
    // Assignee/org stay as the saved ids; the slide-over edits free text only.
    const merged: MeetingActionItem = {
      ...current,
      task: updatedTask.title,
      dueDate: updatedTask.dueDate,
      status: updatedTask.status,
      progress: updatedTask.progress,
      actualCompletionDate: updatedTask.actualCompletionDate,
      priority: updatedTask.priority,
    };
    void onUpdateActionItem(merged)
      .then((saved) => {
        setActionItems(prev => prev.map(a => (a.id === saved.id ? saved : a)));
        setSelectedTaskAction(updatedTask);
      })
      .catch((updateError) =>
        showToast(updateError instanceof Error ? updateError.message : 'تعذر حفظ التوصية.'),
      );
  };

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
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
        approvals: {},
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

  const toggleAttendance = async (attendee: MeetingAttendee) => {
    try {
      const saved = await onToggleAttendance(attendee);
      setAttendees(prev => prev.map(a => (a.id === saved.id ? saved : a)));
    } catch (toggleError) {
      showToast(toggleError instanceof Error ? toggleError.message : 'تعذر حفظ حالة الحضور.');
    }
  };

  const addAgendaItem = async () => {
    if (!newAgenda.title) return;
    try {
      const created = await onAddAgendaItem(newAgenda);
      setAgenda(prev => [...prev, created]);
      setNewAgenda({ title: '', duration: 15, presenter: '' });
    } catch (addError) {
      showToast(addError instanceof Error ? addError.message : 'تعذر حفظ بند المحاور.');
    }
  };

  const removeAgendaItem = async (id: string) => {
    try {
      await onRemoveAgendaItem(id);
      setAgenda(prev => prev.filter(a => a.id !== id));
    } catch (removeError) {
      showToast(removeError instanceof Error ? removeError.message : 'تعذر حذف بند المحاور.');
    }
  };

  const addActionItem = async () => {
    if (!newAction.task.trim()) return;
    try {
      const created = await onAddActionItem({
        task: newAction.task,
        assignee: newAction.assignee,
        assigneeId: newAction.assigneeId || undefined,
        executingEntity: newAction.executingEntity,
        executingEntityId: newAction.executingEntityId || undefined,
        followUpPerson: newAction.followUpPerson,
        followUpId: newAction.followUpId || undefined,
        dueDate: newAction.dueDate,
        status: newAction.status,
        priority: newAction.priority,
        progress: newAction.progress,
        actualCompletionDate: newAction.actualCompletionDate || undefined,
        createdAt: newAction.createdAt,
      });
      setActionItems(prev => [...prev, created]);
      setNewAction(emptyNewAction());
    } catch (addError) {
      showToast(addError instanceof Error ? addError.message : 'تعذر حفظ التوصية.');
    }
  };

  const removeActionItem = async (id: string) => {
    try {
      await onRemoveActionItem(id);
      setActionItems(prev => prev.filter(a => a.id !== id));
    } catch (removeError) {
      showToast(removeError instanceof Error ? removeError.message : 'تعذر حذف التوصية.');
    }
  };

  const addAttendee = async () => {
    if (!newAttendee.name.trim()) return;
    try {
      const created = await onAddAttendee({
        name: newAttendee.name,
        role: newAttendee.role,
        departmentId: newAttendee.departmentId,
        isRequired: newAttendee.isRequired,
      });
      setAttendees(prev => [...prev, created]);
      setNewAttendee({ name: '', role: '', departmentId: '', isRequired: true });
    } catch (addError) {
      showToast(addError instanceof Error ? addError.message : 'تعذر حفظ المشارك.');
    }
  };

  const removeAttendee = async (id: string) => {
    try {
      await onRemoveAttendee(id);
      setAttendees(prev => prev.filter(a => a.id !== id));
    } catch (removeError) {
      showToast(removeError instanceof Error ? removeError.message : 'تعذر حذف المشارك.');
    }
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
                {isSaving ? 'جاري الحفظ...' : 'حفظ المحضر'}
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
                <div className="text-sm font-bold">{room?.name || '—'}</div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/5 rounded-lg">
                <Users className="w-4 h-4 text-blue-400" />
              </div>
              <div>
                <div className="text-[10px] font-black opacity-50 uppercase">المنظم</div>
                <div className="text-sm font-bold">{meeting.organizer || '—'}</div>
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
              { id: 'attachments', label: 'المرفقات', icon: Paperclip },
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
          <div className="max-w-6xl mx-auto space-y-4">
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
                {activeTab === 'attachments' && (
                  <AttachmentPanel
                    entityType="meeting"
                    entityId={meeting.id}
                    canEdit={hasPermission('meetings', 'edit')}
                    title="مرفقات الاجتماع"
                    hint="محاضر، عروض، أو مستندات تُرفق بالاجتماع وتُنزّل بصلاحية عرضه."
                  />
                )}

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
                    removeAgendaItem={removeAgendaItem}
                  />
                )}

                {activeTab === 'actions' && (
                  <MeetingActions
                    actionItems={actionItems}
                    setActionItems={setActionItems}
                    newAction={newAction}
                    setNewAction={setNewAction}
                    addActionItem={addActionItem}
                    removeActionItem={removeActionItem}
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
                    removeAttendee={removeAttendee}
                  />
                )}

                {activeTab === 'details' && (
                  <div className="grid grid-cols-1 gap-8">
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

                  </div>
                )}


              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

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
                      value={editingAction.executingEntityId || ''}
                      onChange={(e) => {
                        const org = orgEntities.find(entity => entity.id === e.target.value);
                        setEditingAction({
                          ...editingAction,
                          executingEntityId: e.target.value,
                          executingEntity: org?.name ?? '',
                          assignee: '',
                          assigneeId: '',
                        });
                      }}
                    >
                      <option value="">اختر الجهة...</option>
                      {orgEntities.map(entity => (
                        <option key={entity.id} value={entity.id}>{entity.name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">المسؤول عن التنفيذ</label>
                    <select 
                      className="w-full bg-slate-50 border-none rounded-2xl text-sm focus:ring-4 focus:ring-blue-100 py-4 font-bold text-slate-900"
                      value={editingAction.assigneeId || ''}
                      onChange={(e) => {
                        const employee = employees.find(item => item.id === e.target.value);
                        setEditingAction({
                          ...editingAction,
                          assigneeId: e.target.value,
                          assignee: employee?.name ?? '',
                        });
                      }}
                      disabled={!editingAction.executingEntityId}
                    >
                      <option value="">اختر الموظف...</option>
                      {employees.map(employee => (
                        <option key={employee.id} value={employee.id}>{employee.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">المسؤول عن المتابعة</label>
                    <select 
                      className="w-full bg-slate-50 border-none rounded-2xl text-sm focus:ring-4 focus:ring-blue-100 py-4 font-bold text-slate-900"
                      value={editingAction.followUpId || ''}
                      onChange={(e) => {
                        const employee = employees.find(item => item.id === e.target.value);
                        setEditingAction({
                          ...editingAction,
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
                {meetingSignatures.map(sig => (
                  <div key={sig.id} className="flex-1 px-4 relative">
                    <div className="text-base font-bold text-slate-900 mb-8">{sig.role}</div>
                    <div className="text-sm font-bold text-slate-600 border-t border-dashed border-slate-400 pt-2 mx-8">
                      {sig.name}
                    </div>
                  </div>
                ))}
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
