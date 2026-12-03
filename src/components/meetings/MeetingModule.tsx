import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import { useAuth } from '../../context/AuthContext';
import { ApiError } from '../../api/client';
import {
  addMeetingActionItem,
  addMeetingAgendaItem,
  addMeetingAttendee,
  createMeeting,
  deleteMeeting,
  loadMeetings,
  removeMeetingActionItem,
  removeMeetingAgendaItem,
  removeMeetingAttendee,
  setMeetingAttendeePresence,
  updateMeeting,
  updateMeetingActionItem,
  useMeetingLookups,
} from '../../api/meetings';
import { 
  Calendar as CalendarIcon, 
  Users, 
  Clock, 
  MapPin, 
  Plus, 
  Search, 
  Filter, 
  ChevronRight, 
  ChevronLeft,
  CheckCircle2,
  AlertCircle,
  FileText,
  PieChart as PieChartIcon,
  Trash2,
  X,
  Save,
  Table as TableIcon,
  ArrowUpDown,
  Eye,
  Check,
  Building,
  Download,
  FileSpreadsheet
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Meeting, MeetingActionItem, MeetingAttendee } from '../../types';

/** Local calendar day (not the UTC one) as YYYY-MM-DD. */
const todayISO = () => new Date().toLocaleDateString('en-CA');
import { useSettings } from '../../context/SettingsContext';
import { exportMeetingToPDF } from '../../utils/meetingExport';
import { MeetingDetail } from './MeetingDetail';
import { 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend,
  LineChart,
  Line
} from 'recharts';

