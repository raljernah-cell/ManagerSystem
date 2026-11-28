import React from 'react';
import { 
  Activity, 
  AlertTriangle, 
  BarChart3, 
  BrainCircuit, 
  BriefcaseMedical, 
  Calendar, 
  CheckSquare, 
  FileText, 
  FolderKanban, 
  LineChart, 
  Mail, 
  Network, 
  ShieldAlert, 
  Stethoscope, 
  Users,
  Settings
} from 'lucide-react';
import { ModuleId, ModuleInfo, OrgEntity, User, Task, Correspondence, ArchiveItem } from './types';

export const MODULES: ModuleInfo[] = [
  { id: 'command_center', label: 'مركز القيادة', icon: 'Activity' },
  { id: 'departments', label: 'الهيكل التنظيمي', icon: 'Network' },
  { id: 'tasks', label: 'إدارة المهام', icon: 'CheckSquare' },
  { id: 'correspondence', label: 'المراسلات', icon: 'Mail' },
  { id: 'meetings', label: 'الاجتماعات', icon: 'Calendar' },
  { id: 'committees', label: 'اللجان', icon: 'Users' },
  { id: 'projects', label: 'المشاريع', icon: 'FolderKanban' },
  { id: 'employees', label: 'إدارة الموظفين', icon: 'Users' },
  { id: 'quality', label: 'الجودة والمؤشرات', icon: 'LineChart' },
  { id: 'safety', label: 'سلامة المرضى', icon: 'ShieldAlert' },
  { id: 'risks', label: 'إدارة المخاطر', icon: 'AlertTriangle' },
  { id: 'documents', label: 'الوثائق والسياسات', icon: 'FileText' },
  { id: 'hr', label: 'الموارد البشرية السريرية', icon: 'BriefcaseMedical' },
  { id: 'clinical', label: 'الإدارة السريرية', icon: 'Stethoscope' },
  { id: 'reports', label: 'التقارير الذكية', icon: 'BarChart3' },
  { id: 'ai', label: 'المساعد الذكي', icon: 'BrainCircuit' },
  { id: 'archive', label: 'الأرشيف العام', icon: 'FolderKanban' },
  { id: 'system_settings', label: 'إعدادات النظام', icon: 'Settings' },
];

export const initialArchive: ArchiveItem[] = [
  { 
    id: 'arch-1', 
    title: 'تقرير مؤشرات الأداء والجودة السنوي 2025', 
    type: 'report', 
    date: '2026-01-10', 
    archivedAt: '2026-01-11T10:30:00.000Z', 
    snapshot: {
      title: 'تقرير مؤشرات الأداء والجودة السنوي 2025',
      date: '2026-01-10',
      summary: 'تقرير سنوي شامل يوضح تحقيق المستهدفات السريرية ونسب رضا المستفيدين ومعدلات السلامة لعام 2025 بنسبة امتثال بلغت 96.8%.',
      minutes: 'تم استعراض نتائج قياس المؤشرات الإكلينيكية وخطط التحسين المعتمدة ومعدلات دوران الأسرة، بالإضافة إلى استعراض تقارير لجان الجودة الدورية.',
      actionItems: [
        { task: 'تحديث معايير الاعتماد السريري للعام الجديد', assignee: 'د. سارة (إدارة الجودة)', dueDate: '2026-03-01', status: 'مكتمل' },
        { task: 'رفع تقرير التدقيق النهائي لمجلس الإدارة', assignee: 'أ. سعيد', dueDate: '2026-02-15', status: 'مكتمل' }
      ],
      attendees: [
        { name: 'د. عبدالله', role: 'رئيس الهيئة', isPresent: true },
        { name: 'أ. سعيد', role: 'مدير إدارة الجودة', isPresent: true },
        { name: 'د. محمد', role: 'نائب الرئيس للشؤون السريرية', isPresent: true }
      ]
    } 
  },
  { 
    id: 'arch-2', 
    title: 'محضر اجتماع مجلس الإدارة الدوري رقم (45)', 
    type: 'meeting', 
    date: '2026-02-15', 
    archivedAt: '2026-02-16T14:00:00.000Z', 
    snapshot: {
      title: 'محضر اجتماع مجلس الإدارة الدوري رقم (45)',
      date: '2026-02-15',
      minutes: 'ناقش المجلس الخطة التشغيلية وتطوير وحدات العناية المركزة والموافقة على التحول الرقمي وإجراءات أرشفة المعاملات الإلكترونية.',
      agenda: [
        { title: 'اعتماد محضر الاجتماع السابق', duration: 15 },
        { title: 'مناقشة خطة التوسع في الأقسام السريرية', duration: 30 },
        { title: 'إقرار ميزانية الأبحاث والتطوير', duration: 25 }
      ],
      actionItems: [
        { task: 'البدء في تجهيز مبنى العيادات الخارجية الجديد', assignee: 'م. خالد', dueDate: '2026-05-01', status: 'جاري العمل' },
        { task: 'تفعيل نظام إدارة المهام المركزي', assignee: 'أ. ريم', dueDate: '2026-03-15', status: 'مكتمل' }
      ],
      attendees: [
        { name: 'د. عبدالله', role: 'رئيس الهيئة', isPresent: true },
        { name: 'د. محمد', role: 'نائب الرئيس للشؤون السريرية', isPresent: true },
        { name: 'أ. خالد', role: 'نائب الرئيس للشؤون الإدارية', isPresent: true }
      ]
    } 
  },
];

