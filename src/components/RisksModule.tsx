import React, { useState } from 'react';
import { Risk, RiskCategory, RiskStatus, RiskTreatmentStrategy } from '../types';
import { useSettings } from '../context/SettingsContext';
import { useAuth } from '../context/AuthContext';
import { AlertTriangle, Filter, Plus, ShieldAlert, Activity, ArrowDownLeft, Target, Settings, ChevronDown, CheckCircle2, Download, FileText, FileSpreadsheet, Maximize2 } from 'lucide-react';
import { RiskForm } from './RiskForm';
import { RiskDetailModal } from './RiskDetailModal';
import { RiskPrintView } from './RiskPrintView';
import * as XLSX from 'xlsx';
import { useFirestoreCollection } from '../hooks/useFirestoreCollection';

const initialRisks: Risk[] = [
  { 
    id: 'RSK-001', 
    title: 'نقص في الكوادر التمريضية',
    description: 'نقص في الكوادر التمريضية في العناية المركزة خلال الإجازات',
    categoryId: 'operational',
    statusId: 'treated',
    rootCause: 'تداخل الإجازات السنوية مع زيادة موسمية في الحالات المرضية',
    linkedAsset: 'قسم العناية المركزة',
    creationDate: '2024-01-15',
    inherentProbability: 4, 
    inherentImpact: 5, 
    inherentLevel: 'critical', 
    treatmentStrategyId: 'mitigate',
    mitigation: 'تفعيل خطة الاستدعاء واعتماد العمل الإضافي مسبقاً',
    actionOwner: 'إدارة التمريض',
    dueDate: '2024-12-31',
    residualProbability: 2,
    residualImpact: 4,
    residualLevel: 'medium',
    kri: 'نسبة الممرضين للمرضى في العناية (1:1)',
    treatmentPlans: [
      {
        id: 'TP-001',
        strategyId: 'mitigate',
        description: 'تفعيل خطة الاستدعاء واعتماد العمل الإضافي مسبقاً',
        owner: 'إدارة التمريض',
        startDate: '2024-01-20',
        endDate: '2024-12-31',
        resources: 'ميزانية عمل إضافي 50,000 ريال',
        completionPercentage: 100,
        status: 'completed'
      }
    ],
    auditTrail: [
      { id: 'LOG-001', action: 'إنشاء الخطر', user: 'أحمد الإداري', date: '2024-01-15', details: 'تم تسجيل الخطر مبدئياً بمستوى حرج' },
      { id: 'LOG-002', action: 'اعتماد خطة المعالجة', user: 'مدير التمريض', date: '2024-01-20' },
      { id: 'LOG-003', action: 'تغيير الحالة إلى "معالج"', user: 'أحمد الإداري', date: '2024-02-15' }
    ]
  },
  { 
    id: 'RSK-002', 
    title: 'تعطل نظام المعلومات الصحي',
    description: 'تعطل نظام المعلومات الصحي HIS لعدة ساعات',
    categoryId: 'cybersecurity',
    statusId: 'assessed',
    rootCause: 'تقادم في بعض خوادم الشبكة المحلية وضعف في خطط الاستمرارية',
    linkedAsset: 'مركز البيانات',
    creationDate: '2024-03-10',
    inherentProbability: 3, 
    inherentImpact: 5, 
    inherentLevel: 'high', 
    treatmentStrategyId: 'mitigate',
    mitigation: 'صيانة دورية للخوادم وتدريب الموظفين على إجراءات وقت التوقف (Downtime Procedures)',
    actionOwner: 'إدارة تقنية المعلومات',
    dueDate: '2024-08-30',
    residualProbability: 2,
    residualImpact: 3,
    residualLevel: 'medium',
    kri: 'وقت توقف النظام (Uptime > 99.9%)',
    treatmentPlans: [
      {
        id: 'TP-002',
        strategyId: 'mitigate',
        description: 'ترقية الخوادم المتقادمة',
        owner: 'إدارة تقنية المعلومات',
        startDate: '2024-04-01',
        endDate: '2024-08-30',
        resources: '200,000 ريال',
        completionPercentage: 40,
        status: 'in_progress'
      }
    ],
    auditTrail: [
      { id: 'LOG-004', action: 'إنشاء الخطر', user: 'فريق تقنية المعلومات', date: '2024-03-10' }
    ]
  },
  { 
    id: 'RSK-003', 
    title: 'انقطاع الإمدادات الطبية',
    description: 'تأخر توريد الأدوية الحيوية من الموردين',
    categoryId: 'financial',
    statusId: 'monitored',
    rootCause: 'اضطرابات في سلاسل الإمداد العالمية وتأخر في إجراءات الترسية',
    linkedAsset: 'المستودع الطبي',
    creationDate: '2024-05-05',
    inherentProbability: 3, 
    inherentImpact: 4, 
    inherentLevel: 'high', 
    treatmentStrategyId: 'transfer',
    mitigation: 'تنويع الموردين وزيادة المخزون الاستراتيجي وفرض غرامات تأخير',
    actionOwner: 'إدارة المشتريات',
    dueDate: '2024-09-15',
    residualProbability: 2,
    residualImpact: 2,
    residualLevel: 'low',
    kri: 'معدل دوران المخزون للأدوية الحيوية',
    treatmentPlans: [
      {
        id: 'TP-003',
        strategyId: 'transfer',
        description: 'التعاقد مع موردين احتياطيين محليين',
        owner: 'إدارة المشتريات',
        startDate: '2024-06-01',
        endDate: '2024-09-15',
        resources: 'ميزانية المشتريات',
        completionPercentage: 10,
        status: 'pending'
      }
    ],
    auditTrail: [
      { id: 'LOG-005', action: 'إنشاء الخطر', user: 'مدير المشتريات', date: '2024-05-05' }
    ]
  },
];

