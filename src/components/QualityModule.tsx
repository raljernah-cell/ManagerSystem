import React, { useState, useEffect } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip as RechartsTooltip, XAxis, YAxis, BarChart, Bar, Legend } from 'recharts';
import { ArrowUp, ShieldCheck, PlusCircle, FileSpreadsheet, ActivitySquare, UserMinus, FileWarning, X, Settings, Plus, Trash2, Edit2, Save, Activity, LayoutList, Printer } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { useOrgEntities } from '../api/reference';
import { useAuth } from '../context/AuthContext';
import { ActionPlan, DynamicRecord, db, initialRecordsDb, yearlyDataDb } from '../db/quality';
import { RegistrySchema, RegistryField, FieldType } from '../types';

// --- Icons Mapping ---
const iconMap: Record<string, React.FC<any>> = {
  UserMinus, FileWarning, ActivitySquare, ShieldCheck, Activity, LayoutList
};

const planStatusLabels: Record<ActionPlan['status'], string> = {
  pending: 'قيد الانتظار',
  'in-progress': 'قيد التنفيذ',
  completed: 'مكتملة',
};

export const QualityModule: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'daily-entry' | 'registries' | 'kpis' | 'results' | 'settings'>('dashboard');
  
  // App State
  const { schemas, setSchemas } = useSettings();
  const { departments: orgEntities } = useOrgEntities();
  const { hasPermission } = useAuth();
  const canEditQuality = hasPermission('quality', 'edit');
  const canDeleteQuality = hasPermission('quality', 'delete');
  const [records, setRecords] = useState<DynamicRecord[]>([]);
  const [actionPlans, setActionPlans] = useState<ActionPlan[]>([]);
  const [isLoadingDb, setIsLoadingDb] = useState(true);

  // DB Initialization: map the local schemas to server registries, then load.
  // Registry creation is best-effort (a read-only user cannot create one), and
  // neither list may be hidden because the other failed to load.
  useEffect(() => {
    let active = true;
    const initDb = async () => {
      try {
        await db.syncSchemas(schemas);
      } catch (e) {
        console.warn('quality schema sync failed; loading existing data', e);
      }
      const [loadedRecords, loadedPlans] = await Promise.allSettled([
        db.getRecords(),
        db.getActionPlans(),
      ]);
      if (!active) return;
      if (loadedRecords.status === 'fulfilled') setRecords(loadedRecords.value);
      else console.error('Failed to load quality records', loadedRecords.reason);
      if (loadedPlans.status === 'fulfilled') setActionPlans(loadedPlans.value);
      else console.error('Failed to load quality plans', loadedPlans.reason);
      setIsLoadingDb(false);
    };
    void initDb();
    return () => {
      active = false;
    };
  }, [schemas]);

  // Modals
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [activeKpiForPlan, setActiveKpiForPlan] = useState<{schemaId: string, name: string, gap: string} | null>(null);
  const [planFormData, setPlanFormData] = useState<Partial<ActionPlan>>({});
  
  // Dashboard Filters
  const [departmentFilter, setDepartmentFilter] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [reportViewMode, setReportViewMode] = useState<'aggregated' | 'departmental'>('aggregated');

  const departments = orgEntities.map(o => o.name);

  const applyFilters = (recs: DynamicRecord[]) => {
    return recs.filter(r => {
      const matchDept = departmentFilter ? r.department === departmentFilter : true;
      const createdAt = new Date(r.createdAt);
      const matchStart = startDate ? createdAt >= new Date(startDate) : true;
      const matchEnd = endDate ? createdAt <= new Date(endDate) : true;
      return matchDept && matchStart && matchEnd;
    });
  };

  const filteredDashboardRecords = applyFilters(records);
  
  // Registries View State
  const [activeSchemaId, setActiveSchemaId] = useState<string>(schemas[0]?.id || '');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null);
  const [baseFormData, setBaseFormData] = useState<Partial<DynamicRecord>>({});
  const [recordData, setRecordData] = useState<Record<string, any>>({});

  // Builder (Settings) State
  const [editingSchema, setEditingSchema] = useState<RegistrySchema | null>(null);
  const [newField, setNewField] = useState<Partial<RegistryField>>({ type: 'text', required: true });
  const { kpiCategories } = useSettings();

  const activeSchema = schemas.find(s => s.id === activeSchemaId) || schemas[0];
  const filteredRecords = applyFilters(records).filter(r => r.schemaId === activeSchema?.id);

  // --- Handlers for Registries ---

  const handleOpenModal = (schemaId?: string) => {
    if (schemaId) {
      setActiveSchemaId(schemaId);
    }
    setEditingRecordId(null);
    setBaseFormData({});
    setRecordData({});
    setIsModalOpen(true);
  };

  const handleEditRecord = (record: DynamicRecord) => {
    setActiveSchemaId(record.schemaId);
    setEditingRecordId(record.id);
    setBaseFormData({
      department: record.department,
      patientName: record.patientName,
      mrn: record.mrn,
      gender: record.gender,
      age: record.age,
      ageUnit: record.ageUnit,
      diagnosis: record.diagnosis,
    });
    setRecordData({ ...record.data });
    setIsModalOpen(true);
  };

  const handleDeleteRecord = (record: DynamicRecord) => {
    if (!confirm(`هل أنت متأكد من حذف السجل «${record.id}»؟`)) return;
    void (async () => {
      try {
        setRecords(await db.deleteRecord(record.id));
      } catch (error) {
        alert(error instanceof Error ? error.message : 'تعذر حذف السجل، يرجى المحاولة مرة أخرى.');
      }
    })();
  };

  const handleSaveRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSchema) return;

    const record: DynamicRecord = {
      id: editingRecordId ?? `REC-${Date.now().toString().slice(-5)}`,
      schemaId: activeSchema.id,
      department: baseFormData.department || '',
      patientName: baseFormData.patientName,
      mrn: baseFormData.mrn,
      gender: baseFormData.gender,
      age: baseFormData.age,
      ageUnit: baseFormData.ageUnit,
      diagnosis: baseFormData.diagnosis,
      data: recordData,
      createdAt: records.find(r => r.id === editingRecordId)?.createdAt ?? new Date().toISOString()
    };
    
    void (async () => {
      try {
        setRecords(editingRecordId
          ? await db.updateRecord(record)
          : await db.saveRecords([record, ...records]));
        setIsModalOpen(false);
        setEditingRecordId(null);
      } catch (error) {
        alert(error instanceof Error ? error.message : 'تعذر حفظ السجل، يرجى المحاولة مرة أخرى.');
      }
    })();
  };

  const handleOpenPlanModal = (schema: RegistrySchema, gap: string) => {
    setEditingPlanId(null);
    setActiveKpiForPlan({ schemaId: schema.id, name: schema.kpiName, gap });
    setPlanFormData({ identifiedGap: `انحراف بنسبة ${gap} عن المستهدف (${schema.target})` });
    setIsPlanModalOpen(true);
  };

  const handleEditPlan = (plan: ActionPlan) => {
    const schema = schemas.find(s => s.id === plan.schemaId);
    setEditingPlanId(plan.id);
    setActiveKpiForPlan({ schemaId: plan.schemaId, name: schema?.kpiName ?? plan.schemaId, gap: plan.identifiedGap });
    setPlanFormData({ ...plan });
    setIsPlanModalOpen(true);
  };

  const handleDeletePlan = (plan: ActionPlan) => {
    if (!confirm('هل أنت متأكد من حذف خطة العمل هذه؟')) return;
    void (async () => {
      try {
        setActionPlans(await db.deleteActionPlan(plan.id));
      } catch (error) {
        alert(error instanceof Error ? error.message : 'تعذر حذف خطة العمل، يرجى المحاولة مرة أخرى.');
      }
    })();
  };

  const handleSavePlan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeKpiForPlan) return;
    
    const plan: ActionPlan = {
      id: editingPlanId ?? `PLN-${Date.now().toString().slice(-4)}`,
      schemaId: activeKpiForPlan.schemaId,
      department: planFormData.department || '',
      identifiedGap: planFormData.identifiedGap || '',
      actionSteps: planFormData.actionSteps || '',
      assignedTo: planFormData.assignedTo || '',
      dueDate: planFormData.dueDate || '',
      status: planFormData.status ?? 'pending',
      createdAt: actionPlans.find(p => p.id === editingPlanId)?.createdAt ?? new Date().toISOString()
    };
    
    void (async () => {
      try {
        setActionPlans(editingPlanId
          ? await db.updateActionPlan(plan)
          : await db.saveActionPlans([...actionPlans, plan]));
        setIsPlanModalOpen(false);
        setEditingPlanId(null);
        setActiveKpiForPlan(null);
        setPlanFormData({});
      } catch (error) {
        alert(error instanceof Error ? error.message : 'تعذر حفظ خطة العمل، يرجى المحاولة مرة أخرى.');
      }
    })();
  };

  const renderReportTable = (title: string, countStr: string, groupSchemas: RegistrySchema[], overrideDeptFilter?: string) => {
    if (groupSchemas.length === 0) return null;
    return (
      <div key={title} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden mb-8 print:break-inside-avoid print:shadow-none print:border-slate-300">
        <div className="bg-slate-800 px-6 py-3 border-b border-slate-200 flex items-center gap-3 print:bg-slate-100 print:border-b-2 print:border-slate-800">
          <div className="w-1.5 h-5 bg-primary-400 rounded-full print:bg-slate-800"></div>
          <h3 className="text-base font-black text-white print:text-slate-800">{title}</h3>
          <span className="bg-white/10 text-white/80 px-2.5 py-0.5 rounded-lg text-xs font-bold mr-auto print:bg-slate-200 print:text-slate-700">{countStr}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse min-w-[1000px]">
            <thead className="bg-slate-50 text-[10px] text-slate-500 uppercase tracking-wider font-black whitespace-nowrap print:bg-white print:border-b print:border-slate-300">
              <tr>
                <th className="px-6 py-4 border-b border-slate-200 text-center w-28">تاريخ التحديث</th>
                <th className="px-6 py-4 border-b border-slate-200">المؤشر المخصص</th>
                <th className="px-6 py-4 border-b border-slate-200">السجل المرتبط</th>
                <th className="px-6 py-4 border-b border-slate-200">الجهة المالكة</th>
                <th className="px-6 py-4 border-b border-slate-200 text-center w-24">المستهدف</th>
                <th className="px-6 py-4 border-b border-slate-200 text-center w-24">الحالات</th>
                <th className="px-6 py-4 border-b border-slate-200 text-center w-28">النتيجة</th>
                <th className="px-6 py-4 border-b border-slate-200 text-center w-28">الانحراف</th>
                <th className="px-6 py-4 border-b border-slate-200 text-center w-32 print:hidden">خطة التطوير</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm print:divide-slate-200">
              {groupSchemas.map((schema) => {
                const baseFiltered = records.filter(r => {
                  const dept = overrideDeptFilter !== undefined ? overrideDeptFilter : departmentFilter;
                  const matchDept = dept ? r.department === dept : true;
                  const createdAt = new Date(r.createdAt);
                  const matchStart = startDate ? createdAt >= new Date(startDate) : true;
                  const matchEnd = endDate ? createdAt <= new Date(endDate) : true;
                  return matchDept && matchStart && matchEnd;
                });
                const schemaRecords = baseFiltered.filter(r => r.schemaId === schema.id);
                const recordCount = schemaRecords.length;
                
                const calculateResult = () => {
                  if (!schema.numerator || !schema.denominator || schemaRecords.length === 0) return '-';
                  try {
                    const latestRecord = schemaRecords[schemaRecords.length - 1];
                    const getFieldValue = (label: string) => {
                      const field = schema.fields.find(f => f.label === label);
                      return field ? parseFloat(latestRecord.data[field.id]) || 0 : 0;
                    };
                    const num = getFieldValue(schema.numerator);
                    const den = getFieldValue(schema.denominator);
                    const fact = parseFloat(schema.factor || '1') || 1;
                    if (den === 0) return '0.00';
                    const result = (num / den) * fact;
                    return result.toFixed(2);
                  } catch(e) { return 'خطأ'; }
                };
                
                const latestDate = schemaRecords.length > 0 ? new Date(schemaRecords[schemaRecords.length - 1].createdAt).toLocaleDateString('en-US') : '-';
                const resultStr = calculateResult();
                const targetVal = parseFloat(schema.target);
                const actualVal = parseFloat(resultStr);
                
                let isMeetingTarget = false;
                if (!isNaN(actualVal) && !isNaN(targetVal)) {
                  isMeetingTarget = schema.bestDirection === 'higher' ? actualVal >= targetVal : actualVal <= targetVal;
                }
                
                const devVal = !isNaN(actualVal) && !isNaN(targetVal) && targetVal !== 0 ? (((actualVal - targetVal) / targetVal) * 100).toFixed(1) : '0';
                const hasActivePlans = actionPlans.some(p => p.schemaId === schema.id && p.status !== 'completed');

                return (
                  <tr key={schema.id} className="hover:bg-slate-50/80 transition-colors print:hover:bg-white">
                    <td className="px-6 py-4 text-center font-mono text-slate-500 text-xs print:text-slate-800">{latestDate}</td>
                    <td className="px-6 py-4 font-black text-slate-800">{schema.kpiName}</td>
                    <td className="px-6 py-4 text-slate-600 font-medium">{schema.name}</td>
                    <td className="px-6 py-4 font-bold text-slate-600">{schema.owner}</td>
                    <td className="px-6 py-4 text-center font-black text-slate-700 dir-ltr bg-slate-50/50 print:bg-white">{schema.target}</td>
                    <td className="px-6 py-4 text-center font-black text-primary-700 bg-primary-50/20 print:bg-white print:text-slate-800">{recordCount}</td>
                    <td className="px-6 py-4 text-center font-black text-slate-800 bg-slate-50/50 print:bg-white">{resultStr}</td>
                    <td className="px-6 py-4 text-center">
                      {isNaN(actualVal) || isNaN(targetVal) || targetVal === 0 ? '-' : (
                        <div className={`inline-flex items-center justify-center px-3 py-1 rounded-lg text-xs font-black ${isMeetingTarget ? 'bg-emerald-100 text-emerald-700 print:border print:border-emerald-200' : 'bg-rose-100 text-rose-700 print:border print:border-rose-200'}`}>
                          {devVal > '0' ? '+' : ''}{devVal}%
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center print:hidden">
                      {!isMeetingTarget && !isNaN(actualVal) ? (
                        <button 
                          onClick={() => handleOpenPlanModal(schema, devVal)}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-black transition-colors ${hasActivePlans ? 'bg-amber-100 text-amber-700 hover:bg-amber-200' : 'bg-primary-100 text-primary-700 hover:bg-primary-200'}`}
                        >
                          {hasActivePlans ? 'تحديث الخطة' : 'إنشاء خطة تطوير'}
                        </button>
                      ) : (
                        <span className="text-emerald-500 text-[10px] font-bold">محقق</span>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // --- Handlers for Builder (Settings) ---

  const handleCreateNewSchema = () => {
    setEditingSchema({
      id: `schema-${Date.now()}`,
      name: 'سجل جديد',
      iconName: 'LayoutList',
      includePatientInfo: true,
      kpiName: 'مؤشر السجل الجديد',
      target: '100%',
      category: 'عام',
      owner: 'الإدارة',
      fields: []
    });
  };

  const handleEditSchema = (schema: RegistrySchema) => {
    // Clone schema to avoid direct mutation
    setEditingSchema(JSON.parse(JSON.stringify(schema)));
  };

  const handleDeleteSchema = (id: string) => {
    if (confirm('هل أنت متأكد من حذف هذا السجل والمؤشر المرتبط به؟')) {
      setSchemas(schemas.filter(s => s.id !== id));
      if (activeSchemaId === id) {
        setActiveSchemaId(schemas[0]?.id || '');
      }
    }
  };

  const handleSaveSchema = () => {
    if (!editingSchema) return;
    
    const exists = schemas.some(s => s.id === editingSchema.id);
    if (exists) {
      setSchemas(schemas.map(s => s.id === editingSchema.id ? editingSchema : s));
    } else {
      setSchemas([...schemas, editingSchema]);
      if (!activeSchemaId) setActiveSchemaId(editingSchema.id);
    }
    setEditingSchema(null);
  };

  const handleAddField = () => {
    if (!editingSchema || !newField.label) return;
    const fieldToAdd: RegistryField = {
      id: `f-${Date.now()}`,
      label: newField.label,
      type: newField.type as FieldType,
      options: newField.options || '',
      required: newField.required || false
    };
    
    setEditingSchema({
      ...editingSchema,
      fields: [...editingSchema.fields, fieldToAdd]
    });
    
    setNewField({ type: 'text', required: true, label: '', options: '' });
  };

  const handleRemoveField = (fieldId: string) => {
    if (!editingSchema) return;
    setEditingSchema({
      ...editingSchema,
      fields: editingSchema.fields.filter(f => f.id !== fieldId)
    });
  };

  return (
    <div className="h-[calc(100vh-4rem)] flex flex-col bg-slate-50 p-6 lg:p-8 overflow-y-auto">
      
      {/* Header */}
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-black text-slate-800 tracking-tight mb-1">المنصة الديناميكية للجودة والسجلات</h1>
          <p className="text-sm font-medium text-slate-500">نظام مرن لإنشاء السجلات السريرية، المؤشرات، وتخصيص الأعمدة والمتطلبات</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-2 bg-white p-1.5 rounded-xl border border-slate-200 shadow-sm">
          <button onClick={() => setActiveTab('dashboard')} className={`px-4 py-2 text-sm font-black rounded-lg transition-all flex items-center gap-2 ${activeTab === 'dashboard' ? 'bg-primary-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}>
            <ActivitySquare className="w-4 h-4" /> لوحة القيادة
          </button>
          <button onClick={() => setActiveTab('daily-entry')} className={`px-4 py-2 text-sm font-black rounded-lg transition-all flex items-center gap-2 ${activeTab === 'daily-entry' ? 'bg-primary-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}>
            <PlusCircle className="w-4 h-4" /> الإدخال اليومي
          </button>
          <button onClick={() => setActiveTab('registries')} className={`px-4 py-2 text-sm font-black rounded-lg transition-all flex items-center gap-2 ${activeTab === 'registries' ? 'bg-primary-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}>
            <FileSpreadsheet className="w-4 h-4" /> السجلات الطبية
          </button>
          <button onClick={() => setActiveTab('results')} className={`px-4 py-2 text-sm font-black rounded-lg transition-all flex items-center gap-2 ${activeTab === 'results' ? 'bg-primary-500 text-white shadow-sm' : 'text-slate-500 hover:text-slate-700 hover:bg-slate-50'}`}>
            <ShieldCheck className="w-4 h-4" /> مركز المؤشرات (KPIs)
          </button>
        </div>
      </div>

      {activeTab === 'dashboard' && (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          {/* Filters */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap gap-4 items-end">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-500 uppercase">القسم / الإدارة</label>
              <select value={departmentFilter} onChange={e => setDepartmentFilter(e.target.value)} className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-primary-500">
                <option value="">كل الإدارات</option>
                {departments.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-500 uppercase">من تاريخ</label>
              <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-primary-500" />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-500 uppercase">إلى تاريخ</label>
              <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-primary-500" />
            </div>
            <button onClick={() => {setDepartmentFilter(''); setStartDate(''); setEndDate('');}} className="px-4 py-2 text-sm font-bold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors">إعادة تعيين</button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-primary-50 rounded-bl-full -z-10 transition-transform group-hover:scale-110"></div>
              <div className="flex justify-between items-start mb-4">
                <div className="p-3 bg-primary-100 text-primary-600 rounded-xl"><ShieldCheck className="w-6 h-6" /></div>
                <span className="flex items-center text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg"><ArrowUp className="w-3 h-3 ml-1" /> 2.4%</span>
              </div>
              <h3 className="text-sm font-black text-slate-500 mb-1">معدل الامتثال العام</h3>
              <p className="text-3xl font-black text-slate-800">96.8%</p>
            </div>
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-50 rounded-bl-full -z-10 transition-transform group-hover:scale-110"></div>
              <div className="flex justify-between items-start mb-4">
                <div className="p-3 bg-indigo-100 text-indigo-600 rounded-xl"><LayoutList className="w-6 h-6" /></div>
              </div>
              <h3 className="text-sm font-black text-slate-500 mb-1">إجمالي السجلات المُنشأة</h3>
              <p className="text-3xl font-black text-slate-800">{schemas.length}</p>
            </div>
            <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-50 rounded-bl-full -z-10 transition-transform group-hover:scale-110"></div>
              <div className="flex justify-between items-start mb-4">
                <div className="p-3 bg-emerald-100 text-emerald-600 rounded-xl"><Activity className="w-6 h-6" /></div>
              </div>
              <h3 className="text-sm font-black text-slate-500 mb-1">إجمالي الحالات المدخلة</h3>
              <p className="text-3xl font-black text-slate-800">{filteredDashboardRecords.length}</p>
            </div>
          </div>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <h2 className="text-lg font-black text-slate-800 mb-6">مؤشر الامتثال ورضا المرضى السنوي</h2>
              <div className="h-72" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={yearlyDataDb} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorCompliance" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.3}/><stop offset="95%" stopColor="#0ea5e9" stopOpacity={0}/></linearGradient>
                      <linearGradient id="colorPatient" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/><stop offset="95%" stopColor="#10b981" stopOpacity={0}/></linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <RechartsTooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                    <Legend verticalAlign="top" height={36} wrapperStyle={{ fontSize: '12px', fontWeight: 'bold' }} />
                    <Area type="monotone" dataKey="compliance" name="نسبة الامتثال" stroke="#0ea5e9" strokeWidth={3} fillOpacity={1} fill="url(#colorCompliance)" />
                    <Area type="monotone" dataKey="patientSat" name="رضا المرضى" stroke="#10b981" strokeWidth={3} fillOpacity={1} fill="url(#colorPatient)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <h2 className="text-lg font-black text-slate-800 mb-6">موقف المؤشرات الحالي</h2>
              <div className="h-72" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={schemas.map(s => {
                    const latestRecords = filteredDashboardRecords.filter(r => r.schemaId === s.id);
                    const latestValue = latestRecords.length > 0 ? parseFloat(latestRecords[latestRecords.length - 1].data[s.fields[0]?.id] || 0) : 0;
                    return { name: s.kpiName, value: latestValue, target: parseFloat(s.target) || 80 };
                  })} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#64748b' }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                    <RechartsTooltip contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                    <Bar dataKey="value" name="النتيجة الفعلية" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="target" name="المستهدف" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

        </div>
      )}

      {activeTab === 'results' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex-1 flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-500">
          <div className="p-6 border-b border-slate-100 space-y-4">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-lg font-black text-slate-800 mb-1">نتائج المؤشرات</h2>
                <p className="text-xs text-slate-500 font-medium">عرض تفصيلي لنتائج المؤشرات المؤسسية</p>
              </div>
              <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 text-slate-600 hover:text-primary-600 hover:border-primary-200 hover:bg-primary-50 rounded-xl text-sm font-bold transition-colors shadow-sm">
                <Printer className="w-4 h-4" /> معاينة الطباعة
              </button>
            </div>
            
            {/* Filters */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap gap-4 items-end">
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-500 uppercase">القسم / الإدارة</label>
                <select disabled={reportViewMode === 'departmental'} value={departmentFilter} onChange={e => setDepartmentFilter(e.target.value)} className={`px-4 py-2 border rounded-xl text-sm font-bold outline-none focus:border-primary-500 ${reportViewMode === 'departmental' ? 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed' : 'bg-slate-50 border-slate-200 text-slate-700'}`}>
                  <option value="">كل الإدارات</option>
                  {departments.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-500 uppercase">من تاريخ</label>
                <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-primary-500" />
              </div>
              <div className="space-y-1">
                <label className="text-[10px] font-black text-slate-500 uppercase">إلى تاريخ</label>
                <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-primary-500" />
              </div>
              
              <div className="space-y-1 mr-auto">
                <label className="text-[10px] font-black text-slate-500 uppercase">طريقة العرض</label>
                <div className="flex bg-slate-100 p-1 rounded-xl">
                  <button onClick={() => setReportViewMode('aggregated')} className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-colors ${reportViewMode === 'aggregated' ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>عرض تجميعي</button>
                  <button onClick={() => setReportViewMode('departmental')} className={`px-4 py-1.5 text-xs font-bold rounded-lg transition-colors ${reportViewMode === 'departmental' ? 'bg-white text-primary-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>تفصيل بالأقسام</button>
                </div>
              </div>

              <button onClick={() => {setDepartmentFilter(''); setStartDate(''); setEndDate('');}} className="px-4 py-2 text-sm font-bold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors">إعادة تعيين</button>
            </div>
          </div>
          <div className="overflow-y-auto flex-1 p-6 space-y-8 bg-slate-50/50">
            {actionPlans.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden print:hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-3">
                  <div className="w-1.5 h-5 bg-amber-400 rounded-full"></div>
                  <h3 className="text-base font-black text-slate-800">خطط العمل التطويرية</h3>
                  <span className="px-2.5 py-0.5 bg-slate-100 text-slate-600 rounded-lg text-xs font-bold">{actionPlans.length}</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-right border-collapse min-w-[1000px]">
                    <thead className="bg-slate-50 text-[10px] text-slate-500 uppercase tracking-wider font-black whitespace-nowrap">
                      <tr>
                        <th className="px-5 py-3 border-b border-slate-200">المؤشر</th>
                        <th className="px-5 py-3 border-b border-slate-200">القسم</th>
                        <th className="px-5 py-3 border-b border-slate-200">الفجوة المرصودة</th>
                        <th className="px-5 py-3 border-b border-slate-200">المسؤول</th>
                        <th className="px-5 py-3 border-b border-slate-200 text-center">الاستحقاق</th>
                        <th className="px-5 py-3 border-b border-slate-200 text-center">الحالة</th>
                        <th className="px-5 py-3 border-b border-slate-200 text-center">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                      {actionPlans.map(plan => {
                        const schema = schemas.find(s => s.id === plan.schemaId);
                        return (
                          <tr key={plan.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-5 py-4 font-black text-slate-800 whitespace-nowrap">{schema?.name ?? plan.schemaId}</td>
                            <td className="px-5 py-4 font-bold text-slate-600 whitespace-nowrap">{plan.department}</td>
                            <td className="px-5 py-4 text-slate-600 max-w-[220px] truncate" title={plan.identifiedGap}>{plan.identifiedGap}</td>
                            <td className="px-5 py-4 font-bold text-slate-600 whitespace-nowrap">{plan.assignedTo || '-'}</td>
                            <td className="px-5 py-4 text-center font-mono text-slate-600 whitespace-nowrap">{plan.dueDate || '-'}</td>
                            <td className="px-5 py-4 text-center whitespace-nowrap">
                              <span className={`inline-flex px-2.5 py-1 rounded-lg text-[10px] font-black ${
                                plan.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : plan.status === 'in-progress' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-600'
                              }`}>
                                {planStatusLabels[plan.status]}
                              </span>
                            </td>
                            <td className="px-5 py-4 whitespace-nowrap">
                              <div className="flex items-center justify-center gap-1">
                                {canEditQuality && (
                                  <button onClick={() => handleEditPlan(plan)} title="تعديل الخطة" className="p-2 text-slate-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors">
                                    <Edit2 className="w-4 h-4" />
                                  </button>
                                )}
                                {canDeleteQuality && (
                                  <button onClick={() => handleDeletePlan(plan)} title="حذف الخطة" className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors">
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {schemas.length === 0 ? (
              <div className="text-center py-12 text-slate-400 bg-white rounded-2xl border border-slate-200">لا توجد مؤشرات، يرجى بناء سجل من الإعدادات</div>
            ) : (
              reportViewMode === 'aggregated' ? (
                Array.from(new Set(schemas.map(s => s.category))).map(category => {
                  const categoryStr = category as string;
                  const categorySchemas = schemas.filter(s => s.category === categoryStr);
                  return renderReportTable(categoryStr, `${categorySchemas.length} مؤشرات`, categorySchemas);
                })
              ) : (
                departments.map(dept => {
                  const deptSchemas = schemas.filter(s => s.owner === dept);
                  if (deptSchemas.length === 0) return null;
                  return (
                    <div key={dept} className="print:break-before-page">
                      <div className="mb-6 hidden print:block">
                        <h1 className="text-2xl font-black text-slate-800">{dept}</h1>
                        <p className="text-sm font-bold text-slate-500 mt-1">تقرير أداء المؤشرات التفصيلي</p>
                      </div>
                      {renderReportTable(`مؤشرات ${dept}`, `${deptSchemas.length} مؤشرات`, deptSchemas, dept)}
                    </div>
                  );
                })
              )
            )}
          </div>
        </div>
      )}

      {activeTab === 'daily-entry' && (
        <div className="flex flex-col h-full animate-in fade-in slide-in-from-bottom-4 duration-500 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <h2 className="text-lg font-black text-slate-800 mb-2">تسجيل حالة جديدة</h2>
            <p className="text-sm text-slate-500 font-medium mb-6">اختر السجل المراد إدخال بيانات فيه من القائمة أدناه ليتم توجيهها للقسم المختص.</p>
            
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {schemas.map(schema => {
                const Icon = iconMap[schema.iconName] || iconMap.ActivitySquare;
                return (
                  <div key={schema.id} className="group bg-slate-50 border border-slate-200 rounded-2xl p-5 hover:bg-primary-50 hover:border-primary-200 transition-all cursor-pointer" onClick={() => handleOpenModal(schema.id)}>
                    <div className="flex items-start justify-between mb-4">
                      <div className="w-12 h-12 bg-white rounded-xl shadow-sm flex items-center justify-center text-primary-600 group-hover:bg-primary-600 group-hover:text-white transition-colors">
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-[10px] font-bold text-slate-500">{schema.category}</span>
                    </div>
                    <h3 className="text-base font-black text-slate-800 mb-1 group-hover:text-primary-700 transition-colors">{schema.name}</h3>
                    <p className="text-xs text-slate-500 font-medium line-clamp-2">المالك: {schema.owner}</p>
                    <div className="mt-4 flex items-center text-sm font-bold text-primary-600">
                      <PlusCircle className="w-4 h-4 ml-1.5" /> إضافة حالة
                    </div>
                  </div>
                );
              })}
              {schemas.length === 0 && (
                <div className="col-span-full py-12 text-center border-2 border-dashed border-slate-200 rounded-2xl">
                  <LayoutList className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                  <p className="text-slate-500 font-medium">لا توجد سجلات متاحة حالياً. يرجى إعدادها من الإعدادات.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'registries' && (
        <div className="flex flex-col h-full animate-in fade-in slide-in-from-bottom-4 duration-500 gap-4">
          
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap gap-4 items-end">
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-500 uppercase">القسم / الإدارة</label>
              <select value={departmentFilter} onChange={e => setDepartmentFilter(e.target.value)} className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-primary-500">
                <option value="">كل الإدارات</option>
                {departments.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-500 uppercase">من تاريخ</label>
              <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-primary-500" />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black text-slate-500 uppercase">إلى تاريخ</label>
              <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} className="px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-primary-500" />
            </div>
            <button onClick={() => {setDepartmentFilter(''); setStartDate(''); setEndDate('');}} className="px-4 py-2 text-sm font-bold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors">إعادة تعيين</button>
          </div>

          {schemas.length === 0 ? (
            <div className="flex-1 bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col items-center justify-center p-12 text-center">
              <LayoutList className="w-16 h-16 text-slate-200 mb-4" />
              <h2 className="text-xl font-black text-slate-800 mb-2">لا توجد سجلات مُعرفة حالياً</h2>
              <p className="text-slate-500 max-w-md mx-auto mb-6">يمكنك بناء سجلاتك السريرية وتخصيص الأعمدة المطلوبة لكل سجل من خلال أداة "بناء السجلات" في الإعدادات.</p>
              <button onClick={() => setActiveTab('settings')} className="px-6 py-3 bg-primary-600 text-white rounded-xl font-bold hover:bg-primary-700">الذهاب إلى الإعدادات</button>
            </div>
          ) : (
            <>
              {/* Dynamic Tabs generated from Configured Schemas */}
              <div className="flex overflow-x-auto hide-scrollbar gap-2 pb-2">
                {schemas.map(schema => {
                  const Icon = iconMap[schema.iconName] || iconMap.ActivitySquare;
                  return (
                    <button 
                      key={schema.id}
                      onClick={() => setActiveSchemaId(schema.id)}
                      className={`flex items-center gap-2 px-5 py-3 rounded-xl font-black text-sm transition-all whitespace-nowrap border ${
                        activeSchemaId === schema.id 
                        ? 'bg-slate-800 text-white border-slate-800 shadow-md' 
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {schema.name}
                    </button>
                  );
                })}
              </div>

              {activeSchema && (
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm flex flex-col flex-1 overflow-hidden min-h-[500px]">
                  <div className="p-6 border-b border-slate-100 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                      <h2 className="text-lg font-black text-slate-800">{activeSchema.name}</h2>
                      <p className="text-xs text-slate-500 font-medium mt-1">يغذي هذا السجل مؤشر: <strong className="text-primary-600">{activeSchema.kpiName}</strong></p>
                    </div>
                    <button onClick={handleOpenModal} className="px-5 py-2.5 bg-primary-600 hover:bg-primary-700 text-white font-black text-sm rounded-xl flex items-center gap-2 shadow-sm transition-colors whitespace-nowrap">
                      <PlusCircle className="w-4 h-4" /> إضافة حالة جديدة
                    </button>
                  </div>

                  {/* Dynamic Table built from schema fields */}
                  <div className="overflow-auto flex-1 bg-slate-50/30">
                    <table className="w-full text-right border-collapse min-w-[800px]">
                      <thead className="bg-slate-50 text-[10px] text-slate-500 uppercase tracking-wider font-black whitespace-nowrap sticky top-0 z-10 shadow-sm border-b border-slate-200">
                        <tr>
                          <th className="px-5 py-4">المرجع</th>
                          <th className="px-5 py-4">التاريخ</th>
                          <th className="px-5 py-4">القسم المعني</th>
                          {activeSchema.includePatientInfo && (
                            <>
                              <th className="px-5 py-4 text-center">MRN</th>
                              <th className="px-5 py-4">اسم المريض</th>
                              <th className="px-5 py-4">الجنس</th>
                              <th className="px-5 py-4">العمر</th>
                              <th className="px-5 py-4 min-w-[150px]">التشخيص</th>
                            </>
                          )}
                          {/* Render dynamic columns */}
                          {activeSchema.fields.map(field => (
                            <th key={field.id} className="px-5 py-4">{field.label}</th>
                          ))}
                          {(canEditQuality || canDeleteQuality) && (
                            <th className="px-5 py-4 text-center print:hidden">إجراءات</th>
                          )}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs text-slate-700 bg-white">
                        {filteredRecords.map((record) => (
                          <tr key={record.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-5 py-4 font-mono text-slate-400 whitespace-nowrap">{record.id}</td>
                            <td className="px-5 py-4 font-mono text-slate-600 whitespace-nowrap">{new Date(record.createdAt).toLocaleDateString('en-US')}</td>
                            <td className="px-5 py-4 font-bold text-slate-600 whitespace-nowrap">{record.department}</td>
                            {activeSchema.includePatientInfo && (
                              <>
                                <td className="px-5 py-4 font-mono font-bold text-slate-700 text-center whitespace-nowrap">{record.mrn}</td>
                                <td className="px-5 py-4 font-black text-slate-800 whitespace-nowrap">{record.patientName}</td>
                                <td className="px-5 py-4 text-slate-700 whitespace-nowrap">{record.gender}</td>
                                <td className="px-5 py-4 font-mono text-slate-700 whitespace-nowrap">{record.age} {record.ageUnit || 'سنة'}</td>
                                <td className="px-5 py-4 text-slate-500 truncate max-w-[150px]" title={record.diagnosis}>{record.diagnosis}</td>
                              </>
                            )}
                            {/* Render dynamic row cells */}
                            {activeSchema.fields.map(field => (
                              <td key={field.id} className={`px-5 py-4 whitespace-nowrap ${field.type === 'date' || field.type === 'datetime-local' ? 'font-mono' : 'font-medium text-slate-800'}`}>
                                {record.data[field.id] || '-'}
                              </td>
                            ))}
                            {(canEditQuality || canDeleteQuality) && (
                              <td className="px-5 py-4 whitespace-nowrap print:hidden">
                                <div className="flex items-center justify-center gap-1">
                                  {canEditQuality && (
                                    <button onClick={() => handleEditRecord(record)} title="تعديل السجل" className="p-2 text-slate-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors">
                                      <Edit2 className="w-4 h-4" />
                                    </button>
                                  )}
                                  {canDeleteQuality && (
                                    <button onClick={() => handleDeleteRecord(record)} title="حذف السجل" className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors">
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </td>
                            )}
                          </tr>
                        ))}
                        {filteredRecords.length === 0 && (
                          <tr>
                            <td colSpan={20} className="px-5 py-16 text-center text-slate-400 font-medium">لا توجد حالات مدخلة في هذا السجل حتى الآن</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Dynamic Data Entry Modal (Reads from Active Schema) */}
      {isModalOpen && activeSchema && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h2 className="text-lg font-black text-slate-800">
                {editingRecordId ? 'تعديل السجل' : 'إضافة سجل جديد'} - {activeSchema.name}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-rose-500 transition-colors p-1"><X className="w-5 h-5" /></button>
            </div>
            
            <div className="p-6 overflow-y-auto flex-1 bg-white">
              <form id="dynamic-registry-form" onSubmit={handleSaveRecord} className="space-y-8">
                
                <div className="space-y-2 max-w-md">
                  <label className="text-[11px] font-black text-slate-500 uppercase">القسم / الإدارة المعنية</label>
                  <select required value={baseFormData.department || ''} onChange={e => setBaseFormData({...baseFormData, department: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-primary-500 text-sm font-bold text-slate-700">
                    <option value="">-- اختر القسم --</option>
                    {orgEntities.map(org => <option key={org.id} value={org.name}>{org.name}</option>)}
                  </select>
                </div>

                {activeSchema.includePatientInfo && (
                  <div>
                    <h3 className="text-sm font-black text-slate-800 mb-4 flex items-center gap-2 border-b border-slate-100 pb-2">
                      <span className="w-6 h-6 rounded-md bg-primary-50 text-primary-600 flex items-center justify-center text-xs">1</span>
                      بيانات المريض الأساسية
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <label className="text-[11px] font-black text-slate-500 uppercase">الرقم الطبي (MRN)</label>
                        <input required type="text" value={baseFormData.mrn || ''} onChange={e => setBaseFormData({...baseFormData, mrn: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-primary-500 text-sm font-mono text-slate-700" />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[11px] font-black text-slate-500 uppercase">اسم المريض</label>
                        <input required type="text" value={baseFormData.patientName || ''} onChange={e => setBaseFormData({...baseFormData, patientName: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-primary-500 text-sm font-bold text-slate-700" />
                      </div>
                      <div className="space-y-2">
                        <label className="text-[11px] font-black text-slate-500 uppercase">الجنس</label>
                        <select required value={baseFormData.gender || ''} onChange={e => setBaseFormData({...baseFormData, gender: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-primary-500 text-sm font-bold text-slate-700">
                          <option value="">-- اختر --</option><option value="ذكر">ذكر</option><option value="أنثى">أنثى</option>
                        </select>
                      </div>
                      <div className="space-y-2">
                        <label className="text-[11px] font-black text-slate-500 uppercase">العمر</label>
                        <div className="flex gap-2">
                          <input required type="number" min="0" value={baseFormData.age || ''} onChange={e => setBaseFormData({...baseFormData, age: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-primary-500 text-sm font-mono text-slate-700" />
                          <select value={baseFormData.ageUnit || 'سنة'} onChange={e => setBaseFormData({...baseFormData, ageUnit: e.target.value})} className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-primary-500 text-sm font-bold text-slate-700">
                            <option value="سنة">سنة</option>
                            <option value="شهر">شهر</option>
                            <option value="يوم">يوم</option>
                          </select>
                        </div>
                      </div>
                      <div className="space-y-2 md:col-span-2">
                        <label className="text-[11px] font-black text-slate-500 uppercase">التشخيص</label>
                        <input type="text" value={baseFormData.diagnosis || ''} onChange={e => setBaseFormData({...baseFormData, diagnosis: e.target.value})} className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-primary-500 text-sm font-bold text-slate-700" />
                      </div>
                    </div>
                  </div>
                )}

                <div>
                  <h3 className="text-sm font-black text-slate-800 mb-4 flex items-center gap-2 border-b border-slate-100 pb-2">
                    <span className="w-6 h-6 rounded-md bg-primary-50 text-primary-600 flex items-center justify-center text-xs">{activeSchema.includePatientInfo ? '2' : '1'}</span>
                    الحقول المخصصة للسجل
                  </h3>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-50 p-5 rounded-2xl border border-slate-100">
                    {activeSchema.fields.map(field => (
                      <div key={field.id} className="space-y-2">
                        <label className="text-[11px] font-black text-slate-500 uppercase">
                          {field.label} {field.required && <span className="text-rose-500">*</span>}
                        </label>
                        
                        {field.type === 'select' ? (
                          <select 
                            required={field.required}
                            value={recordData[field.id] || ''}
                            onChange={(e) => setRecordData({...recordData, [field.id]: e.target.value})}
                            className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:border-primary-500 text-sm font-bold text-slate-700"
                          >
                            <option value="">-- اختر --</option>
                            {field.options?.split(',').map(opt => (
                              <option key={opt.trim()} value={opt.trim()}>{opt.trim()}</option>
                            ))}
                          </select>
                        ) : (
                          <input 
                            type={field.type}
                            required={field.required}
                            value={recordData[field.id] || ''}
                            onChange={(e) => setRecordData({...recordData, [field.id]: e.target.value})}
                            className={`w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl outline-none focus:border-primary-500 text-sm ${field.type === 'date' || field.type === 'datetime-local' ? 'font-mono' : 'font-bold'} text-slate-700`}
                          />
                        )}
                      </div>
                    ))}
                    {activeSchema.fields.length === 0 && (
                      <p className="text-sm text-slate-500 col-span-2">لا توجد حقول مخصصة مضافة لهذا السجل.</p>
                    )}
                  </div>
                </div>
              </form>
            </div>
            
            <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              <button type="button" onClick={() => setIsModalOpen(false)} className="px-6 py-2.5 text-sm font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors">إلغاء</button>
              <button type="submit" form="dynamic-registry-form" className="px-8 py-2.5 text-sm font-black text-white bg-primary-600 hover:bg-primary-700 rounded-xl shadow-sm transition-colors">
                {editingRecordId ? 'حفظ التعديلات' : 'حفظ الحالة'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Action Plan Modal */}
      {isPlanModalOpen && activeKpiForPlan && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-3xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <h2 className="text-lg font-black text-slate-800">
                {editingPlanId ? 'تعديل خطة التطوير' : 'خطة تطوير الأداء (Action Plan)'} - {activeKpiForPlan.name}
              </h2>
              <button onClick={() => setIsPlanModalOpen(false)} className="text-slate-400 hover:text-rose-500 transition-colors p-1"><X className="w-5 h-5" /></button>
            </div>
            
            <div className="p-6 overflow-y-auto max-h-[70vh]">
              <form id="action-plan-form" onSubmit={handleSavePlan} className="space-y-6">
                
                <div className="bg-rose-50 border border-rose-100 rounded-xl p-4 mb-6">
                  <h3 className="text-rose-800 font-bold text-sm mb-1">الفجوة المرصودة:</h3>
                  <p className="text-rose-600 font-medium text-sm">{activeKpiForPlan.gap}</p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-slate-500 uppercase">الإدارة / القسم المسؤول</label>
                    <select required value={planFormData.department || ''} onChange={e => setPlanFormData({...planFormData, department: e.target.value})} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-primary-500">
                      <option value="">-- اختر القسم --</option>
                      {orgEntities.map(org => <option key={org.id} value={org.name}>{org.name}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-slate-500 uppercase">الجهة أو الشخص المنفذ</label>
                    <input required type="text" value={planFormData.assignedTo || ''} onChange={e => setPlanFormData({...planFormData, assignedTo: e.target.value})} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-primary-500" placeholder="مثال: رئيس قسم التمريض" />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-500 uppercase">خطوات التحسين (Action Steps)</label>
                  <textarea required value={planFormData.actionSteps || ''} onChange={e => setPlanFormData({...planFormData, actionSteps: e.target.value})} className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-700 outline-none focus:border-primary-500 h-32 resize-none" placeholder="1. خطوة أولى...&#10;2. خطوة ثانية..." />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[11px] font-black text-slate-500 uppercase">تاريخ الإنجاز المستهدف (Due Date)</label>
                    <input required type="date" value={planFormData.dueDate || ''} onChange={e => setPlanFormData({...planFormData, dueDate: e.target.value})} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-mono text-slate-700 outline-none focus:border-primary-500" />
                  </div>
                  {editingPlanId && (
                    <div className="space-y-2">
                      <label className="text-[11px] font-black text-slate-500 uppercase">حالة الخطة</label>
                      <select value={planFormData.status || 'pending'} onChange={e => setPlanFormData({...planFormData, status: e.target.value as ActionPlan['status']})} className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm font-bold text-slate-700 outline-none focus:border-primary-500">
                        <option value="pending">قيد الانتظار</option>
                        <option value="in-progress">قيد التنفيذ</option>
                        <option value="completed">مكتملة</option>
                      </select>
                    </div>
                  )}
                </div>

              </form>
            </div>
            
            <div className="p-6 border-t border-slate-100 bg-slate-50 flex justify-end gap-3">
              {editingPlanId && canDeleteQuality && (
                <button type="button" onClick={() => { const plan = actionPlans.find(p => p.id === editingPlanId); if (!plan) return; setIsPlanModalOpen(false); handleDeletePlan(plan); }} className="mr-auto px-4 py-2.5 text-sm font-bold text-rose-600 bg-white border border-rose-200 hover:bg-rose-50 rounded-xl transition-colors flex items-center gap-2">
                  <Trash2 className="w-4 h-4" /> حذف الخطة
                </button>
              )}
              <button type="button" onClick={() => setIsPlanModalOpen(false)} className="px-6 py-2.5 text-sm font-bold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors">إلغاء</button>
              <button type="submit" form="action-plan-form" className="px-8 py-2.5 text-sm font-black text-white bg-primary-600 hover:bg-primary-700 rounded-xl shadow-sm transition-colors">
                {editingPlanId ? 'حفظ التعديلات' : 'حفظ خطة التطوير'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