export const MeetingModule: React.FC = () => {
  const {
    facilityName,
    affiliatedEntity,
    departmentName,
    logo,
    meetingActionStatuses,
    meetingPriorityStatuses,
    meetingSignatures
  } = useSettings();
  const { hasPermission, currentUser } = useAuth();
  const { types: meetingTypes, statuses: meetingStatuses, rooms: meetingRooms } = useMeetingLookups();
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'list' | 'table' | 'calendar' | 'dashboard'>('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [sortField, setSortField] = useState<'date' | 'title' | 'statusId' | 'typeId'>('date');
  const [sortAsc, setSortAsc] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [downloadingMeetingId, setDownloadingMeetingId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setIsLoading(true);
    try {
      setMeetings(await loadMeetings());
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof ApiError ? loadError.message : 'تعذر تحميل الاجتماعات.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleInstantExport = async (meetingToExport: Meeting, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setDownloadingMeetingId(meetingToExport.id);
    try {
      await exportMeetingToPDF({
        meeting: meetingToExport,
        minutes: meetingToExport.minutes || '',
        agenda: meetingToExport.agenda || [],
        attendees: meetingToExport.attendees || [],
        actionItems: meetingToExport.actionItems || [],
        approvals: meetingToExport.approvals || {},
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
      showToast(`تم تصدير وتحميل محضر "${meetingToExport.title}" بنجاح بصيغة PDF`);
    } catch (err) {
      console.error('Instant export failed:', err);
      showToast('حدث خطأ أثناء تحميل المحضر. يرجى المحاولة مرة أخرى.');
    } finally {
      setDownloadingMeetingId(null);
    }
  };

  // Export summary report of filtered meetings
  const handleExportSummaryReport = () => {
    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" 
      + ["رقم الاجتماع", "عنوان الاجتماع", "النوع", "الحالة", "التاريخ", "التوقيت", "المنظم", "عدد القرارات"].join(",") + "\n"
      + filteredMeetings.map(m => {
        const type = getType(m.typeId)?.label || m.typeId;
        const status = getStatus(m.statusId)?.label || m.statusId;
        return [
          `"${m.id}"`,
          `"${m.title.replace(/"/g, '""')}"`,
          `"${type}"`,
          `"${status}"`,
          `"${m.date}"`,
          `"${m.startTime} - ${m.endTime}"`,
          `"${m.organizer}"`,
          `"${m.actionItems.length}"`
        ].join(",");
      }).join("\n");

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `تقرير_ملخص_الاجتماعات_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast(`تم تصدير وتحميل تقرير جدول الاجتماعات (${filteredMeetings.length} اجتماع) بنجاح`);
  };

  // Export summary report as PDF using jsPDF
  const handleExportSummaryPDF = () => {
    try {
      const doc = new jsPDF('p', 'mm', 'a4');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text(facilityName || 'تقرير الاجتماعات الشامل', 105, 20, { align: 'center' });
      doc.setFontSize(11);
      doc.text(`تاريخ التقرير: ${new Date().toISOString().split('T')[0]} | إجمالي الاجتماعات: ${filteredMeetings.length}`, 105, 28, { align: 'center' });

      let startY = 38;
      doc.setFontSize(10);

      filteredMeetings.forEach((m, idx) => {
        if (startY > 270) {
          doc.addPage();
          startY = 20;
        }
        const type = getType(m.typeId)?.label || m.typeId;
        const status = getStatus(m.statusId)?.label || m.statusId;

        doc.setFillColor(245, 247, 250);
        doc.rect(15, startY, 180, 16, 'F');
        doc.setFont('helvetica', 'bold');
        doc.text(`${idx + 1}. ${m.title}`, 20, startY + 6);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.text(`التاريخ: ${m.date} | الوقت: ${m.startTime} - ${m.endTime} | الحالة: ${status} | النوع: ${type}`, 20, startY + 12);
        startY += 20;
      });

      doc.save(`تقرير_الاجتماعات_${new Date().toISOString().split('T')[0]}.pdf`);
      showToast(`تم تصدير تقرير الاجتماعات الشامل بصيغة PDF بنجاح`);
    } catch (err) {
      console.error('PDF Summary export failed:', err);
      showToast('حدث خطأ أثناء تصدير التقرير كـ PDF');
    }
  };
  
  // Calendar State
  const [currentMonth, setCurrentMonth] = useState(new Date());

  // New Meeting Form State
  const emptyDraft = (): Partial<Meeting> => ({
    title: '',
    typeId: meetingTypes[0]?.id || '',
    statusId: 'scheduled',
    roomId: meetingRooms[0]?.id || '',
    date: todayISO(),
    startTime: '09:00',
    endTime: '10:00',
  });
  const [newMeeting, setNewMeeting] = useState<Partial<Meeting>>(emptyDraft);

  // The lookup lists arrive asynchronously; fill the empty selects once they do.
  useEffect(() => {
    setNewMeeting(prev => ({
      ...prev,
      typeId: prev.typeId || meetingTypes[0]?.id || '',
      roomId: prev.roomId || meetingRooms[0]?.id || '',
    }));
  }, [meetingTypes, meetingRooms]);

  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  const getStatus = (id: string) => meetingStatuses.find(s => s.id === id);
  const getType = (id: string) => meetingTypes.find(t => t.id === id);
  const getRoom = (id: string) => meetingRooms.find(r => r.id === id);

  const handleAddMeeting = async () => {
    if (!newMeeting.title?.trim()) return;
    if (!newMeeting.typeId || !newMeeting.roomId) {
      showToast('قوائم الأنواع والقاعات لم تُحمّل من الخادم بعد؛ أعد المحاولة.');
      return;
    }
    try {
      await createMeeting({
        title: newMeeting.title.trim(),
        typeId: newMeeting.typeId,
        status: newMeeting.statusId ?? 'scheduled',
        roomId: newMeeting.roomId,
        meetingDate: newMeeting.date ?? todayISO(),
        startTime: newMeeting.startTime ?? '09:00',
        endTime: newMeeting.endTime ?? '10:00',
        organizerEmployeeId: currentUser?.employeeId ?? null,
        orgEntityId: currentUser?.orgId ?? null,
      });
      setIsAddModalOpen(false);
      await reload();
      showToast('تمت جدولة الاجتماع وحفظه في قاعدة البيانات.');
    } catch (addError) {
      showToast(addError instanceof ApiError ? addError.message : 'تعذر حفظ الاجتماع.');
      return;
    }
    setNewMeeting(emptyDraft());
  };

  const handleDeleteMeeting = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm('هل أنت متأكد من حذف هذا الاجتماع؟')) return;
    try {
      await deleteMeeting(id);
      await reload();
      showToast('تم حذف الاجتماع.');
    } catch (deleteError) {
      showToast(deleteError instanceof ApiError ? deleteError.message : 'تعذر حذف الاجتماع.');
    }
  };

  // Calendar Helpers
  const daysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const firstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

  const calendarDays = () => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const totalDays = daysInMonth(year, month);
    const startOffset = firstDayOfMonth(year, month);
    
    const days = [];
    // Previous month days
    for (let i = 0; i < startOffset; i++) {
      days.push({ day: '', current: false });
    }
    // Current month days
    for (let i = 1; i <= totalDays; i++) {
      days.push({ day: i, current: true });
    }
    return days;
  };

  const getMeetingsForDay = (day: number) => {
    const year = currentMonth.getFullYear();
    const month = (currentMonth.getMonth() + 1).toString().padStart(2, '0');
    const d = day.toString().padStart(2, '0');
    const dateStr = `${year}-${month}-${d}`;
    return meetings.filter(m => m.date === dateStr);
  };

  // Dashboard Data
  const typeChartData = meetingTypes.map(t => ({
    name: t.label,
    value: meetings.filter(m => m.typeId === t.id).length,
    color: t.color
  })).filter(d => d.value > 0);

  const statusChartData = meetingStatuses.map(s => ({
    name: s.label,
    value: meetings.filter(m => m.statusId === s.id).length,
    color: s.color
  })).filter(d => d.value > 0);

  // The server already limits rows to the caller's data scope.
  const filteredMeetings = useMemo(() => {
    return meetings.filter(m => {
      const matchesSearch = m.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           m.organizer.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           (m.location && m.location.toLowerCase().includes(searchTerm.toLowerCase()));
      const matchesStatus = statusFilter === 'all' || m.statusId === statusFilter;
      const matchesType = typeFilter === 'all' || m.typeId === typeFilter;
      return matchesSearch && matchesStatus && matchesType;
    }).sort((a, b) => {
      let comparison = 0;
      if (sortField === 'date') {
        const dateA = `${a.date} ${a.startTime}`;
        const dateB = `${b.date} ${b.startTime}`;
        comparison = dateA.localeCompare(dateB);
      } else if (sortField === 'title') {
        comparison = a.title.localeCompare(b.title);
      } else if (sortField === 'statusId') {
        comparison = a.statusId.localeCompare(b.statusId);
      } else if (sortField === 'typeId') {
        comparison = a.typeId.localeCompare(b.typeId);
      }
      return sortAsc ? comparison : -comparison;
    });
  }, [meetings, searchTerm, statusFilter, typeFilter, sortField, sortAsc]);

  if (selectedMeeting) {
    return (
      <MeetingDetail
        meeting={selectedMeeting}
        statuses={meetingStatuses}
        rooms={meetingRooms}
        onBack={() => setSelectedMeeting(null)}
        onUpdate={async (minutes) => {
          if (!selectedMeeting) return;
          // Minutes live on the meeting row; child rows have their own routes.
          await updateMeeting(selectedMeeting.id, { minutes });
          setMeetings(prev => prev.map(m => m.id === selectedMeeting.id ? { ...m, minutes } : m));
          setSelectedMeeting({ ...selectedMeeting, minutes });
        }}
        onAddAgendaItem={async (item) => {
          const created = await addMeetingAgendaItem(selectedMeeting.id, item);
          setSelectedMeeting(prev => prev ? { ...prev, agenda: [...prev.agenda, created] } : prev);
          setMeetings(prev => prev.map(m => m.id === selectedMeeting.id ? { ...m, agenda: [...m.agenda, created] } : m));
          return created;
        }}
        onRemoveAgendaItem={async (id) => {
          await removeMeetingAgendaItem(selectedMeeting.id, id);
          setSelectedMeeting(prev => prev ? { ...prev, agenda: prev.agenda.filter(a => a.id !== id) } : prev);
          setMeetings(prev => prev.map(m => m.id === selectedMeeting.id ? { ...m, agenda: m.agenda.filter(a => a.id !== id) } : m));
        }}
        onAddAttendee={async (attendee) => {
          const created = await addMeetingAttendee(selectedMeeting.id, attendee);
          setSelectedMeeting(prev => prev ? { ...prev, attendees: [...prev.attendees, created] } : prev);
          setMeetings(prev => prev.map(m => m.id === selectedMeeting.id ? { ...m, attendees: [...m.attendees, created] } : m));
          return created;
        }}
        onToggleAttendance={async (attendee) => {
          const saved = await setMeetingAttendeePresence(
            selectedMeeting.id,
            attendee.id,
            !attendee.isPresent,
          );
          const replace = (list: MeetingAttendee[]) => list.map(a => (a.id === saved.id ? saved : a));
          setSelectedMeeting(prev => prev ? { ...prev, attendees: replace(prev.attendees) } : prev);
          setMeetings(prev => prev.map(m => m.id === selectedMeeting.id ? { ...m, attendees: replace(m.attendees) } : m));
          return saved;
        }}
        onRemoveAttendee={async (id) => {
          await removeMeetingAttendee(selectedMeeting.id, id);
          setSelectedMeeting(prev => prev ? { ...prev, attendees: prev.attendees.filter(a => a.id !== id) } : prev);
          setMeetings(prev => prev.map(m => m.id === selectedMeeting.id ? { ...m, attendees: m.attendees.filter(a => a.id !== id) } : m));
        }}
        onAddActionItem={async (action) => {
          const created = await addMeetingActionItem(selectedMeeting.id, {
            taskTitle: action.task,
            assigneeEmployeeId: action.assigneeId ?? null,
            executingOrgEntityId: action.executingEntityId ?? null,
            followUpEmployeeId: action.followUpId ?? null,
            dueDate: action.dueDate,
            actualCompletionDate: action.actualCompletionDate ?? null,
            status: action.status,
            priority: action.priority ?? null,
            progress: action.progress ?? 0,
          });
          setSelectedMeeting(prev => prev ? { ...prev, actionItems: [...prev.actionItems, created] } : prev);
          setMeetings(prev => prev.map(m => m.id === selectedMeeting.id ? { ...m, actionItems: [...m.actionItems, created] } : m));
          return created;
        }}
        onUpdateActionItem={async (action) => {
          const saved = await updateMeetingActionItem(selectedMeeting.id, action.id, {
            taskTitle: action.task,
            assigneeEmployeeId: action.assigneeId ?? null,
            executingOrgEntityId: action.executingEntityId ?? null,
            followUpEmployeeId: action.followUpId ?? null,
            dueDate: action.dueDate,
            actualCompletionDate: action.actualCompletionDate ?? null,
            status: action.status,
            priority: action.priority ?? null,
            progress: action.progress ?? 0,
          });
          const replace = (list: MeetingActionItem[]) => list.map(a => (a.id === saved.id ? saved : a));
          setSelectedMeeting(prev => prev ? { ...prev, actionItems: replace(prev.actionItems) } : prev);
          setMeetings(prev => prev.map(m => m.id === selectedMeeting.id ? { ...m, actionItems: replace(m.actionItems) } : m));
          return saved;
        }}
        onRemoveActionItem={async (id) => {
          await removeMeetingActionItem(selectedMeeting.id, id);
          setSelectedMeeting(prev => prev ? { ...prev, actionItems: prev.actionItems.filter(a => a.id !== id) } : prev);
          setMeetings(prev => prev.map(m => m.id === selectedMeeting.id ? { ...m, actionItems: m.actionItems.filter(a => a.id !== id) } : m));
        }}
        onCreateFollowUp={async (followUp) => {
          const typeId = followUp.typeId || meetingTypes[0]?.id || '';
          const roomId = followUp.roomId || meetingRooms[0]?.id || '';
          if (!typeId || !roomId) {
            showToast('قوائم الأنواع والقاعات لم تُحمّل من الخادم بعد؛ أعد المحاولة.');
            return;
          }
          try {
            const created = await createMeeting({
              title: followUp.title?.trim() || `اجتماع متابعة: ${selectedMeeting.title}`,
              typeId,
              status: 'scheduled',
              roomId,
              meetingDate: followUp.date || todayISO(),
              startTime: followUp.startTime || '09:00',
              endTime: followUp.endTime || '10:00',
              organizerEmployeeId: currentUser?.employeeId ?? null,
              orgEntityId: currentUser?.orgId ?? null,
            });

            // Migrate the carried-over child rows into the new meeting.
            for (const attendee of followUp.attendees ?? []) {
              await addMeetingAttendee(created.id, {
                name: attendee.name,
                role: attendee.role,
                departmentId: attendee.departmentId,
                isRequired: attendee.isRequired,
              });
            }
            for (const item of followUp.agenda ?? []) {
              await addMeetingAgendaItem(created.id, {
                title: item.title,
                duration: item.duration,
                presenter: item.presenter,
              });
            }
            for (const action of followUp.actionItems ?? []) {
              await addMeetingActionItem(created.id, {
                taskTitle: action.task,
                assigneeEmployeeId: action.assigneeId ?? null,
                executingOrgEntityId: action.executingEntityId ?? null,
                followUpEmployeeId: action.followUpId ?? null,
                dueDate: action.dueDate,
                actualCompletionDate: action.actualCompletionDate ?? null,
                status: action.status,
                priority: action.priority ?? null,
                progress: action.progress ?? 0,
              });
            }

            const fresh = await loadMeetings();
            setMeetings(fresh);
            const refreshed = fresh.find((m) => m.id === created.id) ?? created;
            setSelectedMeeting(refreshed);
            showToast('تمت جدولة اجتماع المتابعة وترحيل بياناته.');
          } catch (followUpError) {
            showToast(followUpError instanceof ApiError ? followUpError.message : 'تعذر جدولة اجتماع المتابعة.');
          }
        }}
      />
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-50/50">
      {/* Module Header */}
      <div className="bg-white border-b border-slate-200 p-6 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-black text-slate-900 flex items-center gap-3">
              <div className="p-2 bg-blue-600 text-white rounded-xl">
                <CalendarIcon className="w-6 h-6" />
              </div>
              إدارة الاجتماعات والحوكمة
            </h1>
            <p className="text-sm text-slate-500 mt-1">تنظيم، توثيق، ومتابعة قرارات الاجتماعات الرسمية</p>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button 
                onClick={() => setView('list')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${view === 'list' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                قائمة
              </button>
              <button 
                onClick={() => setView('table')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${view === 'table' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                جدول
              </button>
              <button 
                onClick={() => setView('calendar')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${view === 'calendar' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                تقويم
              </button>
              <button 
                onClick={() => setView('dashboard')}
                className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${view === 'dashboard' ? 'bg-white text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
              >
                تحليلات
              </button>
            </div>
            
            {hasPermission('meetings', 'create') && (
              <button 
                onClick={() => setIsAddModalOpen(true)}
                className="flex items-center gap-2 bg-blue-600 text-white px-5 py-2.5 rounded-xl font-black text-sm shadow-lg shadow-blue-200 hover:bg-blue-700 transition-all active:scale-95"
              >
                <Plus className="w-4 h-4" />
                جدولة اجتماع
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-hidden flex">
        <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
          <div className="max-w-7xl mx-auto space-y-6">
            {error && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                <span>{error}</span>
                <button onClick={() => void reload()} className="font-bold underline">إعادة المحاولة</button>
              </div>
            )}

            {view === 'list' && (
              <>
                {/* Quick Stats */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="flex justify-between items-start mb-4">
                      <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                        <CalendarIcon className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-black text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full">هذا الشهر</span>
                    </div>
                    <div className="text-2xl font-black text-slate-900">{meetings.length}</div>
                    <div className="text-xs text-slate-500 font-bold">إجمالي الاجتماعات</div>
                  </div>
                  
                  <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="flex justify-between items-start mb-4">
                      <div className="p-2 bg-amber-50 text-amber-600 rounded-lg">
                        <Clock className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-black text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">اليوم</span>
                    </div>
                    <div className="text-2xl font-black text-slate-900">
                      {meetings.filter(m => m.date === todayISO()).length}
                    </div>
                    <div className="text-xs text-slate-500 font-bold">اجتماعات اليوم</div>
                  </div>
                  
                  <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="flex justify-between items-start mb-4">
                      <div className="p-2 bg-green-50 text-green-600 rounded-lg">
                        <CheckCircle2 className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-black text-green-600 bg-green-50 px-2 py-0.5 rounded-full">مكتمل</span>
                    </div>
                    <div className="text-2xl font-black text-slate-900">
                      {meetings.filter(m => m.statusId === 'completed').length}
                    </div>
                    <div className="text-xs text-slate-500 font-bold">تم توثيق المحضر</div>
                  </div>
                  
                  <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="flex justify-between items-start mb-4">
                      <div className="p-2 bg-rose-50 text-rose-600 rounded-lg">
                        <AlertCircle className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-black text-rose-600 bg-rose-50 px-2 py-0.5 rounded-full">معلق</span>
                    </div>
                    <div className="text-2xl font-black text-slate-900">
                      {meetings.reduce((acc, m) => acc + m.actionItems.filter(i => i.status !== 'completed').length, 0)}
                    </div>
                    <div className="text-xs text-slate-500 font-bold">توصيات قيد المتابعة</div>
                  </div>
                </div>

                {/* Filters Bar */}
                <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 items-center">
                  <div className="relative flex-1 w-full">
                    <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      type="text" 
                      placeholder="بحث في الاجتماعات، المحاضر، أو القرارات..."
                      className="w-full bg-slate-50 border-none rounded-xl pr-10 text-sm focus:ring-2 focus:ring-blue-500 transition-all"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                    />
                  </div>
                  <div className="flex gap-2 w-full md:w-auto">
                    <select 
                      className="bg-slate-50 border-none rounded-xl text-xs font-bold focus:ring-2 focus:ring-blue-500"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                    >
                      <option value="all">كل الحالات</option>
                      {meetingStatuses.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </select>
                    <select 
                      className="bg-slate-50 border-none rounded-xl text-xs font-bold focus:ring-2 focus:ring-blue-500"
                      value={typeFilter}
                      onChange={(e) => setTypeFilter(e.target.value)}
                    >
                      <option value="all">كل الأنواع</option>
                      {meetingTypes.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                    </select>
                    <button 
                      onClick={() => {
                        setSearchTerm('');
                        setStatusFilter('all');
                        setTypeFilter('all');
                      }}
                      className="p-2.5 bg-slate-100 text-slate-600 rounded-xl hover:bg-slate-200 transition-all"
                    >
                      <Filter className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Meetings Grid */}
                <div className="grid grid-cols-1 gap-4">
                  {filteredMeetings.map((meeting) => {
                    const status = getStatus(meeting.statusId);
                    const type = getType(meeting.typeId);
                    const room = getRoom(meeting.roomId);
                    
                    return (
                      <motion.div 
                        key={meeting.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-blue-200 hover:shadow-md transition-all group cursor-pointer"
                        onClick={() => setSelectedMeeting(meeting)}
                      >
                        <div className="flex flex-col md:flex-row gap-6">
                          {/* Date Block */}
                          <div className="flex md:flex-col items-center justify-center bg-slate-50 rounded-xl p-3 min-w-[80px]">
                            <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">
                              {new Date(meeting.date).toLocaleDateString('en-US', { month: 'short' })}
                            </span>
                            <span className="text-2xl font-black text-slate-900">
                              {new Date(meeting.date).getDate()}
                            </span>
                            <span className="text-[10px] font-bold text-slate-500">
                              {new Date(meeting.date).getFullYear()}
                            </span>
                          </div>
                          
                          {/* Info Block */}
                          <div className="flex-1 space-y-3">
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <span 
                                  className="text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest text-white"
                                  style={{ backgroundColor: type?.color || '#ccc' }}
                                >
                                  {type?.label}
                                </span>
                                <span 
                                  className="text-[9px] font-black px-2 py-0.5 rounded-full uppercase tracking-widest"
                                  style={{ backgroundColor: `${status?.color}20`, color: status?.color }}
                                >
                                  {status?.label}
                                </span>
                              </div>
                              <button 
                                onClick={(e) => handleDeleteMeeting(meeting.id, e)}
                                className="p-1 text-slate-400 hover:text-rose-500 transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                            
                            <h3 className="text-lg font-black text-slate-900 group-hover:text-blue-600 transition-colors">
                              {meeting.title}
                            </h3>
                            
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                              <div className="flex items-center gap-2 text-slate-500">
                                <Clock className="w-4 h-4" />
                                <span className="text-xs font-bold">{meeting.startTime} - {meeting.endTime}</span>
                              </div>
                              <div className="flex items-center gap-2 text-slate-500">
                                <MapPin className="w-4 h-4" />
                                <span className="text-xs font-bold">{room?.name}</span>
                              </div>
                              <div className="flex items-center gap-2 text-slate-500">
                                <Users className="w-4 h-4" />
                                <span className="text-xs font-bold">{meeting.attendees.length} مشاركين</span>
                              </div>
                            </div>
                          </div>
                          
                          {/* Actions/Progress */}
                          <div className="flex flex-row md:flex-col items-center justify-center border-t md:border-t-0 md:border-r border-slate-100 pt-4 md:pt-0 md:pr-6 gap-3">
                            <div className="text-center">
                              <div className="text-[10px] font-black text-slate-400 mb-0.5 uppercase tracking-wider">التكليفات</div>
                              <div className="text-base font-black text-slate-900">
                                {meeting.actionItems.filter(i => i.status === 'completed').length}/{meeting.actionItems.length}
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                              <button
                                onClick={(e) => handleInstantExport(meeting, e)}
                                disabled={downloadingMeetingId === meeting.id}
                                className="p-2 bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-600 rounded-lg transition-all"
                                title="تصدير وتحميل المحضر كـ PDF فوراً"
                              >
                                {downloadingMeetingId === meeting.id ? (
                                  <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                                ) : (
                                  <Download className="w-4 h-4" />
                                )}
                              </button>
                              <button 
                                onClick={() => setSelectedMeeting(meeting)}
                                className="p-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-600 hover:text-white transition-all"
                                title="عرض المحضر الكامل"
                              >
                                <ChevronRight className="w-5 h-5 ltr:rotate-0 rtl:rotate-180" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}

                  {filteredMeetings.length === 0 && (
                    <div className="text-center py-20 bg-white border border-slate-200 rounded-2xl">
                      <div className="w-16 h-16 bg-slate-50 text-slate-300 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Search className="w-8 h-8" />
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">{isLoading ? 'جارٍ تحميل الاجتماعات من الخادم…' : 'لا يوجد اجتماعات'}</h3>
                      <p className="text-sm text-slate-500">{isLoading ? 'يتم جلب البيانات من PostgreSQL' : 'لم يتم العثور على أي اجتماعات تطابق بحثك'}</p>
                    </div>
                  )}
                </div>
              </>
            )}

            {view === 'table' && (
              <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
                <div className="p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4 bg-slate-50/50">
                  <div>
                    <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <TableIcon className="w-5 h-5 text-blue-600" />
                      جدول بيانات الاجتماعات المنعقدة والمجدولة
                    </h2>
                    <p className="text-xs text-slate-500 font-bold mt-0.5">
                      عرض تصنيفي وجدولي لجميع الاجتماعات مع خيارات الفرز والوصول السريع
                    </p>
                  </div>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={handleExportSummaryPDF}
                        className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-black transition-all shadow-xs"
                        title="تصدير جدول الاجتماعات كملف PDF"
                      >
                        <FileText className="w-4 h-4 text-blue-600" />
                        تصدير PDF
                      </button>
                      <button
                        onClick={handleExportSummaryReport}
                        className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-black transition-all shadow-xs"
                        title="تصدير جدول الاجتماعات كملف CSV/Excel"
                      >
                        <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                        تصدير التقرير (Excel/CSV)
                      </button>
                      <div className="text-xs font-bold text-slate-500 bg-white px-3 py-2 rounded-xl border border-slate-200 shadow-sm">
                        إجمالي النتائج: <span className="text-blue-600 font-black">{filteredMeetings.length}</span> اجتماع
                      </div>
                    </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-black text-slate-600 uppercase tracking-wider">
                        <th 
                          onClick={() => {
                            if (sortField === 'title') setSortAsc(!sortAsc);
                            else { setSortField('title'); setSortAsc(true); }
                          }}
                          className="p-4 cursor-pointer hover:bg-slate-100/80 transition-colors"
                        >
                          <div className="flex items-center gap-1.5">
                            <span>عنوان الاجتماع</span>
                            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                          </div>
                        </th>
                        <th 
                          onClick={() => {
                            if (sortField === 'typeId') setSortAsc(!sortAsc);
                            else { setSortField('typeId'); setSortAsc(true); }
                          }}
                          className="p-4 cursor-pointer hover:bg-slate-100/80 transition-colors"
                        >
                          <div className="flex items-center gap-1.5">
                            <span>النوع / التصنيف</span>
                            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                          </div>
                        </th>
                        <th 
                          onClick={() => {
                            if (sortField === 'date') setSortAsc(!sortAsc);
                            else { setSortField('date'); setSortAsc(false); }
                          }}
                          className="p-4 cursor-pointer hover:bg-slate-100/80 transition-colors"
                        >
                          <div className="flex items-center gap-1.5">
                            <span>التاريخ والتوقيت</span>
                            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                          </div>
                        </th>
                        <th className="p-4">الموقع / القاعة</th>
                        <th className="p-4">المنسق / المسؤول</th>
                        <th 
                          onClick={() => {
                            if (sortField === 'statusId') setSortAsc(!sortAsc);
                            else { setSortField('statusId'); setSortAsc(true); }
                          }}
                          className="p-4 cursor-pointer hover:bg-slate-100/80 transition-colors"
                        >
                          <div className="flex items-center gap-1.5">
                            <span>الحالة</span>
                            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                          </div>
                        </th>
                        <th className="p-4 text-center">الحضور</th>
                        <th className="p-4 text-center">القرارات والتكليفات</th>
                        <th className="p-4 text-center">الإجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {filteredMeetings.map((meeting) => {
                        const type = meetingTypes.find(t => t.id === meeting.typeId);
                        const status = meetingStatuses.find(s => s.id === meeting.statusId);
                        const completedActions = meeting.actionItems.filter(i => i.status === 'completed').length;
                        const totalActions = meeting.actionItems.length;

                        return (
                          <tr 
                            key={meeting.id}
                            onClick={() => setSelectedMeeting(meeting)}
                            className="hover:bg-blue-50/40 transition-colors cursor-pointer group"
                          >
                            <td className="p-4 font-bold text-slate-900">
                              <div className="flex items-center gap-2.5">
                                <div className="p-2 rounded-lg bg-blue-50 text-blue-600 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                                  <FileText className="w-4 h-4" />
                                </div>
                                <div>
                                  <div className="text-sm font-bold text-slate-900 group-hover:text-blue-600 transition-colors">
                                    {meeting.title}
                                  </div>
                                  <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                                    ID: {meeting.id}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="p-4">
                              <span 
                                className="px-2.5 py-1 rounded-full text-[11px] font-black inline-flex items-center gap-1 border"
                                style={{ 
                                  backgroundColor: `${type?.color || '#3b82f6'}15`, 
                                  color: type?.color || '#3b82f6',
                                  borderColor: `${type?.color || '#3b82f6'}30`
                                }}
                              >
                                {type?.label || meeting.typeId}
                              </span>
                            </td>

                            <td className="p-4 text-slate-700 font-semibold">
                              <div className="flex items-center gap-1.5">
                                <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
                                <span>{meeting.date}</span>
                              </div>
                              <div className="flex items-center gap-1.5 text-[11px] text-slate-400 mt-1 font-mono">
                                <Clock className="w-3 h-3" />
                                <span>{meeting.startTime} - {meeting.endTime}</span>
                              </div>
                            </td>

                            <td className="p-4 text-slate-600 font-medium">
                              <div className="flex items-center gap-1.5">
                                <Building className="w-3.5 h-3.5 text-slate-400" />
                                <span>{meeting.location || 'قاعة الاجتماعات الرئيسية'}</span>
                              </div>
                            </td>

                            <td className="p-4 text-slate-800 font-bold">
                              {meeting.organizer}
                            </td>

                            <td className="p-4">
                              <span 
                                className="px-2.5 py-1 rounded-full text-[11px] font-black inline-flex items-center gap-1.5 border shadow-2xs"
                                style={{ 
                                  backgroundColor: `${status?.color || '#64748b'}15`, 
                                  color: status?.color || '#64748b',
                                  borderColor: `${status?.color || '#64748b'}30`
                                }}
                              >
                                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: status?.color || '#64748b' }} />
                                {status?.label || meeting.statusId}
                              </span>
                            </td>

                            <td className="p-4 text-center">
                              <div className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg text-xs font-bold">
                                <Users className="w-3.5 h-3.5 text-slate-400" />
                                <span>{meeting.attendees?.length || 0}</span>
                              </div>
                            </td>

                            <td className="p-4 text-center">
                              {totalActions > 0 ? (
                                <div className="inline-flex flex-col items-center">
                                  <div className="flex items-center gap-1 text-xs font-bold text-slate-700">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                                    <span>{completedActions}/{totalActions}</span>
                                  </div>
                                  <div className="w-16 bg-slate-200 h-1.5 rounded-full mt-1 overflow-hidden">
                                    <div 
                                      className="bg-emerald-500 h-full rounded-full transition-all"
                                      style={{ width: `${(completedActions / totalActions) * 100}%` }}
                                    />
                                  </div>
                                </div>
                              ) : (
                                <span className="text-slate-300 font-bold text-[11px]">-</span>
                              )}
                            </td>

                            <td className="p-4 text-center" onClick={(e) => e.stopPropagation()}>
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  onClick={(e) => handleInstantExport(meeting, e)}
                                  disabled={downloadingMeetingId === meeting.id}
                                  className="p-1.5 text-slate-600 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                  title="تصدير وتحميل المحضر كـ PDF فوراً"
                                >
                                  {downloadingMeetingId === meeting.id ? (
                                    <div className="w-3.5 h-3.5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                                  ) : (
                                    <Download className="w-4 h-4" />
                                  )}
                                </button>
                                <button
                                  onClick={() => setSelectedMeeting(meeting)}
                                  className="p-1.5 text-blue-600 hover:bg-blue-100 rounded-lg transition-colors"
                                  title="عرض التفاصيل والمحضر"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => {
                                    if (confirm('هل أنت متأكد من حذف هذا الاجتماع؟')) {
                                      setMeetings(prev => prev.filter(m => m.id !== meeting.id));
                                    }
                                  }}
                                  className="p-1.5 text-rose-500 hover:bg-rose-100 rounded-lg transition-colors"
                                  title="حذف"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {filteredMeetings.length === 0 && (
                  <div className="text-center py-16 bg-white">
                    <TableIcon className="w-10 h-10 text-slate-300 mx-auto mb-3" />
                    <h3 className="text-base font-bold text-slate-800">لا توجد بيانات تطابق الفلترة</h3>
                    <p className="text-xs text-slate-400 font-bold mt-1">يرجى تعديل معايير البحث أو الفلاتر بالأعلى</p>
                  </div>
                )}
              </div>
            )}

            {view === 'calendar' && (
              <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-xl">
                {/* Calendar Header */}
                <div className="bg-slate-900 p-6 flex items-center justify-between text-white">
                  <div className="flex items-center gap-4">
                    <button 
                      onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1))}
                      className="p-2 hover:bg-white/10 rounded-full transition-all"
                    >
                      <ChevronRight className="w-5 h-5 ltr:rotate-180 rtl:rotate-0" />
                    </button>
                    <h2 className="text-xl font-black capitalize">
                      {currentMonth.toLocaleDateString('ar-EG', { month: 'long', year: 'numeric' })}
                    </h2>
                    <button 
                      onClick={() => setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1))}
                      className="p-2 hover:bg-white/10 rounded-full transition-all"
                    >
                      <ChevronLeft className="w-5 h-5 ltr:rotate-180 rtl:rotate-0" />
                    </button>
                  </div>
                  <button 
                    onClick={() => setCurrentMonth(new Date())}
                    className="px-4 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-black transition-all"
                  >
                    اليوم
                  </button>
                </div>
                
                {/* Calendar Grid */}
                <div className="grid grid-cols-7 border-b border-slate-200">
                  {['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'].map(day => (
                    <div key={day} className="p-4 text-center text-[10px] font-black text-slate-400 uppercase bg-slate-50/50 border-x first:border-r-0 last:border-l-0 border-slate-100">
                      {day}
                    </div>
                  ))}
                </div>
                
                <div className="grid grid-cols-7 auto-rows-[140px]">
                  {calendarDays().map((dayObj, idx) => {
                    const dayMeetings = dayObj.day ? getMeetingsForDay(dayObj.day as number) : [];
                    return (
                      <div 
                        key={idx} 
                        className={`border border-slate-100 p-2 transition-all ${dayObj.current ? 'bg-white hover:bg-slate-50/50' : 'bg-slate-50/20'}`}
                      >
                        {dayObj.day && (
                          <>
                            <div className="text-xs font-bold text-slate-400 mb-2">{dayObj.day}</div>
                            <div className="space-y-1">
                              {dayMeetings.map(m => (
                                <div 
                                  key={m.id}
                                  onClick={() => setSelectedMeeting(m)}
                                  className="p-1 px-2 text-[10px] font-bold text-white rounded bg-blue-600 truncate cursor-pointer hover:bg-blue-700 transition-all shadow-sm"
                                  title={m.title}
                                >
                                  {m.startTime} {m.title}
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {view === 'dashboard' && (
              <div className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                  {/* KPI Cards */}
                  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="text-[10px] font-black text-slate-400 uppercase mb-1">إجمالي الاجتماعات</div>
                    <div className="text-3xl font-black text-slate-900">{meetings.length}</div>
                  </div>
                  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="text-[10px] font-black text-slate-400 uppercase mb-1">اجتماعات مكتملة</div>
                    <div className="text-3xl font-black text-green-600">
                      {meetings.filter(m => m.statusId === 'completed').length}
                    </div>
                  </div>
                  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="text-[10px] font-black text-slate-400 uppercase mb-1">قرارات متأخرة</div>
                    <div className="text-3xl font-black text-rose-600">
                      {meetings.reduce((acc, m) => acc + m.actionItems.filter(i => i.status !== 'completed' && new Date(i.dueDate) < new Date()).length, 0)}
                    </div>
                  </div>
                  <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                    <div className="text-[10px] font-black text-slate-400 uppercase mb-1">نسبة الإنجاز العامة</div>
                    <div className="text-3xl font-black text-blue-600">
                      {Math.round(
                        (meetings.reduce((acc, m) => acc + m.actionItems.filter(i => i.status === 'completed').length, 0) /
                        (meetings.reduce((acc, m) => acc + m.actionItems.length, 0) || 1)) * 100
                      )}%
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Type Distribution */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                    <h3 className="text-lg font-black text-slate-900 mb-6 flex items-center gap-2">
                      <PieChartIcon className="w-5 h-5 text-blue-600" />
                      توزيع أنواع الاجتماعات
                    </h3>
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={typeChartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={60}
                            outerRadius={80}
                            paddingAngle={5}
                            dataKey="value"
                          >
                            {typeChartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                          <Legend verticalAlign="bottom" height={36}/>
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Status Distribution */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                    <h3 className="text-lg font-black text-slate-900 mb-6 flex items-center gap-2">
                      <CheckCircle2 className="w-5 h-5 text-green-600" />
                      حالات انعقاد الاجتماعات
                    </h3>
                    <div className="h-72">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={statusChartData}>
                          <XAxis dataKey="name" fontSize={10} fontWeight="bold" />
                          <YAxis />
                          <Tooltip />
                          <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                            {statusChartData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* Efficiency Chart */}
                <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                  <h3 className="text-lg font-black text-slate-900 mb-6 flex items-center gap-2">
                    <FileText className="w-5 h-5 text-amber-600" />
                    مؤشر أداء الحوكمة (معدل إنجاز القرارات)
                  </h3>
                  <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={[
                        { name: 'يناير', rate: 65 },
                        { name: 'فبراير', rate: 72 },
                        { name: 'مارس', rate: 68 },
                        { name: 'أبريل', rate: 85 },
                        { name: 'مايو', rate: 78 }
                      ]}>
                        <XAxis dataKey="name" fontSize={10} fontWeight="bold" />
                        <YAxis />
                        <Tooltip />
                        <Line type="monotone" dataKey="rate" stroke="#3b82f6" strokeWidth={3} dot={{ r: 6 }} activeDot={{ r: 8 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Side Panel - Upcoming/Calendar Preview */}
        <div className="hidden lg:block w-80 bg-white border-l border-slate-200 overflow-y-auto p-6 custom-scrollbar">
          <div className="space-y-8">
            <div>
              <h3 className="text-sm font-black text-slate-900 mb-4 flex items-center gap-2">
                <Clock className="w-4 h-4 text-blue-600" />
                اجتماعات اليوم
              </h3>
              <div className="space-y-4">
                {meetings.filter(m => m.date === todayISO()).map(m => (
                  <div key={m.id} className="relative pl-4 border-l-2 border-blue-500 cursor-pointer hover:bg-slate-50 p-2 rounded-r-lg transition-all" onClick={() => setSelectedMeeting(m)}>
                    <div className="text-xs font-black text-blue-600">{m.startTime}</div>
                    <div className="text-sm font-bold text-slate-900 line-clamp-1">{m.title}</div>
                    <div className="text-[10px] text-slate-500">{getRoom(m.roomId)?.name}</div>
                  </div>
                ))}
                {meetings.filter(m => m.date === todayISO()).length === 0 && (
                  <div className="text-[10px] font-bold text-slate-400 text-center py-4 bg-slate-50 rounded-xl">لا توجد اجتماعات مجدولة اليوم</div>
                )}
              </div>
            </div>

            <div className="bg-slate-900 rounded-2xl p-5 text-white">
              <h3 className="text-sm font-black mb-4">كفاءة الحوكمة</h3>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-[10px] font-black mb-1">
                    <span className="uppercase opacity-60">Meeting Minutes Index</span>
                    <span>{Math.round((meetings.filter(m => m.statusId === 'completed').length / (meetings.length || 1)) * 100)}%</span>
                  </div>
                  <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-blue-500 transition-all duration-1000" 
                      style={{ width: `${(meetings.filter(m => m.statusId === 'completed').length / (meetings.length || 1)) * 100}%` }}
                    ></div>
                  </div>
                </div>
                <div>
                  <div className="flex justify-between text-[10px] font-black mb-1">
                    <span className="uppercase opacity-60">Action Implementation</span>
                    <span>78%</span>
                  </div>
                  <div className="h-1.5 bg-white/10 rounded-full overflow-hidden">
                    <div className="h-full bg-green-500 w-[78%]"></div>
                  </div>
                </div>
              </div>
              <button className="w-full mt-6 py-2.5 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 border border-white/10">
                <FileText className="w-4 h-4" />
                تقارير الحوكمة
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Add Meeting Modal */}
      <AnimatePresence>
        {isAddModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddModalOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="bg-slate-900 p-6 text-white flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-black">جدولة اجتماع جديد</h2>
                  <p className="text-xs text-white/50 font-bold mt-1">أدخل تفاصيل الاجتماع المراد تنظيمه</p>
                </div>
                <button onClick={() => setIsAddModalOpen(false)} className="p-2 hover:bg-white/10 rounded-full transition-all">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-8 space-y-6">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-slate-400 uppercase">عنوان الاجتماع</label>
                  <input 
                    type="text" 
                    className="w-full bg-slate-50 border-none rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500 h-12 px-4"
                    placeholder="اكتب عنواناً واضحاً للاجتماع..."
                    value={newMeeting.title}
                    onChange={(e) => setNewMeeting({...newMeeting, title: e.target.value})}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase">نوع الاجتماع</label>
                    <select 
                      className="w-full bg-slate-50 border-none rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500 h-12 px-4"
                      value={newMeeting.typeId}
                      onChange={(e) => setNewMeeting({...newMeeting, typeId: e.target.value})}
                    >
                      {meetingTypes.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase">القاعة / المكان</label>
                    <select 
                      className="w-full bg-slate-50 border-none rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500 h-12 px-4"
                      value={newMeeting.roomId}
                      onChange={(e) => setNewMeeting({...newMeeting, roomId: e.target.value})}
                    >
                      {meetingRooms.map(r => <option key={r.id} value={r.id}>{r.name} ({r.location})</option>)}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase">التاريخ</label>
                    <input 
                      type="date" 
                      className="w-full bg-slate-50 border-none rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500 h-12 px-4"
                      value={newMeeting.date}
                      onChange={(e) => setNewMeeting({...newMeeting, date: e.target.value})}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase">وقت البدء</label>
                    <input 
                      type="time" 
                      className="w-full bg-slate-50 border-none rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500 h-12 px-4"
                      value={newMeeting.startTime}
                      onChange={(e) => setNewMeeting({...newMeeting, startTime: e.target.value})}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-black text-slate-400 uppercase">وقت الانتهاء</label>
                    <input 
                      type="time" 
                      className="w-full bg-slate-50 border-none rounded-xl text-sm font-bold focus:ring-2 focus:ring-blue-500 h-12 px-4"
                      value={newMeeting.endTime}
                      onChange={(e) => setNewMeeting({...newMeeting, endTime: e.target.value})}
                    />
                  </div>
                </div>

                <div className="pt-4 flex gap-3">
                  <button 
                    onClick={handleAddMeeting}
                    className="flex-1 bg-blue-600 text-white py-4 rounded-2xl font-black text-sm shadow-xl shadow-blue-200 hover:bg-blue-700 transition-all flex items-center justify-center gap-2"
                  >
                    <Save className="w-5 h-5" />
                    تأكيد الجدول وحفظ
                  </button>
                  <button 
                    onClick={() => setIsAddModalOpen(false)}
                    className="px-8 bg-slate-100 text-slate-600 py-4 rounded-2xl font-black text-sm hover:bg-slate-200 transition-all"
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Floating Toast Notification */}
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