export const initialOrgChart: OrgEntity[] = [
  { id: 'president', name: 'رئيس الهيئة', type: 'president', manager: 'د. عبدالله', count: 1, members: ['د. عبدالله', 'أ. سمير'] },
  { id: 'vp_clinical', name: 'نائب رئيس الهيئة للشؤون السريرية', type: 'vice_president', manager: 'د. محمد', count: 2, parentId: 'president', members: ['د. محمد', 'د. نورة'] },
  { id: 'vp_admin', name: 'نائب رئيس الهيئة للشؤون الإدارية', type: 'vice_president', manager: 'أ. خالد', count: 2, parentId: 'president', members: ['أ. خالد', 'أ. ريم'] },
  { id: 'ga_clinical', name: 'الإدارة العامة للشؤون السريرية', type: 'general_admin', manager: 'د. أحمد', count: 124, parentId: 'vp_clinical', members: ['د. أحمد', 'د. سارة', 'د. فيصل'] },
  { id: 'ga_admin', name: 'الإدارة العامة للموارد البشرية', type: 'general_admin', manager: 'أ. فاطمة', count: 50, parentId: 'vp_admin', members: ['أ. فاطمة', 'أ. منى', 'أ. علي'] },
  { id: 'admin_nursing', name: 'إدارة التمريض', type: 'admin', manager: 'أ. ليلى', count: 340, parentId: 'ga_clinical', members: ['أ. ليلى', 'أ. سمر', 'أ. هدى'] },
  { id: 'admin_quality', name: 'إدارة الجودة', type: 'admin', manager: 'أ. سعيد', count: 12, parentId: 'ga_admin', members: ['أ. سعيد', 'أ. يوسف', 'أ. مريم'] },
  { id: 'center_1', name: 'مركز الأبحاث السريرية', type: 'center', manager: 'د. عمر', count: 30, parentId: 'ga_clinical', members: ['د. عمر', 'د. خالد', 'د. مها'] },
  { id: 'section_1', name: 'قسم العناية المركزة', type: 'section', manager: 'د. طارق', count: 45, parentId: 'center_1', members: ['د. طارق', 'د. وليد', 'د. جنى'] },
  { id: 'unit_1', name: 'وحدة العناية المركزة لحديثي الولادة', type: 'unit', manager: 'د. ريم', count: 15, parentId: 'section_1', members: ['د. ريم', 'د. لولوة'] },
];

export const meetingRooms = [
  { id: 'r1', name: 'قاعة الاجتماعات الرئيسية', capacity: 20 },
  { id: 'r2', name: 'قاعة التدريب', capacity: 30 },
  { id: 'r3', name: 'غرفة الاجتماعات الفرعية', capacity: 8 },
];

export const currentUser: User = {
  id: 'admin-1',
  name: 'مدير النظام',
  email: 'raljernahw@gmail.com',
  role: 'admin',
  department: 'إدارة النظام'
};

export const hasPermission = (permission: string) => {
  if (currentUser.role === 'admin') return true;
  // Temporary: all permissions granted to this account
  if (currentUser.email === 'raljernahw@gmail.com') return true;
  return false;
};

