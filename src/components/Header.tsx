import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { 
  Bell, 
  Search, 
  Settings, 
  X, 
  CheckSquare, 
  Users, 
  AlertTriangle, 
  Calendar, 
  FileText, 
  Building2, 
  Archive,
  ChevronLeft,
  Activity,
  Network,
  Mail,
  FolderKanban,
  LineChart,
  ShieldAlert,
  BriefcaseMedical,
  Stethoscope,
  BarChart3,
  BrainCircuit,
  LogOut,
  RefreshCw
} from 'lucide-react';
import { ModuleId } from '../types';
import { useTasks } from '../context/TaskContext';
import { useArchive } from '../context/ArchiveContext';
import { EMPTY_SEARCH_INDEX, SearchIndex, loadSearchIndex } from '../api/search';
import {
  AppNotification,
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notifications';

const RISK_LEVEL_LABELS: Record<string, string> = {
  low: 'منخفض',
  medium: 'متوسط',
  high: 'مرتفع',
  critical: 'حرج',
};

interface HeaderProps {
  moduleName: string;
  onNavigate: (id: ModuleId) => void;
}

interface SearchResultItem {
  id: string;
  title: string;
  subtitle?: string;
  module: ModuleId;
  category: string;
  icon: React.ReactNode;
  isSection?: boolean;
}

interface AppSection {
  id: ModuleId;
  title: string;
  description: string;
  keywords: string[];
  icon: React.ReactNode;
}

const APP_SECTIONS: AppSection[] = [
  { 
    id: 'command_center', 
    title: 'مركز القيادة والتحكم', 
    description: 'لوحة المؤشرات والقيادة الرئيسية والإحصائيات اللحظية',
    keywords: ['مركز القيادة', 'لوحة التحكم', 'القيادة', 'الرئيسية', 'احصائيات', 'مؤشرات', 'kpi'],
    icon: <Activity className="w-4 h-4 text-primary-600" />
  },
  { 
    id: 'departments', 
    title: 'الهيكل التنظيمي والأقسام', 
    description: 'إدارة الأقسام والإدارات والوحدات الإدارية والجامعية',
    keywords: ['الهيكل التنظيمي', 'الأقسام', 'الإدارات', 'الهيكل', 'الوحدات', 'قسم'],
    icon: <Network className="w-4 h-4 text-emerald-600" />
  },
  { 
    id: 'tasks', 
    title: 'إدارة المهام والتكليفات', 
    description: 'متابعة وإسناد المهام والتكليفات الإدارية والتشغيلية',
    keywords: ['إدارة المهام', 'المهام', 'المهمات', 'التكليفات', 'مهام', 'تكليف', 'مهمة'],
    icon: <CheckSquare className="w-4 h-4 text-blue-600" />
  },
  { 
    id: 'correspondence', 
    title: 'إدارة المراسلات والمعاملات', 
    description: 'تتبع المراسلات الصادرة والواردة والمعاملات الإدارية',
    keywords: ['المراسلات', 'الخطابات', 'المعاملات', 'خطابات', 'مراسلة', 'صادر', 'وارد'],
    icon: <Mail className="w-4 h-4 text-indigo-600" />
  },
  { 
    id: 'meetings', 
    title: 'إدارة الاجتماعات والمحاضر', 
    description: 'جدولة الاجتماعات وتوثيق المحاضر وقاعات الاجتماعات',
    keywords: ['الاجتماعات', 'المحاضر', 'اجتماع', 'محضر', 'قاعات', 'اجتماعات'],
    icon: <Calendar className="w-4 h-4 text-purple-600" />
  },
  { 
    id: 'committees', 
    title: 'إدارة اللجان والمجالس', 
    description: 'إدارة وتشكيل اللجان الدائمة والمؤقتة والمجالس',
    keywords: ['اللجان', 'المجالس', 'لجنة', 'مجلس', 'لجان'],
    icon: <Users className="w-4 h-4 text-amber-600" />
  },
  { 
    id: 'projects', 
    title: 'إدارة المشاريع التشغيلية', 
    description: 'تتبع خطط ومراحل المشاريع والمبادرات المستهدفة',
    keywords: ['المشاريع', 'مشروع', 'مبادرات', 'خطة', 'مشاريع'],
    icon: <FolderKanban className="w-4 h-4 text-teal-600" />
  },
  { 
    id: 'employees', 
    title: 'إدارة الموظفين والكوادر', 
    description: 'سجل بيانات الموظفين، التقييمات، والملفات الوظيفية',
    keywords: ['إدارة الموظفين', 'الموظفين', 'الموظف', 'الكوادر', 'سجل الموظفين', 'موظف', 'موظفين'],
    icon: <Users className="w-4 h-4 text-emerald-600" />
  },
  { 
    id: 'quality', 
    title: 'إدارة الجودة ومؤشرات الأداء', 
    description: 'متابعة معايير الجودة ومؤشرات الأداء ورصد السجلات',
    keywords: ['الجودة', 'مؤشرات', 'الأداء', 'اعتماد', 'جودة', 'مؤشر', 'كاي بي اي'],
    icon: <LineChart className="w-4 h-4 text-cyan-600" />
  },
  { 
    id: 'safety', 
    title: 'إدارة سلامة المرضى (OVR)', 
    description: 'تسجيل ومتابعة تقارير الأحداث العارضة ومعايير السلامة',
    keywords: ['سلامة المرضى', 'السلامة', 'الأحداث العارضة', 'ovr', 'سلامة', 'أحداث'],
    icon: <ShieldAlert className="w-4 h-4 text-rose-600" />
  },
  { 
    id: 'risks', 
    title: 'إدارة المخاطر والتقييم', 
    description: 'سجل وتقييم المخاطر واستراتيجيات المعالجة والخطط',
    keywords: ['إدارة المخاطر', 'المخاطر', 'مخاطر', 'سجل المخاطر', 'خطر', 'تقييم المخاطر'],
    icon: <AlertTriangle className="w-4 h-4 text-orange-600" />
  },
  { 
    id: 'documents', 
    title: 'الوثائق والسياسات والأدلة', 
    description: 'مكتبة السياسات التنظيمية والوثائق والأدلة الإجرائية',
    keywords: ['الوثائق', 'السياسات', 'الأدلة', 'وثيقة', 'سياسة', 'أدلة'],
    icon: <FileText className="w-4 h-4 text-sky-600" />
  },
  { 
    id: 'hr', 
    title: 'الموارد البشرية السريرية', 
    description: 'إدارة الامتيازات والتخصصات السريرية والكوادر الطبية',
    keywords: ['الموارد البشرية', 'hr', 'امتيازات', 'موارد بشرية', 'طبي'],
    icon: <BriefcaseMedical className="w-4 h-4 text-violet-600" />
  },
  { 
    id: 'clinical', 
    title: 'الإدارة السريرية والخدمات', 
    description: 'متابعة الخدمات والتخصصات الطبية والسريرية',
    keywords: ['الإدارة السريرية', 'سريري', 'طبية', 'خدمات سريرية'],
    icon: <Stethoscope className="w-4 h-4 text-red-600" />
  },
  { 
    id: 'reports', 
    title: 'التقارير الذكية والإحصائيات', 
    description: 'توليد واستعراض التقارير الشاملة والإحصائيات',
    keywords: ['التقارير', 'التقارير الذكية', 'تقرير', 'إحصائيات', 'تقارير'],
    icon: <BarChart3 className="w-4 h-4 text-blue-600" />
  },
  { 
    id: 'ai', 
    title: 'المساعد الذكي (الذكاء الاصطناعي)', 
    description: 'مساعد ذكي للتحليل والصياغة والاستشارات الإدارية',
    keywords: ['المساعد الذكي', 'الذكاء الاصطناعي', 'ai', 'مساعد', 'ذكاء'],
    icon: <BrainCircuit className="w-4 h-4 text-fuchsia-600" />
  },
  { 
    id: 'archive', 
    title: 'الأرشيف الرقمي العام', 
    description: 'أرشيف واسترجاع المستندات والخطابات المؤرشفة',
    keywords: ['الأرشيف', 'الأرشيف الرقمي', 'أرشيف', 'المستندات', 'مؤرشف'],
    icon: <Archive className="w-4 h-4 text-amber-700" />
  },
  { 
    id: 'system_settings', 
    title: 'إعدادات النظام والتهيئة', 
    description: 'تخصيص الخيارات وإعدادات المنشأة والقوائم المرجعية',
    keywords: ['إعدادات النظام', 'الإعدادات', 'اعدادات', 'تهيئة', 'إعدادات'],
    icon: <Settings className="w-4 h-4 text-slate-600" />
  }
];

type NotificationCategory = 'tasks' | 'correspondence' | 'risks' | 'system';

const NOTIF_CATEGORY_META: Record<
  NotificationCategory,
  { label: string; badgeBg: string; icon: React.ReactNode }
> = {
  tasks: {
    label: 'المهام',
    badgeBg: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: <CheckSquare className="w-3.5 h-3.5 text-blue-600" />,
  },
  correspondence: {
    label: 'المراسلات',
    badgeBg: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: <Mail className="w-3.5 h-3.5 text-amber-600" />,
  },
  risks: {
    label: 'المخاطر',
    badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
    icon: <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />,
  },
  system: {
    label: 'النظام',
    badgeBg: 'bg-purple-50 text-purple-700 border-purple-200',
    icon: <ShieldAlert className="w-3.5 h-3.5 text-purple-600" />,
  },
};

/** Alerts point at a module id; anything unknown is treated as a system notice. */
function notificationCategory(module: string | null): NotificationCategory {
  return module === 'tasks' || module === 'correspondence' || module === 'risks' ? module : 'system';
}

function notificationTime(iso: string): string {
  const created = new Date(iso).getTime();
  if (!Number.isFinite(created)) return '';
  const minutes = Math.floor((Date.now() - created) / 60000);
  if (minutes < 1) return 'الآن';
  if (minutes < 60) return `منذ ${minutes} دقيقة`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `منذ ${hours} ساعة`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `منذ ${days} يوماً`;
  return new Date(iso).toLocaleDateString('ar-SA-u-ca-gregory', { day: 'numeric', month: 'short', year: 'numeric' });
}

export const Header: React.FC<HeaderProps> = ({ moduleName, onNavigate }) => {
  const { currentUser, logout } = useAuth();
  const now = new Date();
  const gregorianDate = now.toLocaleDateString('ar-SA-u-ca-gregory', { day: 'numeric', month: 'long', year: 'numeric' });
  const hijriDate = now.toLocaleDateString('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' });

  const [searchQuery, setSearchQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const notifContainerRef = useRef<HTMLDivElement>(null);

  const [activeNotifCategory, setActiveNotifCategory] = useState<'all' | 'tasks' | 'correspondence' | 'risks' | 'system'>('all');

  // Alerts come from GET /notifications: the API already returns only this
  // user's rows, so nothing here filters by recipient.
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isNotifLoading, setIsNotifLoading] = useState(false);
  const [notifError, setNotifError] = useState<string | null>(null);

  const loadNotifications = React.useCallback(() => {
    if (!currentUser) return;
    setIsNotifLoading(true);
    fetchNotifications()
      .then((data) => {
        setNotifications(data.items ?? []);
        setUnreadCount(data.unreadCount ?? 0);
        setNotifError(null);
      })
      .catch((error) => {
        console.error('Failed to load notifications', error);
        setNotifError('تعذّر تحميل التنبيهات من الخادم.');
      })
      .finally(() => setIsNotifLoading(false));
  }, [currentUser]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const toggleNotifications = () => {
    const opening = !isNotifOpen;
    setIsNotifOpen(opening);
    if (opening) loadNotifications();
  };

  const openNotification = (notif: AppNotification) => {
    if (!notif.isRead) {
      setNotifications((prev) => prev.map((item) => (item.id === notif.id ? { ...item, isRead: true } : item)));
      setUnreadCount((count) => Math.max(0, count - 1));
      // A failed acknowledgement reloads, so the badge never claims a lie.
      void markNotificationRead(notif.id).catch((error) => {
        console.error('Failed to mark notification read', error);
        loadNotifications();
      });
    }
    const category = notificationCategory(notif.module);
    if (category !== 'system') onNavigate(category);
    setIsNotifOpen(false);
  };

  const markAllRead = () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
    setUnreadCount(0);
    void markAllNotificationsRead().catch((error) => {
      console.error('Failed to mark all notifications read', error);
      loadNotifications();
    });
  };

  const notificationTabs = [
    { id: 'all' as const, label: 'الكل', count: notifications.length },
    ...(['tasks', 'correspondence', 'risks', 'system'] as const).map((category) => ({
      id: category,
      label: NOTIF_CATEGORY_META[category].label,
      count: notifications.filter((notif) => notificationCategory(notif.module) === category).length,
    })),
  ];

  const filteredNotifications = activeNotifCategory === 'all'
    ? notifications
    : notifications.filter((notif) => notificationCategory(notif.module) === activeNotifCategory);
  const displayedNotifications = filteredNotifications.map((notif) => ({
    notif,
    meta: NOTIF_CATEGORY_META[notificationCategory(notif.module)],
  }));

  // Global search rows come from the API, loaded once on the first query.
  const { tasks } = useTasks();
  const { archiveItems } = useArchive();
  const [searchIndex, setSearchIndex] = useState<SearchIndex>(EMPTY_SEARCH_INDEX);
  const [isIndexLoading, setIsIndexLoading] = useState(false);

  // Close search & notification dropdowns on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
      if (notifContainerRef.current && !notifContainerRef.current.contains(event.target as Node)) {
        setIsNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const query = searchQuery.trim().toLowerCase();

  useEffect(() => {
    if (!query) return;
    let active = true;
    // Only the first load shows the spinner; later keystrokes hit the cache.
    if (searchIndex === EMPTY_SEARCH_INDEX) setIsIndexLoading(true);
    loadSearchIndex()
      .then((index) => {
        if (active) setSearchIndex(index);
      })
      .finally(() => {
        if (active) setIsIndexLoading(false);
      });
    return () => {
      active = false;
    };
  }, [query]);

  // Compute search results across sections and data collections
  const results: SearchResultItem[] = [];

  if (query.length > 0) {
    // 0. Search App Sections / Navigational Modules FIRST
    APP_SECTIONS.forEach(sec => {
      const matchTitle = sec.title.toLowerCase().includes(query);
      const matchDesc = sec.description.toLowerCase().includes(query);
      const matchKeywords = sec.keywords.some(k => k.toLowerCase().includes(query) || query.includes(k.toLowerCase()));

      if (matchTitle || matchDesc || matchKeywords) {
        results.push({
          id: `sec-${sec.id}`,
          title: sec.title,
          subtitle: `الانتقال إلى ${sec.title} • ${sec.description}`,
          module: sec.id,
          category: 'قسم في التطبيق',
          icon: sec.icon,
          isSection: true
        });
      }
    });

    // 1. Search Tasks
    tasks.forEach(task => {
      if (
        task.title?.toLowerCase().includes(query) ||
        task.description?.toLowerCase().includes(query) ||
        task.assignee?.toLowerCase().includes(query) ||
        task.department?.toLowerCase().includes(query)
      ) {
        results.push({
          id: `task-${task.id}`,
          title: task.title,
          subtitle: `${task.department} • المكلف: ${task.assignee || 'غير محدد'}`,
          module: 'tasks',
          category: 'المهام والتكليفات',
          icon: <CheckSquare className="w-4 h-4 text-blue-500" />
        });
      }
    });

    // 2. Search Employees
    searchIndex.employees.forEach(emp => {
      if ([emp.name, emp.jobTitle, emp.department, emp.email, emp.phone].some(value => value.toLowerCase().includes(query))) {
        results.push({
          id: `emp-${emp.id}`,
          title: emp.name,
          subtitle: `${emp.jobTitle || '—'} • ${emp.department || '—'}`,
          module: 'employees',
          category: 'سجل الموظفين',
          icon: <Users className="w-4 h-4 text-emerald-500" />
        });
      }
    });

    // 3. Search Risks
    searchIndex.risks.forEach(risk => {
      if ([risk.title, risk.description].some(value => value.toLowerCase().includes(query))) {
        results.push({
          id: `risk-${risk.id}`,
          title: risk.title,
          subtitle: `الدرجة: ${RISK_LEVEL_LABELS[risk.level] || risk.level || 'غير محدد'}`,
          module: 'risks',
          category: 'سجل المخاطر',
          icon: <AlertTriangle className="w-4 h-4 text-amber-500" />
        });
      }
    });

    // 4. Search Meetings
    searchIndex.meetings.forEach(m => {
      if ([m.title, m.organizer].some(value => value.toLowerCase().includes(query))) {
        results.push({
          id: `meeting-${m.id}`,
          title: m.title,
          subtitle: `التاريخ: ${m.date || '—'} • المنظم: ${m.organizer || 'غير محدد'}`,
          module: 'meetings',
          category: 'الاجتماعات والمحاضر',
          icon: <Calendar className="w-4 h-4 text-purple-500" />
        });
      }
    });

    // 5. Search Correspondence
    searchIndex.correspondence.forEach(corr => {
      if ([corr.title, corr.serialNumber, corr.type, corr.status].some(value => value.toLowerCase().includes(query))) {
        results.push({
          id: `corr-${corr.id}`,
          title: corr.title,
          subtitle: `الرقم: ${corr.serialNumber || '—'}${corr.type ? ` • ${corr.type}` : ''}${corr.status ? ` • ${corr.status}` : ''}`,
          module: 'correspondence',
          category: 'المراسلات والمعاملات',
          icon: <FileText className="w-4 h-4 text-indigo-500" />
        });
      }
    });

    // 6. Search Departments
    searchIndex.departments.forEach(dept => {
      if ([dept.name, dept.manager].some(value => value.toLowerCase().includes(query))) {
        results.push({
          id: `dept-${dept.id}`,
          title: dept.name,
          subtitle: dept.manager ? `المدير: ${dept.manager}` : 'قسم إداري',
          module: 'departments',
          category: 'الهيكل التنظيمي',
          icon: <Building2 className="w-4 h-4 text-slate-500" />
        });
      }
    });

    // 7. Search Archive
    archiveItems.forEach(arch => {
      if (arch.title?.toLowerCase().includes(query)) {
        results.push({
          id: `arch-${arch.id}`,
          title: arch.title,
          subtitle: `مؤرشف بتاريخ: ${arch.archivedAt?.substring(0, 10)}`,
          module: 'archive',
          category: 'الأرشيف الرقمي',
          icon: <Archive className="w-4 h-4 text-orange-500" />
        });
      }
    });
  }

  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => {
      window.location.reload();
    }, 300);
  };

  const handleSelectResult = (moduleId: ModuleId) => {
    onNavigate(moduleId);
    setIsOpen(false);
  };

  return (
    <header className="h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0 shadow-xs sticky top-0 z-20">
      {/* Module Title */}
      <div className="flex items-center gap-3 shrink-0">
        <h1 className="text-lg lg:text-xl font-bold text-slate-900 tracking-tight">{moduleName}</h1>
      </div>
      
      {/* Center: Global Search Bar */}
      <div className="relative hidden md:block flex-1 max-w-sm lg:max-w-md mx-auto" ref={searchContainerRef}>
        <div className="relative flex items-center h-9 w-full">
          <input 
            type="text" 
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsOpen(true);
            }}
            onFocus={() => setIsOpen(true)}
            placeholder="ابحث عن قسم، شاشة، أو بيان..." 
            className="h-9 w-full px-3.5 ltr:pl-9 rtl:pr-9 ltr:pr-8 rtl:pl-8 bg-slate-50 hover:bg-slate-100/80 focus:bg-white border border-slate-200/90 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-100 outline-none transition-all shadow-2xs"
          />
          <Search className="w-4 h-4 text-slate-400 absolute ltr:left-3 rtl:right-3 pointer-events-none" />
          
          {searchQuery && (
            <button 
              onClick={() => {
                setSearchQuery('');
                setIsOpen(false);
              }}
              className="absolute ltr:right-2.5 rtl:left-2.5 p-1 text-slate-400 hover:text-slate-600 rounded-full"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Search Dropdown Modal */}
        {isOpen && searchQuery.trim().length > 0 && (
          <div className="absolute ltr:right-0 rtl:left-0 top-full mt-2 w-96 md:w-[28rem] bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden z-30 animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="p-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-600">نتائج البحث في التطبيق والشاشات</span>
              <span className="text-[10px] font-bold px-2 py-0.5 bg-primary-50 text-primary-700 rounded-full">
                {isIndexLoading ? 'جارٍ تحميل البيانات…' : `${results.length} نتيجة`}
              </span>
            </div>

            <div className="max-h-96 overflow-y-auto divide-y divide-slate-100">
              {results.length === 0 ? (
                <div className="p-8 text-center text-slate-400">
                  <Search className="w-8 h-8 mx-auto mb-2 opacity-30" />
                  <p className="text-sm font-medium">لا توجد نتائج تطابق "{searchQuery}"</p>
                  <p className="text-xs mt-1 text-slate-400">جرب البحث بـ "إدارة المهام"، "الاجتماعات"، "الجودة"، أو اسم موظف</p>
                </div>
              ) : (
                results.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => handleSelectResult(item.module)}
                    className={`w-full text-right p-3 transition-colors flex items-start gap-3 group ${
                      item.isSection 
                        ? 'bg-primary-50/40 hover:bg-primary-50 border-r-4 border-r-primary-500' 
                        : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className={`p-2 rounded-lg transition-all shrink-0 mt-0.5 ${
                      item.isSection ? 'bg-white shadow-sm ring-1 ring-primary-100' : 'bg-slate-100 group-hover:bg-white group-hover:shadow-sm'
                    }`}>
                      {item.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-bold truncate ${
                          item.isSection ? 'text-primary-900 group-hover:text-primary-700 font-extrabold' : 'text-slate-800 group-hover:text-primary-600'
                        }`}>
                          {item.title}
                        </span>
                        <span className={`text-[10px] shrink-0 font-bold px-1.5 py-0.5 rounded ${
                          item.isSection 
                            ? 'bg-primary-600 text-white shadow-xs' 
                            : 'bg-slate-100 text-slate-500'
                        }`}>
                          {item.category}
                        </span>
                      </div>
                      {item.subtitle && (
                        <p className={`text-[11px] truncate mt-0.5 ${
                          item.isSection ? 'text-primary-700/80 font-medium' : 'text-slate-500'
                        }`}>
                          {item.subtitle}
                        </p>
                      )}
                    </div>
                    <ChevronLeft className={`w-4 h-4 shrink-0 self-center transition-all ${
                      item.isSection 
                        ? 'text-primary-600 transform group-hover:-translate-x-1' 
                        : 'text-slate-300 group-hover:text-primary-500 opacity-0 group-hover:opacity-100'
                    }`} />
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>
      
      {/* Actions Controls (Date, Notifications, Settings, Refresh, Logout) */}
      <div className="flex items-center gap-2 shrink-0">
        {/* Date Display (Gregorian & Hijri) */}
        <div className="hidden lg:flex items-center gap-2 h-9 px-3.5 bg-slate-50/90 border border-slate-200/90 rounded-lg text-xs font-bold text-slate-700 shadow-2xs">
          <span>{gregorianDate} م</span>
          <span className="text-slate-300">|</span>
          <span className="text-primary-700 font-bold">{hijriDate} هـ</span>
        </div>

        {/* Notifications Icon Button & Popover */}
        <div className="relative" ref={notifContainerRef}>
          <button
            onClick={toggleNotifications}
            className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200/90 bg-slate-50/70 hover:bg-slate-100 hover:border-slate-300 text-slate-600 hover:text-slate-900 transition-all cursor-pointer relative shadow-2xs active:scale-95"
            title="التنبيهات والإشعارات"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 ltr:-right-1 rtl:-left-1 min-w-4 h-4 px-1 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center ring-2 ring-white animate-pulse">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Dropdown Panel */}
          {isNotifOpen && (
            <div className="absolute ltr:right-0 rtl:left-0 top-full mt-2 w-80 sm:w-[420px] bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden z-30 animate-in fade-in slide-in-from-top-2 duration-150">
              {/* Header Title Bar */}
              <div className="p-3 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-primary-600" />
                  <span className="text-xs font-bold text-slate-800">التنبيهات والإشعارات اللحظية</span>
                </div>
                {unreadCount > 0 && (
                  <button
                    onClick={markAllRead}
                    className="text-[11px] text-primary-600 hover:text-primary-800 font-bold hover:underline cursor-pointer"
                  >
                    تحديد الكل كمرئي
                  </button>
                )}
              </div>

              {/* Category Tabs */}
              <div className="flex items-center gap-1 p-2 bg-slate-100/70 border-b border-slate-200 overflow-x-auto text-xs no-scrollbar">
                {notificationTabs.map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveNotifCategory(tab.id as any)}
                    className={`px-2.5 py-1 rounded-md font-bold whitespace-nowrap transition-all text-[11px] cursor-pointer flex items-center gap-1 ${
                      activeNotifCategory === tab.id
                        ? 'bg-white text-primary-700 shadow-xs border border-slate-200'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                      activeNotifCategory === tab.id ? 'bg-primary-50 text-primary-700' : 'bg-slate-200/80 text-slate-600'
                    }`}>
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>

              {/* Notifications List */}
              <div className="max-h-88 overflow-y-auto divide-y divide-slate-100">
                {isNotifLoading && notifications.length === 0 ? (
                  <div className="p-8 text-center text-slate-400">
                    <RefreshCw className="w-8 h-8 mx-auto mb-2 opacity-30 text-slate-400 animate-spin" />
                    <p className="text-xs font-medium">جارٍ تحميل التنبيهات…</p>
                  </div>
                ) : notifError && notifications.length === 0 ? (
                  <div className="p-8 text-center text-slate-400">
                    <Bell className="w-8 h-8 mx-auto mb-2 opacity-30 text-slate-400" />
                    <p className="text-xs font-medium">{notifError}</p>
                    <button
                      onClick={loadNotifications}
                      className="mt-2 text-[11px] font-bold text-primary-600 hover:underline cursor-pointer"
                    >
                      إعادة المحاولة
                    </button>
                  </div>
                ) : filteredNotifications.length === 0 ? (
                  <div className="p-8 text-center text-slate-400">
                    <Bell className="w-8 h-8 mx-auto mb-2 opacity-30 text-slate-400" />
                    <p className="text-xs font-medium">لا توجد إشعارات في هذا التصنيف</p>
                  </div>
                ) : (
                  displayedNotifications.map(({ notif, meta }) => (
                    <div
                      key={notif.id}
                      onClick={() => openNotification(notif)}
                      className={`p-3 transition-colors cursor-pointer flex items-start gap-3 hover:bg-slate-50 ${
                        notif.isRead ? '' : 'bg-primary-50/20'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full mt-2 shrink-0 ${
                        notif.isRead ? 'bg-slate-300' : 'bg-primary-600 ring-4 ring-primary-100 animate-pulse'
                      }`} />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-1.5 truncate">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border ${meta.badgeBg}`}>
                              {meta.icon}
                              <span>{meta.label}</span>
                            </span>
                            <span className="text-xs font-bold text-slate-800 truncate">{notif.title}</span>
                          </div>
                          <span className="text-[10px] text-slate-400 shrink-0">{notificationTime(notif.createdAt)}</span>
                        </div>
                        {notif.body && (
                          <p className="text-[11px] text-slate-600 leading-relaxed line-clamp-2">{notif.body}</p>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Footer Action */}
              <div className="p-2.5 bg-slate-50 border-t border-slate-100 text-center">
                <button
                  onClick={() => {
                    setIsNotifOpen(false);
                    onNavigate('system_settings');
                  }}
                  className="text-xs font-bold text-primary-700 hover:text-primary-900 hover:underline cursor-pointer"
                >
                  عرض إدارة التنبيهات وإعدادات النظام ➔
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Settings Button */}
        <button 
          onClick={() => onNavigate('system_settings')} 
          className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200/90 bg-slate-50/70 hover:bg-slate-100 hover:border-slate-300 text-slate-600 hover:text-slate-900 transition-all cursor-pointer shadow-2xs active:scale-95" 
          title="إعدادات النظام"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* App Refresh Button */}
        <button
          onClick={handleRefresh}
          disabled={isRefreshing}
          className="h-9 px-3 inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100/90 text-emerald-700 hover:text-emerald-800 rounded-lg text-xs font-bold transition-all border border-emerald-200/80 shadow-2xs cursor-pointer active:scale-95 group"
          title="انقر لتحديث بيانات ومحتوى التطبيق"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-emerald-600 ${isRefreshing ? 'animate-spin' : 'group-hover:rotate-180 transition-transform duration-500'}`} />
          <span className="hidden sm:inline">تحديث التطبيق</span>
        </button>

        {/* Logout Button */}
        {currentUser && (
          <button
            onClick={logout}
            className="w-9 h-9 flex items-center justify-center rounded-lg border border-slate-200/90 bg-slate-50/70 hover:bg-rose-50 hover:border-rose-200 text-slate-500 hover:text-rose-600 transition-all cursor-pointer shadow-2xs active:scale-95"
            title="تسجيل الخروج"
          >
            <LogOut className="w-4 h-4" />
          </button>
        )}
      </div>
    </header>
  );
};