const levelColors = {
  low: 'bg-emerald-50 text-emerald-600 border-emerald-200',
  medium: 'bg-amber-50 text-amber-600 border-amber-200',
  high: 'bg-orange-50 text-orange-600 border-orange-200',
  critical: 'bg-red-50 text-red-600 border-red-200',
};

const levelLabels = {
  low: 'منخفض',
  medium: 'متوسط',
  high: 'مرتفع',
  critical: 'حرج',
};

export const RisksModule: React.FC = () => {
  const { riskCategories, riskStatuses, riskTreatmentStrategies } = useSettings();
  const { hasPermission, getDataScope, currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState<'register' | 'heatmap' | 'dashboard'>('register');
  const { data: risks, updateData: setRisks, isLoading } = useFirestoreCollection<Risk>('risks', initialRisks);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedRisk, setSelectedRisk] = useState<Risk | null>(null);

  // Filters state
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');

  const getCategoryLabel = (id: string) => riskCategories.find(c => c.id === id)?.label || id;
  const getStatusLabel = (id: string) => riskStatuses.find(s => s.id === id)?.label || id;
  const getStatusColor = (id: string) => riskStatuses.find(s => s.id === id)?.color || '#94a3b8';
  const getStrategyLabel = (id: string) => riskTreatmentStrategies.find(s => s.id === id)?.label || id;

  const handleSaveRisk = (newRisk: Risk) => {
    // Add create audit log
    const riskWithLog = {
      ...newRisk,
      auditTrail: [{
        id: `LOG-${Date.now()}`,
        action: 'إنشاء الخطر',
        user: 'المستخدم الحالي',
        date: new Date().toISOString().split('T')[0],
        details: `تم إنشاء الخطر بمستوى متأصل ${levelLabels[newRisk.inherentLevel]}`
      }]
    };
    setRisks([riskWithLog, ...risks]);
    setIsFormOpen(false);
  };

  const handleUpdateRisk = (updatedRisk: Risk) => {
    setRisks(risks.map(r => r.id === updatedRisk.id ? updatedRisk : r));
    setSelectedRisk(updatedRisk);
  };

  const handleExportPDF = () => {
    window.print();
  };

  const handleExportExcel = () => {
    const exportData = filteredRisks.map(risk => ({
      'معرف الخطر': risk.id,
      'عنوان الخطر': risk.title,
      'وصف الخطر': risk.description,
      'التصنيف': getCategoryLabel(risk.categoryId),
      'الحالة': getStatusLabel(risk.statusId),
      'السبب الجذري': risk.rootCause || 'غير محدد',
      'الأصل المرتبط': risk.linkedAsset || 'غير محدد',
      'تاريخ الإنشاء': risk.creationDate || '',
      'الاحتمالية (متأصل)': risk.inherentProbability,
      'التأثير (متأصل)': risk.inherentImpact,
      'المستوى (متأصل)': levelLabels[risk.inherentLevel],
      'استراتيجية المعالجة': getStrategyLabel(risk.treatmentStrategyId || 'mitigate'),
      'وصف المعالجة': risk.mitigation || (risk.treatmentPlans?.[0]?.description || ''),
      'المالك المسؤول': risk.actionOwner || '',
      'تاريخ المراجعة': risk.dueDate || '',
      'الاحتمالية (متبقي)': risk.residualProbability,
      'التأثير (متبقي)': risk.residualImpact,
      'المستوى (متبقي)': levelLabels[risk.residualLevel],
      'مؤشر الخطر (KRI)': risk.kri || ''
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportData);
    
    // Add right-to-left direction for the worksheet
    if(!worksheet['!cols']) worksheet['!cols'] = [];
    worksheet['!cols'][0] = { wch: 15 }; // ID width
    worksheet['!cols'][1] = { wch: 30 }; // Title width
    worksheet['!cols'][2] = { wch: 50 }; // Description width
    
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'سجل المخاطر');
    
    // Save the file
    XLSX.writeFile(workbook, `سجل_المخاطر_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  const filteredRisks = risks.filter(risk => {
    const scope = getDataScope('risks');
    // Simplified logic: for 'own' or 'department', only show risks assigned to them or their department
    if (scope === 'own' && risk.owner !== currentUser?.name) return false;
    if (scope === 'department' && risk.owner !== currentUser?.name && risk.department !== currentUser?.department) return false;

    const matchesSearch = risk.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          risk.id.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = filterCategory === 'all' || risk.categoryId === filterCategory;
    const matchesStatus = filterStatus === 'all' || risk.statusId === filterStatus;
    const matchesStartDate = filterStartDate ? risk.creationDate >= filterStartDate : true;
    const matchesEndDate = filterEndDate ? risk.creationDate <= filterEndDate : true;
    return matchesSearch && matchesCategory && matchesStatus && matchesStartDate && matchesEndDate;
  });

  // Render Heatmap Matrix
  const renderHeatmap = (type: 'inherent' | 'residual') => {
    // Initialize matrix 5x5
    const matrix = Array(5).fill(0).map(() => Array(5).fill(0));
    
    filteredRisks.forEach(risk => {
      const p = type === 'inherent' ? risk.inherentProbability : risk.residualProbability;
      const i = type === 'inherent' ? risk.inherentImpact : risk.residualImpact;
      // Probability is X (columns), Impact is Y (rows). Map to 0-4 index.
      matrix[5 - i][p - 1] += 1;
    });

    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
        <h3 className="text-sm font-black text-slate-800 mb-6 flex items-center justify-center gap-2">
          {type === 'inherent' ? 'المخاطر المتأصلة (قبل المعالجة)' : 'المخاطر المتبقية (بعد المعالجة)'}
        </h3>
        <div className="flex">
          <div className="flex flex-col justify-between items-center text-[10px] font-bold text-slate-400 mr-2 py-4">
            <span>5</span><span>4</span><span>3</span><span>2</span><span>1</span>
          </div>
          <div className="flex-1">
            <div className="grid grid-cols-5 gap-1.5 h-64">
              {/* Row 1 (Impact 5) */}
              <div className="bg-amber-400 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[0][0] > 0 ? matrix[0][0] : ''}</div>
              <div className="bg-orange-400 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[0][1] > 0 ? matrix[0][1] : ''}</div>
              <div className="bg-red-500 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[0][2] > 0 ? matrix[0][2] : ''}</div>
              <div className="bg-red-600 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[0][3] > 0 ? matrix[0][3] : ''}</div>
              <div className="bg-red-700 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[0][4] > 0 ? matrix[0][4] : ''}</div>
              
              {/* Row 2 (Impact 4) */}
              <div className="bg-emerald-400 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[1][0] > 0 ? matrix[1][0] : ''}</div>
              <div className="bg-amber-400 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[1][1] > 0 ? matrix[1][1] : ''}</div>
              <div className="bg-orange-400 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[1][2] > 0 ? matrix[1][2] : ''}</div>
              <div className="bg-red-500 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[1][3] > 0 ? matrix[1][3] : ''}</div>
              <div className="bg-red-600 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[1][4] > 0 ? matrix[1][4] : ''}</div>
              
              {/* Row 3 (Impact 3) */}
              <div className="bg-emerald-500 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[2][0] > 0 ? matrix[2][0] : ''}</div>
              <div className="bg-emerald-400 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[2][1] > 0 ? matrix[2][1] : ''}</div>
              <div className="bg-amber-400 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[2][2] > 0 ? matrix[2][2] : ''}</div>
              <div className="bg-orange-400 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[2][3] > 0 ? matrix[2][3] : ''}</div>
              <div className="bg-red-500 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[2][4] > 0 ? matrix[2][4] : ''}</div>
              
              {/* Row 4 (Impact 2) */}
              <div className="bg-emerald-600 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[3][0] > 0 ? matrix[3][0] : ''}</div>
              <div className="bg-emerald-500 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[3][1] > 0 ? matrix[3][1] : ''}</div>
              <div className="bg-emerald-400 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[3][2] > 0 ? matrix[3][2] : ''}</div>
              <div className="bg-amber-400 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[3][3] > 0 ? matrix[3][3] : ''}</div>
              <div className="bg-orange-400 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[3][4] > 0 ? matrix[3][4] : ''}</div>
              
              {/* Row 5 (Impact 1) */}
              <div className="bg-emerald-700 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[4][0] > 0 ? matrix[4][0] : ''}</div>
              <div className="bg-emerald-600 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[4][1] > 0 ? matrix[4][1] : ''}</div>
              <div className="bg-emerald-500 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[4][2] > 0 ? matrix[4][2] : ''}</div>
              <div className="bg-emerald-400 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[4][3] > 0 ? matrix[4][3] : ''}</div>
              <div className="bg-amber-400 rounded flex items-center justify-center font-bold text-white shadow-sm">{matrix[4][4] > 0 ? matrix[4][4] : ''}</div>
            </div>
            <div className="flex justify-between text-[10px] text-slate-400 mt-2 font-bold px-4">
              <span>1</span><span>2</span><span>3</span><span>4</span><span>5</span>
            </div>
          </div>
        </div>
        <div className="flex justify-between items-center text-[10px] text-slate-400 mt-4 font-black">
          <span>التأثير (Impact) ↑</span>
          <span>الاحتمالية (Probability) →</span>
        </div>
      </div>
    );
  };

  return (
    <>
      <RiskPrintView 
        risks={filteredRisks} 
        categories={riskCategories} 
        statuses={riskStatuses} 
        strategies={riskTreatmentStrategies} 
      />
      <div className="h-[calc(100vh-4rem)] flex flex-col bg-slate-50 p-6 lg:p-8 overflow-y-auto print:hidden">
        
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 gap-4">
          <div>
            <h2 className="text-2xl font-black text-slate-800 flex items-center gap-3">
              <ShieldAlert className="w-7 h-7 text-primary-600" />
              إدارة المخاطر المؤسسية
            </h2>
            <p className="text-xs font-bold text-slate-500 mt-1 flex items-center gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
              متوافق مع معايير ISO 31000 و COSO ERM
            </p>
          </div>
          
          <div className="flex items-center gap-2">
            <div className="hidden sm:flex items-center gap-2 ml-4">
              <button onClick={handleExportPDF} className="p-2 bg-white border border-slate-200 text-slate-500 hover:text-slate-700 rounded-lg hover:bg-slate-50 transition-all shadow-sm" title="تصدير PDF / طباعة">
                <FileText className="w-4 h-4" />
              </button>
              <button onClick={handleExportExcel} className="p-2 bg-white border border-slate-200 text-slate-500 hover:text-emerald-600 rounded-lg hover:bg-emerald-50 transition-all shadow-sm" title="تصدير Excel">
                <FileSpreadsheet className="w-4 h-4" />
              </button>
            </div>
            <button 
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              className={`px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-black hover:bg-slate-50 flex items-center gap-2 transition-all shadow-sm ${isFilterOpen ? 'text-primary-600 border-primary-200 bg-primary-50' : 'text-slate-700'}`}
            >
              <Filter className="w-4 h-4" />
              <span className="hidden sm:inline">تصفية</span>
            </button>
            {hasPermission('risks', 'create') && (
              <button onClick={() => setIsFormOpen(true)} className="px-5 py-2.5 bg-primary-600 text-white rounded-xl text-sm font-black hover:bg-primary-700 flex items-center gap-2 transition-all shadow-md shadow-primary-500/20 active:scale-95">
                <Plus className="w-4 h-4" />
                تسجيل خطر جديد
              </button>
            )}
          </div>
        </div>

        {/* Filter Panel */}
        {isFilterOpen && (
          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6 flex flex-col sm:flex-row flex-wrap gap-4 animate-in fade-in slide-in-from-top-4">
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5">بحث</label>
              <input 
                type="text" 
                placeholder="ابحث بالعنوان أو الرمز..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-colors"
              />
            </div>
            <div className="w-full sm:w-40">
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5">الفئة</label>
              <select 
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-colors"
              >
                <option value="all">الكل</option>
                {riskCategories.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </div>
            <div className="w-full sm:w-40">
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5">الحالة</label>
              <select 
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-colors"
              >
                <option value="all">الكل</option>
                {riskStatuses.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </div>
            <div className="w-full sm:w-40">
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5">من تاريخ</label>
              <input 
                type="date" 
                value={filterStartDate}
                onChange={(e) => setFilterStartDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-colors"
              />
            </div>
            <div className="w-full sm:w-40">
              <label className="block text-[10px] font-black text-slate-500 uppercase tracking-wider mb-1.5">إلى تاريخ</label>
              <input 
                type="date" 
                value={filterEndDate}
                onChange={(e) => setFilterEndDate(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 transition-colors"
              />
            </div>
            {/* Reset Filters button */}
            {(searchQuery || filterCategory !== 'all' || filterStatus !== 'all' || filterStartDate || filterEndDate) && (
              <div className="flex items-end">
                <button 
                  onClick={() => {
                    setSearchQuery('');
                    setFilterCategory('all');
                    setFilterStatus('all');
                    setFilterStartDate('');
                    setFilterEndDate('');
                  }}
                  className="px-4 py-2 text-sm font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors h-[38px]"
                >
                  إعادة ضبط
                </button>
              </div>
            )}
          </div>
        )}

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 mb-6 border-b-2 border-slate-200 pb-px">
        {[
          { id: 'register', label: 'سجل المخاطر (Risk Register)', icon: <ShieldAlert className="w-4 h-4" /> },
          { id: 'heatmap', label: 'مصفوفة الخرائط الحرارية (Heatmaps)', icon: <Target className="w-4 h-4" /> },
          { id: 'dashboard', label: 'مؤشرات الأداء (KRIs)', icon: <Activity className="w-4 h-4" /> }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 px-6 py-3 text-sm font-black transition-all border-b-2 -mb-[2px] ${
              activeTab === tab.id 
                ? 'border-primary-600 text-primary-700 bg-primary-50/50 rounded-t-xl' 
                : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-t-xl'
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Area */}
      {activeTab === 'register' && (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead className="bg-slate-50 text-[10px] text-slate-500 uppercase tracking-wider font-black whitespace-nowrap">
                <tr>
                  <th className="px-4 py-4 border-b border-slate-200 text-right">معرّف الخطر</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-right min-w-[150px]">عنوان الخطر</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-right min-w-[200px]">وصف الخطر</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-right">الفئة</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-right">الجهة / الأصل</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-right">تاريخ التسجيل</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-center">الاحتمالية (متأصل)</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-center">الأثر (متأصل)</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-right">المستوى (متأصل)</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-right">استراتيجية المعالجة</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-right min-w-[200px]">خطة المعالجة</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-right">المالك المسؤول</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-right">تاريخ المراجعة</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-center">الاحتمالية (متبقي)</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-center">الأثر (متبقي)</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-right">المستوى (متبقي)</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-center">نسبة التحسن</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-right min-w-[150px]">مؤشر الخطر (KRI)</th>
                  <th className="px-4 py-4 border-b border-slate-200 text-right">الحالة</th>
                  <th className="px-4 py-4 border-b border-slate-200 w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                {filteredRisks.map(risk => (
                  <tr key={risk.id} className="hover:bg-slate-50 transition-colors group cursor-pointer" onClick={() => setSelectedRisk(risk)}>
                    <td className="px-4 py-3 align-middle font-mono text-slate-500 whitespace-nowrap">{risk.id}</td>
                    <td className="px-4 py-3 align-middle font-black text-slate-800">{risk.title}</td>
                    <td className="px-4 py-3 align-middle max-w-[200px] truncate" title={risk.description}>{risk.description}</td>
                    <td className="px-4 py-3 align-middle whitespace-nowrap"><span className="px-2 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600 font-bold">{getCategoryLabel(risk.categoryId)}</span></td>
                    <td className="px-4 py-3 align-middle whitespace-nowrap text-slate-600 font-medium">{risk.linkedAsset || '-'}</td>
                    <td className="px-4 py-3 align-middle whitespace-nowrap text-slate-500">{risk.creationDate}</td>
                    <td className="px-4 py-3 align-middle text-center font-black">{risk.inherentProbability}</td>
                    <td className="px-4 py-3 align-middle text-center font-black">{risk.inherentImpact}</td>
                    <td className="px-4 py-3 align-middle whitespace-nowrap">
                      <span className={`inline-flex items-center px-2 py-1 rounded-md text-[10px] font-black border ${levelColors[risk.inherentLevel]}`}>
                        {levelLabels[risk.inherentLevel]}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-middle whitespace-nowrap"><span className="text-[10px] font-black text-primary-600 bg-primary-50 px-2 py-0.5 rounded">{getStrategyLabel(risk.treatmentStrategyId || 'mitigate')}</span></td>
                    <td className="px-4 py-3 align-middle max-w-[200px] truncate" title={risk.mitigation || (risk.treatmentPlans?.[0]?.description || '-')}>{risk.mitigation || (risk.treatmentPlans?.[0]?.description || '-')}</td>
                    <td className="px-4 py-3 align-middle whitespace-nowrap text-slate-600 font-medium">{risk.actionOwner || '-'}</td>
                    <td className="px-4 py-3 align-middle whitespace-nowrap font-mono text-slate-500">{risk.dueDate || '-'}</td>
                    <td className="px-4 py-3 align-middle text-center font-black">{risk.residualProbability}</td>
                    <td className="px-4 py-3 align-middle text-center font-black">{risk.residualImpact}</td>
                    <td className="px-4 py-3 align-middle whitespace-nowrap">
                      <span className={`inline-flex items-center px-2 py-1 rounded-md text-[10px] font-black border ${levelColors[risk.residualLevel]}`}>
                        {levelLabels[risk.residualLevel]}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-middle text-emerald-600 font-black text-center whitespace-nowrap">
                      {Math.round(((risk.inherentProbability * risk.inherentImpact) - (risk.residualProbability * risk.residualImpact)) / (risk.inherentProbability * risk.inherentImpact) * 100)}%
                    </td>
                    <td className="px-4 py-3 align-middle max-w-[150px] truncate" title={risk.kri}>{risk.kri || '-'}</td>
                    <td className="px-4 py-3 align-middle whitespace-nowrap">
                      <span 
                        className="inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-black text-white shadow-sm"
                        style={{ backgroundColor: getStatusColor(risk.statusId) }}
                      >
                        {getStatusLabel(risk.statusId)}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-middle text-left">
                      <button 
                        onClick={(e) => { e.stopPropagation(); setSelectedRisk(risk); }}
                        className="p-1.5 text-slate-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                        title="عرض التفاصيل"
                      >
                        <Maximize2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'heatmap' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {renderHeatmap('inherent')}
          {renderHeatmap('residual')}
        </div>
      )}

      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <h3 className="text-xs font-black text-slate-500 mb-2">إجمالي المخاطر النشطة</h3>
              <p className="text-4xl font-black text-slate-800">{filteredRisks.length}</p>
            </div>
            <div className="bg-red-50 p-6 rounded-2xl shadow-sm border border-red-100">
              <h3 className="text-xs font-black text-red-600 mb-2">مخاطر حرجة (قبل المعالجة)</h3>
              <p className="text-4xl font-black text-red-700">
                {filteredRisks.filter(r => r.inherentLevel === 'critical').length}
              </p>
            </div>
            <div className="bg-orange-50 p-6 rounded-2xl shadow-sm border border-orange-100">
              <h3 className="text-xs font-black text-orange-600 mb-2">مخاطر مرتفعة (قبل المعالجة)</h3>
              <p className="text-4xl font-black text-orange-700">
                {filteredRisks.filter(r => r.inherentLevel === 'high').length}
              </p>
            </div>
            <div className="bg-emerald-50 p-6 rounded-2xl shadow-sm border border-emerald-100">
              <h3 className="text-xs font-black text-emerald-600 mb-2">المخاطر الحرجة (المتبقية)</h3>
              <p className="text-4xl font-black text-emerald-700">
                {filteredRisks.filter(r => r.residualLevel === 'critical').length}
              </p>
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <h3 className="text-sm font-black text-slate-800 mb-6">المخاطر حسب الفئة</h3>
              <div className="space-y-4">
                {riskCategories.map(cat => {
                  const count = filteredRisks.filter(r => r.categoryId === cat.id).length;
                  const percentage = filteredRisks.length > 0 ? (count / filteredRisks.length) * 100 : 0;
                  return (
                    <div key={cat.id}>
                      <div className="flex justify-between text-xs font-bold text-slate-600 mb-1">
                        <span>{cat.label}</span>
                        <span>{count}</span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all" style={{ width: `${percentage}%`, backgroundColor: cat.color }}></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <h3 className="text-sm font-black text-slate-800 mb-6">المخاطر حسب الحالة</h3>
              <div className="space-y-4">
                {riskStatuses.map(status => {
                  const count = filteredRisks.filter(r => r.statusId === status.id).length;
                  const percentage = filteredRisks.length > 0 ? (count / filteredRisks.length) * 100 : 0;
                  return (
                    <div key={status.id}>
                      <div className="flex justify-between text-xs font-bold text-slate-600 mb-1">
                        <span>{status.label}</span>
                        <span>{count}</span>
                      </div>
                      <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all" style={{ width: `${percentage}%`, backgroundColor: status.color }}></div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {isFormOpen && (
        <RiskForm 
          onClose={() => setIsFormOpen(false)}
          onSave={handleSaveRisk}
        />
      )}

      {selectedRisk && (
        <RiskDetailModal
          risk={selectedRisk}
          onClose={() => setSelectedRisk(null)}
          onUpdate={handleUpdateRisk}
        />
      )}
      </div>
    </>
  );
};