export const initialTasks: Task[] = [
  { 
    id: 'TSK-1042', 
    title: 'تحديث سياسات مكافحة العدوى بالعناية المركزة', 
    type: 'مشروع', 
    priority: 'high', 
    assignee: 'د. سارة أحمد', 
    department: 'الإدارة العامة للشؤون السريرية', 
    startDate: '2026-07-15',
    dueDate: '2026-08-04', 
    progress: 75, 
    status: 'in_progress',
    description: 'يجب مراجعة السياسات الحالية لتشمل الإرشادات الجديدة من منظمة الصحة العالمية بشأن البكتيريا المقاومة للمضادات. وتعميم السياسة الجديدة بعد الاعتماد.',
    comments: [
      { id: 'c1', user: 'أ. خالد سعيد', text: 'تم الانتهاء من المسودة الأولية، جاري مراجعتها مع رئيس العناية المركزة.', date: '2026-07-20' }
    ],
    history: [
      { id: 'h1', user: 'النظام', action: 'تم إنشاء المهمة', date: '2026-07-15' },
      { id: 'h2', user: 'د. سارة أحمد', action: 'تغيير الحالة إلى قيد التنفيذ', date: '2026-07-16' },
      { id: 'h3', user: 'د. سارة أحمد', action: 'تحديث نسبة الإنجاز إلى 75%', date: '2026-07-20' }
    ],
    subTasks: [
      { id: 'st1', title: 'مراجعة المراجع الدولية الحديثة', completed: true },
      { id: 'st2', title: 'تحديث مسودة السياسة', completed: true },
      { id: 'st3', title: 'الاعتماد من رئيس القسم', completed: false },
      { id: 'st4', title: 'تعميم السياسة والتدريب', completed: false }
    ],
    attachments: [
      { id: 'a1', name: 'WHO_Guidelines_2026.pdf', size: '2.4 MB', type: 'pdf' },
      { id: 'a2', name: 'ICU_Draft_Policy_v2.docx', size: '1.1 MB', type: 'doc' }
    ]
  },
  { 
    id: 'TSK-1043', 
    title: 'مراجعة أسباب وفيات شهر يوليو', 
    type: 'لجنة', 
    priority: 'critical', 
    assignee: 'د. عبدالله محمد', 
    department: 'الإدارة العامة للشؤون السريرية', 
    startDate: '2026-07-20',
    dueDate: '2026-08-01', 
    delayDays: 2,
    progress: 30, 
    status: 'delayed',
    description: 'تحليل دقيق لـ 4 حالات وفاة حدثت في شهر يوليو لضمان عدم وجود قصور طبي، وإصدار التوصيات اللازمة.',
    history: [
      { id: 'h1', user: 'د. عبدالله محمد', action: 'تم التكليف', date: '2026-07-20' },
      { id: 'h2', user: 'النظام', action: 'تم تجاوز الموعد المحدد للخطوة الأولى (تأخير)', date: '2026-08-02' }
    ],
    attachments: [
      { id: 'a1', name: 'July_Mortality_Report.xlsx', size: '450 KB', type: 'excel' }
    ]
  },
  { 
    id: 'TSK-1044', 
    title: 'اعتماد نموذج الموافقة المستنيرة الجديد', 
    type: 'قرار إداري', 
    priority: 'medium', 
    assignee: 'أ. سارة أحمد', 
    department: 'إدارة الجودة', 
    startDate: '2026-08-01',
    dueDate: '2026-08-10', 
    progress: 0, 
    status: 'new',
    subTasks: [
      { id: 'st1', title: 'مراجعة الشؤون القانونية', completed: false },
      { id: 'st2', title: 'اعتماد المدير الطبي', completed: false }
    ]
  },
  { 
    id: 'TSK-1045', 
    title: 'جولة تفقدية مسائية لأقسام التنويم', 
    type: 'مهمة دورية', 
    priority: 'medium', 
    assignee: 'د. عبدالله محمد', 
    department: 'الإدارة التنفيذية', 
    startDate: '2026-07-25',
    dueDate: '2026-07-25', 
    actualCompletionDate: '2026-07-25',
    progress: 100, 
    status: 'completed',
    description: 'المرور على جميع أجنحة التنويم، التأكد من توافر الكوادر التمريضية، ومراجعة جاهزية صيدلية الطوارئ.',
    history: [
      { id: 'h1', user: 'المدير المناوب', action: 'اكتملت الجولة دون ملاحظات حرجة', date: '2026-07-25' }
    ]
  },
];

export const initialCorrespondence: Correspondence[] = [
  {
    id: 'COR-2026-001',
    serialNumber: '2026/001/IN',
    title: 'طلب صيانة أجهزة المختبر المركزي',
    content: 'نحيطكم علماً بضرورة إجراء صيانة دورية عاجلة لأجهزة المختبر المركزي لضمان دقة النتائج السريرية، حيث لوحظ تكرار بعض الأخطاء في القراءات المرجعية للمحللات الكيميائية خلال الأسبوع الماضي.\n\nيرجى التكرم بتوجيه فريق الصيانة الطبية للمعاينة واتخاذ اللازم بصفة عاجلة.',
    sender: 'د. سارة أحمد',
    senderDepartment: 'إدارة المختبرات والخدمات الطبية',
    receiver: 'سعادة مدير إدارة الصيانة',
    receiverDepartment: 'إدارة الصيانة والخدمات المساندة',
    date: '2026-08-10',
    typeId: 'internal',
    priorityId: 'urgent',
    statusId: 'new',
    confidentialityId: 'restricted',
    tags: ['صيانة', 'عاجل'],
    distributionList: ['مكتب المدير التنفيذي', 'قسم الجودة'],
    directives: [
      { user: 'المدير التنفيذي', text: 'يرجى الإفادة بتقرير مفصل عن حالة الأجهزة خلال 24 ساعة.', date: '2026-08-11 09:00' }
    ],
    history: [
      { action: 'إنشاء المراسلة', user: 'د. سارة أحمد', date: '2026-08-10 08:30' },
      { action: 'إحالة للمدير التنفيذي', user: 'نظام المراسلات', date: '2026-08-10 08:35' },
      { action: 'إضافة توجيه إداري', user: 'المدير التنفيذي', date: '2026-08-11 09:00' }
    ]
  },
  {
    id: 'COR-2026-002',
    serialNumber: '2026/002/EXT',
    title: 'دعوة لحضور مؤتمر تطوير الرعاية الصحية والتحول الرقمي',
    content: 'تتشرف وزارة الصحة بدعوتكم لحضور المؤتمر السنوي لتطوير الرعاية الصحية والتحول الرقمي في القطاع الصحي، والذي سيعقد في القاعة الكبرى بمقر الوزارة.\n\nيهدف المؤتمر لمناقشة أحدث التقنيات في إدارة السجلات الصحية الإلكترونية وتطبيقات الذكاء الاصطناعي في التشخيص المبكر.',
    sender: 'وزارة الصحة',
    senderDepartment: 'وكالة الوزارة للتحول الرقمي',
    receiver: 'سعادة مدير المركز الطبي',
    receiverDepartment: 'الإدارة التنفيذية',
    date: '2026-08-11',
    typeId: 'external_in',
    priorityId: 'normal',
    statusId: 'read',
    confidentialityId: 'public',
    attachments: [{ id: 'att-1', name: 'Conference_Agenda.pdf', size: '1.2 MB', type: 'pdf' }],
    history: [
      { action: 'استلام مراسلة خارجية', user: 'قسم الاتصالات الإدارية', date: '2026-08-11 11:15' },
      { action: 'عرض على مدير المركز', user: 'سكرتارية المدير', date: '2026-08-11 13:00' }
    ]
  },
  {
    id: 'COR-2026-003',
    serialNumber: '2026/003/CIR',
    title: 'تعميم إداري بشأن الالتزام بالزي الرسمي وساعات العمل المقررة',
    content: 'بناءً على مقتضيات مصلحة العمل وضماناً لتقديم أفضل الخدمات للمراجعين، نؤكد على جميع الموظفين (الكادر الطبي والإداري) ضرورة الالتزام بالزي الرسمي المعتمد وساعات الدوام المقررة في عقود العمل.\n\nسيتم رصد حالات عدم الالتزام واتخاذ الإجراءات النظامية المتبعة في هذا الشأن.',
    sender: 'إدارة الموارد البشرية',
    senderDepartment: 'إدارة الموارد البشرية والتدريب',
    receiver: 'كافة منسوبي المنشأة',
    receiverDepartment: 'كافة الأقسام الطبية والإدارية',
    date: '2026-08-12',
    typeId: 'circular',
    priorityId: 'normal',
    statusId: 'new',
    confidentialityId: 'public',
    history: [
      { action: 'إنشاء تعميم', user: 'مدير الموارد البشرية', date: '2026-08-12 10:00' },
      { action: 'اعتماد ونشر', user: 'المدير التنفيذي', date: '2026-08-12 10:30' }
    ]
  }
];

export const getIcon = (iconName: string, className?: string) => {
  const icons: Record<string, React.ElementType> = {
    Activity, Network, CheckSquare, Mail, Calendar, Users, FolderKanban,
    LineChart, ShieldAlert, AlertTriangle, FileText, BriefcaseMedical,
    Stethoscope, BarChart3, BrainCircuit, Settings
  };
  const IconComponent = icons[iconName] || Activity;
  return <IconComponent className={className} />;
};
