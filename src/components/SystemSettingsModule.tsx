import React, { useEffect, useState, useRef } from 'react';
import { Settings, User, Bell, Link2, Shield, Save, Check, X, Network, Plus, Trash2, Pencil, CheckSquare, ArrowRight, Users, Mail, Calendar, ShieldAlert, Activity, History } from 'lucide-react';
import { useSettings } from '../context/SettingsContext';
import { RegistryBuilder } from './RegistryBuilder';
import { currentUser } from '../data';
import { brandingLogoUrl, saveLogo, uploadFile } from '../api/storage';
import { UsersManagementTab } from './settings/UsersManagementTab';
import { RolesManagementTab } from './settings/RolesManagementTab';
import { AuditLogsManagementTab } from './settings/AuditLogsManagementTab';
import {
  TASK_DOMAINS,
  TaskLookupItem,
  createTaskLookup,
  deleteTaskLookup,
  loadTaskLookupItems,
  lookupRows,
  phaseLabel,
  phaseOf,
  refreshTaskLookups,
  statusPhaseOptions,
  updateTaskLookup,
} from '../api/taskLookups';
import { TaskPriority, TaskStatus, TaskType } from '../types';

/** An unknown stored phase cannot be shown in the select; fall back to the first one so a save repairs it. */
const phaseValue = (phase: string | undefined): string => {
  const phases = statusPhaseOptions();
  return phases.some((entry) => entry.value === phase) ? (phase as string) : phases[0].value;
};

export const SystemSettingsModule: React.FC = () => {
  const [activeTab, setActiveTab] = useState('general');
  const [viewMode, setViewMode] = useState<'grid' | 'detail'>('grid');
  const { 
    isAnnouncementEnabled: globalIsAnnouncementEnabled, 
    setIsAnnouncementEnabled: globalSetIsAnnouncementEnabled, 
    announcementText: globalAnnouncementText, 
    setAnnouncementText: globalSetAnnouncementText, 
    facilityName: globalFacilityName, 
    setFacilityName: globalSetFacilityName,
    facilityNameEn: globalFacilityNameEn,
    setFacilityNameEn: globalSetFacilityNameEn,
    affiliatedEntity: globalAffiliatedEntity,
    setAffiliatedEntity: globalSetAffiliatedEntity,
    affiliatedEntityEn: globalAffiliatedEntityEn,
    setAffiliatedEntityEn: globalSetAffiliatedEntityEn,
    departmentName: globalDepartmentName,
    setDepartmentName: globalSetDepartmentName,
    departmentNameEn: globalDepartmentNameEn,
    setDepartmentNameEn: globalSetDepartmentNameEn,
    countryName: globalCountryName,
    setCountryName: globalSetCountryName,
    countryNameEn: globalCountryNameEn,
    setCountryNameEn: globalSetCountryNameEn,
    logo: globalLogo,
    setLogo: globalSetLogo,
    primaryColor: globalPrimaryColor,
    setPrimaryColor: globalSetPrimaryColor,
    secondaryColor: globalSecondaryColor,
    setSecondaryColor: globalSetSecondaryColor,
    language: globalLanguage,
    setLanguage: globalSetLanguage,
    entityTypes: globalEntityTypes,
    setEntityTypes: globalSetEntityTypes,
    employeeSignatures: globalEmployeeSignatures,
    setEmployeeSignatures: globalSetEmployeeSignatures,
    taskSignatures: globalTaskSignatures,
    setTaskSignatures: globalSetTaskSignatures,
    employeeStatuses: globalEmployeeStatuses,
    setEmployeeStatuses: globalSetEmployeeStatuses,
    employeeRoles: globalEmployeeRoles,
    setEmployeeRoles: globalSetEmployeeRoles,
    roleCriteria: globalRoleCriteria,
    setRoleCriteria: globalSetRoleCriteria,
    reportSignatures: globalReportSignatures,
    setReportSignatures: globalSetReportSignatures,
    correspondenceTypes: globalCorrespondenceTypes,
    setCorrespondenceTypes: globalSetCorrespondenceTypes,
    correspondencePriorities: globalCorrespondencePriorities,
    setCorrespondencePriorities: globalSetCorrespondencePriorities,
    correspondenceStatuses: globalCorrespondenceStatuses,
    setCorrespondenceStatuses: globalSetCorrespondenceStatuses,
    correspondenceConfidentialities: globalCorrespondenceConfidentialities,
    setCorrespondenceConfidentialities: globalSetCorrespondenceConfidentialities
  } = useSettings();
  
  // Form State
  const [facilityName, setFacilityName] = useState(globalFacilityName);
  const [facilityNameEn, setFacilityNameEn] = useState(globalFacilityNameEn);
  const [affiliatedEntity, setAffiliatedEntity] = useState(globalAffiliatedEntity);
  const [affiliatedEntityEn, setAffiliatedEntityEn] = useState(globalAffiliatedEntityEn);
  const [departmentName, setDepartmentName] = useState(globalDepartmentName);
  const [departmentNameEn, setDepartmentNameEn] = useState(globalDepartmentNameEn);
  const [countryName, setCountryName] = useState(globalCountryName);
  const [countryNameEn, setCountryNameEn] = useState(globalCountryNameEn);
  const [isAnnouncementEnabled, setIsAnnouncementEnabled] = useState(globalIsAnnouncementEnabled);
  const [announcementText, setAnnouncementText] = useState(globalAnnouncementText);
  const [primaryColor, setPrimaryColor] = useState(globalPrimaryColor);
  const [secondaryColor, setSecondaryColor] = useState(globalSecondaryColor);
  const [logo, setLogo] = useState<string | null>(globalLogo);
  const [language, setLanguage] = useState(globalLanguage);
  const [timezone, setTimezone] = useState('Asia/Riyadh');
  const [employeeSignatures, setEmployeeSignatures] = useState(globalEmployeeSignatures);
  const [newEmployeeSignatureName, setNewEmployeeSignatureName] = useState('');
  const [newEmployeeSignatureRole, setNewEmployeeSignatureRole] = useState('');
  
  const [taskSignatures, setTaskSignatures] = useState(globalTaskSignatures);
  const [newTaskSignatureName, setNewTaskSignatureName] = useState('');
  const [newTaskSignatureRole, setNewTaskSignatureRole] = useState('');
  
  // Served by `GET /reference/lookups`; the API owns the vocabulary, so the
  // select never offers a phase the write guard would reject.
  const statusPhases = statusPhaseOptions();

  // Tasks Management State — these three lists live in `lookup_items` and are
  // edited through /lookups, so changes reach the task screens immediately.
  const [taskStatuses, setTaskStatuses] = useState<TaskStatus[]>([]);
  const [newStatusLabel, setNewStatusLabel] = useState('');
  const [newStatusColor, setNewStatusColor] = useState('#64748b');
  const [newStatusPhase, setNewStatusPhase] = useState<string>(statusPhases[0].value);
  const [editingStatusId, setEditingStatusId] = useState<string | null>(null);
  const [editingStatusLabel, setEditingStatusLabel] = useState('');
  const [editingStatusColor, setEditingStatusColor] = useState('#64748b');
  const [editingStatusPhase, setEditingStatusPhase] = useState<string>(statusPhases[0].value);

  const [taskTypes, setTaskTypes] = useState<TaskType[]>([]);
  const [newTypeLabel, setNewTypeLabel] = useState('');
  const [editingTypeId, setEditingTypeId] = useState<string | null>(null);
  const [editingTypeLabel, setEditingTypeLabel] = useState('');

  const [taskPriorities, setTaskPriorities] = useState<TaskPriority[]>([]);
  const [newPriorityLabel, setNewPriorityLabel] = useState('');
  const [newPriorityColor, setNewPriorityColor] = useState('#3b82f6');
  const [editingPriorityId, setEditingPriorityId] = useState<string | null>(null);
  const [editingPriorityLabel, setEditingPriorityLabel] = useState('');
  const [editingPriorityColor, setEditingPriorityColor] = useState('#3b82f6');

  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);

  const applyLookupRows = (items: TaskLookupItem[]) => {
    setTaskStatuses(
      lookupRows(items, TASK_DOMAINS.status).map((status) => ({
        id: status.id,
        label: status.label,
        color: status.color ?? '#64748b',
        phase: phaseOf(status),
      })),
    );
    setTaskTypes(lookupRows(items, TASK_DOMAINS.type).map((type) => ({ id: type.id, label: type.label })));
    setTaskPriorities(
      lookupRows(items, TASK_DOMAINS.priority).map((priority) => ({
        id: priority.id,
        label: priority.label,
        color: priority.color ?? '#64748b',
      })),
    );
  };

  useEffect(() => {
    let active = true;
    loadTaskLookupItems()
      .then((items) => {
        if (active) applyLookupRows(items);
      })
      .catch((error) => {
        if (active) setLookupError(error instanceof Error ? error.message : 'تعذر تحميل القوائم المرجعية');
      });
    return () => {
      active = false;
    };
  }, []);

  /** Each edit is saved to /lookups, then every task screen is refreshed. */
  const runLookup = async (action: () => Promise<unknown>) => {
    setLookupBusy(true);
    setLookupError(null);
    try {
      await action();
      applyLookupRows(await refreshTaskLookups());
    } catch (error) {
      setLookupError(error instanceof Error ? error.message : 'تعذر حفظ التغيير في القوائم المرجعية');
    } finally {
      setLookupBusy(false);
    }
  };

  const [employeeStatuses, setEmployeeStatuses] = useState(globalEmployeeStatuses);
  const [newEmployeeStatusLabel, setNewEmployeeStatusLabel] = useState('');
  const [newEmployeeStatusColor, setNewEmployeeStatusColor] = useState('#10b981');
  const [editingEmployeeStatusId, setEditingEmployeeStatusId] = useState<string | null>(null);
  const [editingEmployeeStatusLabel, setEditingEmployeeStatusLabel] = useState('');
  const [editingEmployeeStatusColor, setEditingEmployeeStatusColor] = useState('#10b981');

  const [employeeRoles, setEmployeeRoles] = useState(globalEmployeeRoles);
  const [newEmployeeRole, setNewEmployeeRole] = useState('');
  const [editingRoleIdx, setEditingRoleIdx] = useState<number | null>(null);
  const [editingRoleLabel, setEditingRoleLabel] = useState('');

  const [roleCriteria, setRoleCriteria] = useState(globalRoleCriteria);
  const [selectedRoleForCriteria, setSelectedRoleForCriteria] = useState(globalEmployeeRoles[0] || '');
  const [newCriteriaLabel, setNewCriteriaLabel] = useState('');
  const [reportSignatures, setReportSignatures] = useState(globalReportSignatures);
  
  // Correspondence Management State
  const [correspondenceTypes, setCorrespondenceTypes] = useState(globalCorrespondenceTypes);
  const [newCorrTypeLabel, setNewCorrTypeLabel] = useState('');
  const [newCorrTypeColor, setNewCorrTypeColor] = useState('#3b82f6');

  const [correspondencePriorities, setCorrespondencePriorities] = useState(globalCorrespondencePriorities);
  const [newCorrPriorityLabel, setNewCorrPriorityLabel] = useState('');
  const [newCorrPriorityColor, setNewCorrPriorityColor] = useState('#64748b');

  const [correspondenceStatuses, setCorrespondenceStatuses] = useState(globalCorrespondenceStatuses);
  const [newCorrStatusLabel, setNewCorrStatusLabel] = useState('');
  const [newCorrStatusColor, setNewCorrStatusColor] = useState('#3b82f6');

  const [correspondenceConfidentialities, setCorrespondenceConfidentialities] = useState(globalCorrespondenceConfidentialities);
  const [newCorrConfLabel, setNewCorrConfLabel] = useState('');
  const [newCorrConfColor, setNewCorrConfColor] = useState('#64748b');

  // Meetings Management State
  const { 
    meetingRooms: globalMeetingRooms, setMeetingRooms: globalSetMeetingRooms,
    meetingTypes: globalMeetingTypes, setMeetingTypes: globalSetMeetingTypes,
    meetingStatuses: globalMeetingStatuses, setMeetingStatuses: globalSetMeetingStatuses,
    meetingActionStatuses: globalMeetingActionStatuses, setMeetingActionStatuses: globalSetMeetingActionStatuses,
    meetingPriorityStatuses: globalMeetingPriorityStatuses, setMeetingPriorityStatuses: globalSetMeetingPriorityStatuses,
    meetingSignatures: globalMeetingSignatures, setMeetingSignatures: globalSetMeetingSignatures,
    riskCategories: globalRiskCategories, setRiskCategories: globalSetRiskCategories,
    riskStatuses: globalRiskStatuses, setRiskStatuses: globalSetRiskStatuses,
    riskTreatmentStrategies: globalRiskTreatmentStrategies, setRiskTreatmentStrategies: globalSetRiskTreatmentStrategies,
    kpiCategories: globalKpiCategories, setKpiCategories: globalSetKpiCategories
  } = useSettings();

  const [meetingRooms, setMeetingRooms] = useState(globalMeetingRooms);
  const [meetingTypes, setMeetingTypes] = useState(globalMeetingTypes);
  const [meetingStatuses, setMeetingStatuses] = useState(globalMeetingStatuses);
  const [meetingActionStatuses, setMeetingActionStatuses] = useState(globalMeetingActionStatuses);
  const [meetingPriorityStatuses, setMeetingPriorityStatuses] = useState(globalMeetingPriorityStatuses);
  const [meetingSignatures, setMeetingSignatures] = useState(globalMeetingSignatures);

  // Risk Management State
  const [riskCategories, setRiskCategories] = useState(globalRiskCategories);
  const [newRiskCategoryLabel, setNewRiskCategoryLabel] = useState('');
  
  const [riskStatuses, setRiskStatuses] = useState(globalRiskStatuses);
  const [newRiskStatusLabel, setNewRiskStatusLabel] = useState('');
  const [newRiskStatusColor, setNewRiskStatusColor] = useState('#3b82f6');
  
  const [riskTreatmentStrategies, setRiskTreatmentStrategies] = useState(globalRiskTreatmentStrategies);
  const [newTreatmentStrategyLabel, setNewTreatmentStrategyLabel] = useState('');
  
  // Quality Management State
  const [kpiCategories, setKpiCategories] = useState(globalKpiCategories);
  const [newKpiCategory, setNewKpiCategory] = useState('');
  
  // Organization State
  const [entityTypes, setEntityTypes] = useState(globalEntityTypes);
  const [newEntityName, setNewEntityName] = useState('');
  const [newEntityLevel, setNewEntityLevel] = useState(6);
  const [editingEntityId, setEditingEntityId] = useState<string | null>(null);
  const [editingEntityName, setEditingEntityName] = useState('');
  const [editingEntityLevel, setEditingEntityLevel] = useState(1);

  const handleAddEntityType = () => {
    if (newEntityName.trim()) {
      setEntityTypes([
        ...entityTypes, 
        { id: Date.now().toString(), name: newEntityName, level: newEntityLevel }
      ].sort((a, b) => a.level - b.level));
      setNewEntityName('');
      setNewEntityLevel(newEntityLevel + 1);
    }
  };

  const startEditingEntityType = (entity: {id: string, name: string, level: number}) => {
    setEditingEntityId(entity.id);
    setEditingEntityName(entity.name);
    setEditingEntityLevel(entity.level);
  };

  const cancelEditingEntityType = () => {
    setEditingEntityId(null);
  };

  const saveEditingEntityType = () => {
    if (editingEntityName.trim()) {
      setEntityTypes(entityTypes.map(e => 
        e.id === editingEntityId 
          ? { ...e, name: editingEntityName, level: editingEntityLevel }
          : e
      ).sort((a, b) => a.level - b.level));
      setEditingEntityId(null);
    }
  };

  const handleDeleteEntityType = (id: string) => {
    setEntityTypes(entityTypes.filter(e => e.id !== id));
  };
  
  // UI State
  const [showSuccess, setShowSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const tabs = [
    { id: 'general', label: 'إعدادات عامة', icon: Settings, description: 'تعديل اسم المنشأة، الشعار، الألوان، واللغة الافتراضية للنظام.' },
    { id: 'organization', label: 'الهيكل التنظيمي', icon: Network, description: 'إدارة أنواع الكيانات التنظيمية والتسلسل الهرمي للمؤسسة.' },
    { id: 'employees_settings', label: 'إدارة الموظفين', icon: Users, description: 'إدارة ملفات الموظفين، عقود العمل، الوثائق، وتوزيع الأدوار الوظيفية.' },
    { id: 'tasks_management', label: 'إدارة المهام', icon: CheckSquare, description: 'تخصيص حالات المهام، أنواعها، الأولويات، وسياسات سير العمل.' },
    { id: 'quality_management', label: 'إدارة الجودة والمؤشرات', icon: Activity, description: 'تكويد فئات المؤشرات السريرية والجودة وتخصيص السجلات.' },
    { id: 'correspondence_management', label: 'إدارة المراسلات', icon: Mail, description: 'تكويد أنواع المراسلات، درجات الأهمية، وحالات المعالجة.' },
    { id: 'meetings_management', label: 'إدارة الاجتماعات', icon: Calendar, description: 'تكويد قاعات الاجتماعات، أنواع الاجتماعات، وحالات الانعقاد.' },
    { id: 'risks_management', label: 'إدارة المخاطر', icon: ShieldAlert, description: 'إعدادات سجل المخاطر، التصنيفات، الحالات، واستراتيجيات المعالجة.' },
    { id: 'users', label: 'إدارة المستخدمين', icon: User, description: 'إضافة وتعديل حسابات المستخدمين، بيانات الدخول، والتعيين الوظيفي.' },
    { id: 'roles', label: 'الأدوار والصلاحيات التفصيلية', icon: Shield, description: 'تخصيص الأدوار، وتحديد صلاحيات العرض، الإضافة، التعديل، الحذف، والاعتماد لكافة الشاشات.' },
    { id: 'audit_logs', label: 'سجلات التدقيق والأمان (Audit Logs)', icon: History, description: 'تتبع شامل لعمليات المستخدمين (Create, Update, Delete, Approve) والشفافية الأمنية بالنظام.' },
    { id: 'notifications', label: 'الإشعارات', icon: Bell, description: 'إعدادات تنبيهات البريد الإلكتروني، إشعارات النظام، والجداول الزمنية.' },
    { id: 'integrations', label: 'الربط والتكامل', icon: Link2, description: 'ربط النظام مع خدمات خارجية وتفعيل واجهات برمجة التطبيقات.' },
    { id: 'security', label: 'الأمان', icon: Shield, description: 'إعدادات تسجيل الدخول الثنائي، سياسات كلمة المرور، وسجلات الدخول.' },
  ];

  const handleTabClick = (tabId: string) => {
    setActiveTab(tabId);
    setViewMode('detail');
  };

  const [logoBusy, setLogoBusy] = useState(false);
  const [logoError, setLogoError] = useState<string | null>(null);

  /** The bytes go to `FileObject`; the settings row only keeps `logoFileId`. */
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLogoBusy(true);
    setLogoError(null);
    try {
      const uploaded = await uploadFile(file);
      await saveLogo(uploaded.id);
      setLogo(brandingLogoUrl(Date.now()));
    } catch (error) {
      setLogoError(error instanceof Error ? error.message : 'تعذر رفع الشعار');
    } finally {
      setLogoBusy(false);
    }
  };

  const handleRemoveLogo = (e: React.MouseEvent) => {
    e.preventDefault();
    setLogoError(null);
    void saveLogo(null)
      .then(() => setLogo(null))
      .catch((error) => setLogoError(error instanceof Error ? error.message : 'تعذر حذف الشعار'))
      .finally(() => {
        if (fileInputRef.current) fileInputRef.current.value = '';
      });
  };

  const handleSave = () => {
    // Save to global context
    globalSetFacilityName(facilityName);
    globalSetFacilityNameEn(facilityNameEn);
    globalSetAffiliatedEntity(affiliatedEntity);
    globalSetAffiliatedEntityEn(affiliatedEntityEn);
    globalSetDepartmentName(departmentName);
    globalSetDepartmentNameEn(departmentNameEn);
    globalSetCountryName(countryName);
    globalSetCountryNameEn(countryNameEn);
    globalSetLogo(logo);
    globalSetIsAnnouncementEnabled(isAnnouncementEnabled);
    globalSetAnnouncementText(announcementText);
    globalSetPrimaryColor(primaryColor);
    globalSetSecondaryColor(secondaryColor);
    globalSetLanguage(language);
    globalSetEntityTypes(entityTypes);
    globalSetEmployeeSignatures(employeeSignatures);
    globalSetTaskSignatures(taskSignatures);
    globalSetEmployeeStatuses(employeeStatuses);
    globalSetEmployeeRoles(employeeRoles);
    globalSetRoleCriteria(roleCriteria);
    globalSetReportSignatures(reportSignatures);
    globalSetCorrespondenceTypes(correspondenceTypes);
    globalSetCorrespondencePriorities(correspondencePriorities);
    globalSetCorrespondenceStatuses(correspondenceStatuses);
    globalSetCorrespondenceConfidentialities(correspondenceConfidentialities);
    globalSetMeetingRooms(meetingRooms);
    globalSetMeetingTypes(meetingTypes);
    globalSetMeetingStatuses(meetingStatuses);
    globalSetMeetingActionStatuses(meetingActionStatuses);
    globalSetMeetingPriorityStatuses(meetingPriorityStatuses);
    globalSetMeetingSignatures(meetingSignatures);
    globalSetRiskCategories(riskCategories);
    globalSetRiskStatuses(riskStatuses);
    globalSetRiskTreatmentStrategies(riskTreatmentStrategies);
    globalSetKpiCategories(kpiCategories);

    // In a real app, this would save to a backend API
    console.log({
      facilityName,
      isAnnouncementEnabled,
      announcementText,
      primaryColor,
      secondaryColor,
      affiliatedEntity,
      logo,
      language,
      timezone,
      entityTypes
    });
    
    setShowSuccess(true);
    setTimeout(() => {
      setShowSuccess(false);
    }, 3000);
  };

  return (
    <div className="p-6">
      {/* Toast Notification */}
      {showSuccess && (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 bg-green-600 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 z-50 animate-in fade-in slide-in-from-top-4">
          <div className="bg-white/20 p-1 rounded-full">
            <Check className="w-5 h-5" />
          </div>
          <span className="font-bold">تم حفظ الإعدادات بنجاح</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 space-y-4 sm:space-y-0">
        <div className="flex items-center gap-4">
          {viewMode === 'detail' && (
            <button 
              onClick={() => setViewMode('grid')}
              className="p-2 hover:bg-slate-100 rounded-full transition-colors"
              title="العودة للقائمة"
            >
              <ArrowRight className="w-6 h-6 text-slate-500" />
            </button>
          )}
          <h2 className="text-xl font-bold text-slate-800 flex items-center">
            <Settings className="w-6 h-6 ml-2 text-primary-600" />
            {viewMode === 'grid' ? 'إعدادات النظام' : tabs.find(t => t.id === activeTab)?.label}
          </h2>
        </div>
        {viewMode === 'detail' && (
          <button 
            onClick={handleSave}
            className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg text-sm font-bold flex items-center transition-colors shadow-sm"
          >
            <Save className="w-4 h-4 ml-2" />
            حفظ التغييرات
          </button>
        )}
      </div>

      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleTabClick(tab.id)}
              className="group bg-white p-6 rounded-2xl shadow-sm border border-slate-200 hover:border-primary-300 hover:shadow-md transition-all text-right flex flex-col items-start"
            >
              <div className="w-12 h-12 bg-primary-50 rounded-xl flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                <tab.icon className="w-6 h-6 text-primary-600" />
              </div>
              <h3 className="font-bold text-slate-800 text-lg mb-2">{tab.label}</h3>
              <p className="text-sm text-slate-500 leading-relaxed line-clamp-2">{tab.description}</p>
            </button>
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-6 min-h-[500px] animate-in fade-in slide-in-from-left-4 duration-500">
          {activeTab === 'general' && (
            <div className="space-y-6">
              <h3 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4">إعدادات عامة</h3>
              
              <div className="space-y-4 max-w-2xl">
                <div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">اسم المنشأة (بالعربية)</label>
                      <input 
                        type="text" 
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100" 
                        value={facilityName}
                        onChange={(e) => setFacilityName(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">Facility Name (English)</label>
                      <input 
                        type="text" 
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100" 
                        value={facilityNameEn}
                        onChange={(e) => setFacilityNameEn(e.target.value)}
                        dir="ltr"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">الجهة التابعة لها (بالعربية)</label>
                      <input 
                        type="text" 
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100" 
                        value={affiliatedEntity}
                        onChange={(e) => setAffiliatedEntity(e.target.value)}
                        placeholder="وزارة الصحة" 
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">Affiliated Entity (English)</label>
                      <input 
                        type="text" 
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100" 
                        value={affiliatedEntityEn}
                        onChange={(e) => setAffiliatedEntityEn(e.target.value)}
                        dir="ltr"
                        placeholder="Ministry of Health" 
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">اسم الإدارة/المركز (بالعربية)</label>
                      <input 
                        type="text" 
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100" 
                        value={departmentName}
                        onChange={(e) => setDepartmentName(e.target.value)}
                        placeholder="إدارة الشؤون السريرية" 
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">Department Name (English)</label>
                      <input 
                        type="text" 
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100" 
                        value={departmentNameEn}
                        onChange={(e) => setDepartmentNameEn(e.target.value)}
                        dir="ltr"
                        placeholder="Clinical Affairs Department" 
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">اسم الدولة (بالعربية)</label>
                      <input 
                        type="text" 
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100" 
                        value={countryName}
                        onChange={(e) => setCountryName(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">Country Name (English)</label>
                      <input 
                        type="text" 
                        className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100" 
                        value={countryNameEn}
                        onChange={(e) => setCountryNameEn(e.target.value)}
                        dir="ltr"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100">
                  <h4 className="text-md font-bold text-slate-800 mb-4">شريط الإعلانات أعلى النظام</h4>
                  <div className="space-y-4">
                    <label className="flex items-center gap-3 cursor-pointer p-3 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors">
                      <input 
                        type="checkbox" 
                        checked={isAnnouncementEnabled}
                        onChange={(e) => setIsAnnouncementEnabled(e.target.checked)}
                        className="w-4 h-4 text-primary-600 rounded border-slate-300 focus:ring-primary-500"
                      />
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-slate-800">تفعيل شريط الإعلانات</span>
                        <span className="text-xs text-slate-500">سيتم عرض شريط بارز أعلى النظام يحتوي على رسالة هامة.</span>
                      </div>
                    </label>

                    {isAnnouncementEnabled && (
                      <div>
                        <label className="block text-sm font-bold text-slate-700 mb-2">نص الإعلان</label>
                        <input 
                          type="text" 
                          className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100" 
                          value={announcementText}
                          onChange={(e) => setAnnouncementText(e.target.value)}
                          placeholder="اكتب نص الإعلان هنا..." 
                        />
                      </div>
                    )}
                  </div>
                </div>
                
                <div className="pt-4 border-t border-slate-100">
                  <h4 className="text-md font-bold text-slate-800 mb-4">ألوان النظام</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">اللون الرئيسي</label>
                      <div className="flex items-center gap-3">
                        <input 
                          type="color" 
                          value={primaryColor}
                          onChange={(e) => setPrimaryColor(e.target.value)}
                          className="w-10 h-10 rounded border border-slate-200 cursor-pointer p-1"
                        />
                        <input 
                          type="text" 
                          value={primaryColor}
                          onChange={(e) => setPrimaryColor(e.target.value)}
                          className="flex-1 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 text-left font-mono"
                          dir="ltr"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-bold text-slate-700 mb-2">اللون الفرعي</label>
                      <div className="flex items-center gap-3">
                        <input 
                          type="color" 
                          value={secondaryColor}
                          onChange={(e) => setSecondaryColor(e.target.value)}
                          className="w-10 h-10 rounded border border-slate-200 cursor-pointer p-1"
                        />
                        <input 
                          type="text" 
                          value={secondaryColor}
                          onChange={(e) => setSecondaryColor(e.target.value)}
                          className="flex-1 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 text-left font-mono"
                          dir="ltr"
                        />
                      </div>
                    </div>
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">شعار المنشأة</label>
                  <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 flex flex-col items-center justify-center text-center hover:bg-slate-50 transition-colors relative">
                    {logo ? (
                      <div className="relative group">
                        <img src={logo} alt="شعار المنشأة" className="h-32 object-contain rounded" />
                        <div className="absolute inset-0 bg-black/50 rounded flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <button 
                            onClick={handleRemoveLogo}
                            className="bg-white text-red-600 p-2 rounded-full hover:bg-red-50"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mb-4">
                          <svg className="w-8 h-8 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </div>
                        <p className="text-sm font-bold text-slate-700 mb-1">انقر لرفع الشعار أو اسحب الملف هنا</p>
                        <p className="text-xs text-slate-500 mb-4">يدعم صيغ PNG, JPG بحد أقصى 10MB</p>
                      </>
                    )}
                    <input 
                      type="file" 
                      id="logo-upload" 
                      className="hidden" 
                      accept="image/png, image/jpeg"
                      onChange={handleImageUpload}
                      ref={fileInputRef}
                    />
                    {!logo && (
                      <label htmlFor="logo-upload" className="px-4 py-2 bg-white border border-slate-200 rounded-lg text-sm font-bold text-slate-700 cursor-pointer hover:bg-slate-50 shadow-sm transition-colors">
                        اختيار ملف
                      </label>
                    )}
                    {logoBusy && <p className="mt-3 text-xs font-bold text-primary-600">جارٍ رفع الشعار…</p>}
                    {logoError && <p className="mt-3 text-xs font-bold text-red-600">{logoError}</p>}
                  </div>
                </div>
                
                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">اللغة الافتراضية</label>
                  <select 
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                  >
                    <option value="ar">العربية</option>
                    <option value="en">English</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-bold text-slate-700 mb-2">المنطقة الزمنية</label>
                  <select 
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                  >
                    <option value="Asia/Riyadh">Asia/Riyadh (GMT+3)</option>
                    <option value="Asia/Dubai">Asia/Dubai (GMT+4)</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'organization' && (
            <div className="space-y-6">
              <h3 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4">الهيكل التنظيمي</h3>
              
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-slate-800">تكويد أنواع الكيانات</h4>
                    <p className="text-xs text-slate-500 mt-1">إدارة أنواع الكيانات التنظيمية وتسلسلها الهرمي</p>
                  </div>
                </div>
                
                <div className="p-4 space-y-4">
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      placeholder="اسم النوع (مثال: إدارة، قسم...)"
                      className="flex-1 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
                      value={newEntityName}
                      onChange={(e) => setNewEntityName(e.target.value)}
                    />
                    <input 
                      type="number" 
                      placeholder="المستوى"
                      className="w-24 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 text-center"
                      value={newEntityLevel}
                      onChange={(e) => setNewEntityLevel(parseInt(e.target.value))}
                      min="1"
                    />
                    <button 
                      onClick={handleAddEntityType}
                      className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2 font-bold"
                    >
                      <Plus className="w-5 h-5" />
                      إضافة
                    </button>
                  </div>
                  
                  <div className="border border-slate-200 rounded-lg overflow-hidden">
                    <table className="w-full text-sm text-right">
                      <thead className="bg-slate-50 text-slate-600 font-bold border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-3">المستوى</th>
                          <th className="px-4 py-3">اسم الكيان</th>
                          <th className="px-4 py-3 w-24 text-center">إجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {entityTypes.map((entity) => (
                          <tr key={entity.id} className="hover:bg-slate-50/50 transition-colors">
                            {editingEntityId === entity.id ? (
                              <>
                                <td className="px-4 py-2">
                                  <input 
                                    type="number" 
                                    className="w-16 border border-slate-200 rounded-lg px-2 py-1 outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500 text-center"
                                    value={editingEntityLevel}
                                    onChange={(e) => setEditingEntityLevel(parseInt(e.target.value))}
                                    min="1"
                                  />
                                </td>
                                <td className="px-4 py-2">
                                  <input 
                                    type="text" 
                                    className="w-full border border-slate-200 rounded-lg px-2 py-1 outline-none focus:border-primary-500 focus:ring-1 focus:ring-primary-500"
                                    value={editingEntityName}
                                    onChange={(e) => setEditingEntityName(e.target.value)}
                                  />
                                </td>
                                <td className="px-4 py-2 text-center flex items-center justify-center gap-1">
                                  <button 
                                    onClick={saveEditingEntityType}
                                    className="text-green-600 hover:text-green-700 transition-colors p-1"
                                    title="حفظ"
                                  >
                                    <Check className="w-4 h-4" />
                                  </button>
                                  <button 
                                    onClick={cancelEditingEntityType}
                                    className="text-slate-400 hover:text-slate-600 transition-colors p-1"
                                    title="إلغاء"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="px-4 py-3 font-mono text-slate-500">{entity.level}</td>
                                <td className="px-4 py-3 font-bold text-slate-700">{entity.name}</td>
                                <td className="px-4 py-3 text-center flex items-center justify-center gap-1">
                                  <button 
                                    onClick={() => startEditingEntityType(entity)}
                                    className="text-slate-400 hover:text-primary-600 transition-colors p-1"
                                    title="تعديل"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button 
                                    onClick={() => handleDeleteEntityType(entity.id)}
                                    className="text-slate-400 hover:text-red-600 transition-colors p-1"
                                    title="حذف"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </td>
                              </>
                            )}
                          </tr>
                        ))}
                        {entityTypes.length === 0 && (
                          <tr>
                            <td colSpan={3} className="px-4 py-8 text-center text-slate-500">
                              لا توجد أنواع كيانات مضافة.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'employees_settings' && (
            <div className="space-y-6 animate-in fade-in duration-500">
              <h3 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4 flex items-center gap-2">
                <Users className="w-5 h-5 text-primary-600" />
                إعدادات الموظفين
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <h4 className="font-bold text-slate-700 text-sm mb-3">إحصائيات سريعة</h4>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500">إجمالي الموظفين:</span>
                      <span className="font-bold text-slate-800">156</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500">نشطون حالياً:</span>
                      <span className="font-bold text-green-600">142</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500">في إجازة:</span>
                      <span className="font-bold text-amber-600">14</span>
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <h4 className="font-bold text-slate-700 text-sm mb-3">إجراءات إدارية</h4>
                  <div className="grid grid-cols-2 gap-2">
                    <button className="bg-white border border-slate-200 p-2 rounded-lg text-[10px] font-bold text-slate-600 hover:border-primary-300 hover:text-primary-600 transition-colors">تحديث قاعدة البيانات</button>
                    <button className="bg-white border border-slate-200 p-2 rounded-lg text-[10px] font-bold text-slate-600 hover:border-primary-300 hover:text-primary-600 transition-colors">استيراد من Excel</button>
                    <button className="bg-white border border-slate-200 p-2 rounded-lg text-[10px] font-bold text-slate-600 hover:border-primary-300 hover:text-primary-600 transition-colors">تصدير التقارير</button>
                    <button className="bg-white border border-slate-200 p-2 rounded-lg text-[10px] font-bold text-slate-600 hover:border-primary-300 hover:text-primary-600 transition-colors">إدارة الوثائق</button>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-100">
                <h4 className="font-bold text-slate-700 text-sm mb-4">تخصيص حالات العمل</h4>
                
                <div className="space-y-4">
                  <div className="flex flex-wrap gap-2">
                    <input 
                      type="text" 
                      placeholder="اسم الحالة (مثال: انتداب، مريض)"
                      className="flex-1 min-w-[150px] border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary-500"
                      value={newEmployeeStatusLabel}
                      onChange={(e) => setNewEmployeeStatusLabel(e.target.value)}
                    />
                    <input 
                      type="color" 
                      className="w-10 h-10 rounded border border-slate-200 cursor-pointer p-1"
                      value={newEmployeeStatusColor}
                      onChange={(e) => setNewEmployeeStatusColor(e.target.value)}
                    />
                    <button 
                      onClick={() => {
                        if (newEmployeeStatusLabel.trim()) {
                          setEmployeeStatuses([...employeeStatuses, { id: Date.now().toString(), label: newEmployeeStatusLabel, color: newEmployeeStatusColor }]);
                          setNewEmployeeStatusLabel('');
                        }
                      }}
                      className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2 font-bold text-sm"
                    >
                      <Plus className="w-4 h-4" />
                      إضافة حالة
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {employeeStatuses.map((status) => (
                      <div key={status.id} className="bg-white border border-slate-200 p-3 rounded-xl flex items-center justify-between group">
                        {editingEmployeeStatusId === status.id ? (
                          <div className="flex items-center gap-2 w-full">
                            <input 
                              type="text" 
                              className="flex-1 border border-slate-200 rounded px-2 py-1 text-xs outline-none focus:border-primary-500"
                              value={editingEmployeeStatusLabel}
                              onChange={(e) => setEditingEmployeeStatusLabel(e.target.value)}
                            />
                            <input 
                              type="color" 
                              className="w-6 h-6 rounded border border-slate-200 cursor-pointer p-0.5"
                              value={editingEmployeeStatusColor}
                              onChange={(e) => setEditingEmployeeStatusColor(e.target.value)}
                            />
                            <button 
                              onClick={() => {
                                setEmployeeStatuses(employeeStatuses.map(s => s.id === status.id ? { ...s, label: editingEmployeeStatusLabel, color: editingEmployeeStatusColor } : s));
                                setEditingEmployeeStatusId(null);
                              }}
                              className="text-green-600 hover:text-green-700 p-1"
                            >
                              <Check className="w-4 h-4" />
                            </button>
                            <button 
                              onClick={() => setEditingEmployeeStatusId(null)}
                              className="text-slate-400 hover:text-slate-600 p-1"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center gap-3">
                              <div className="w-3 h-3 rounded-full" style={{ backgroundColor: status.color }}></div>
                              <span className="text-xs font-bold text-slate-700">{status.label}</span>
                            </div>
                            <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button 
                                onClick={() => {
                                  setEditingEmployeeStatusId(status.id);
                                  setEditingEmployeeStatusLabel(status.label);
                                  setEditingEmployeeStatusColor(status.color);
                                }}
                                className="text-slate-400 hover:text-primary-600 p-1"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button 
                                onClick={() => setEmployeeStatuses(employeeStatuses.filter(s => s.id !== status.id))}
                                className="text-slate-400 hover:text-red-600 p-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                  <h4 className="font-bold text-slate-700 text-sm">أدوار الموظفين الافتراضية</h4>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      placeholder="دور جديد..."
                      className="border border-slate-200 rounded-lg px-2 py-1 text-xs outline-none focus:border-primary-500"
                      value={newEmployeeRole}
                      onChange={(e) => setNewEmployeeRole(e.target.value)}
                    />
                    <button 
                      onClick={() => {
                        if (newEmployeeRole.trim()) {
                          setEmployeeRoles([...employeeRoles, newEmployeeRole.trim()]);
                          setNewEmployeeRole('');
                        }
                      }}
                      className="text-primary-600 text-xs font-bold hover:underline flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      إضافة
                    </button>
                  </div>
                </div>
                <div className="p-4 space-y-3">
                  {employeeRoles.map((role, idx) => (
                    <div key={idx} className="flex items-center justify-between p-2 hover:bg-slate-50 rounded-lg group transition-colors">
                      {editingRoleIdx === idx ? (
                        <div className="flex items-center gap-2 w-full">
                          <input 
                            type="text" 
                            className="flex-1 border border-slate-200 rounded px-2 py-1 text-xs outline-none focus:border-primary-500"
                            value={editingRoleLabel}
                            onChange={(e) => setEditingRoleLabel(e.target.value)}
                          />
                          <button 
                            onClick={() => {
                              const newRoles = [...employeeRoles];
                              newRoles[idx] = editingRoleLabel;
                              setEmployeeRoles(newRoles);
                              setEditingRoleIdx(null);
                            }}
                            className="text-green-600 hover:text-green-700 p-1"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="text-sm text-slate-700">{role}</span>
                          <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button 
                              onClick={() => {
                                setEditingRoleIdx(idx);
                                setEditingRoleLabel(role);
                              }}
                              className="text-slate-400 hover:text-primary-600 p-1"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button 
                              onClick={() => setEmployeeRoles(employeeRoles.filter((_, i) => i !== idx))}
                              className="text-slate-400 hover:text-red-600 p-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden mt-6">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-slate-700 text-sm">تكويد معايير التقييم حسب الدور</h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">تخصيص معايير أداء مختلفة لكل مسمى وظيفي</p>
                  </div>
                </div>
                <div className="p-4 space-y-4">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-1.5">اختر الدور الوظيفي</label>
                    <select 
                      className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary-500"
                      value={selectedRoleForCriteria}
                      onChange={(e) => setSelectedRoleForCriteria(e.target.value)}
                    >
                      {employeeRoles.map((role, idx) => (
                        <option key={idx} value={role}>{role}</option>
                      ))}
                    </select>
                  </div>

                  {selectedRoleForCriteria && (
                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <input 
                          type="text" 
                          placeholder="إضافة معيار جديد (مثال: دقة التقارير)..."
                          className="flex-1 border border-slate-200 rounded-lg px-3 py-1.5 text-xs outline-none focus:border-primary-500"
                          value={newCriteriaLabel}
                          onChange={(e) => setNewCriteriaLabel(e.target.value)}
                        />
                        <button 
                          onClick={() => {
                            if (newCriteriaLabel.trim()) {
                              const currentCriteria = roleCriteria[selectedRoleForCriteria] || [];
                              setRoleCriteria({
                                ...roleCriteria,
                                [selectedRoleForCriteria]: [...currentCriteria, newCriteriaLabel.trim()]
                              });
                              setNewCriteriaLabel('');
                            }
                          }}
                          className="bg-primary-50 text-primary-600 px-3 py-1.5 rounded-lg hover:bg-primary-100 transition-colors text-xs font-bold"
                        >
                          إضافة معيار
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {(roleCriteria[selectedRoleForCriteria] || []).map((criterion, idx) => (
                          <div key={idx} className="bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg flex items-center gap-2 group">
                            <span className="text-xs text-slate-700">{criterion}</span>
                            <button 
                              onClick={() => {
                                const currentCriteria = roleCriteria[selectedRoleForCriteria] || [];
                                setRoleCriteria({
                                  ...roleCriteria,
                                  [selectedRoleForCriteria]: currentCriteria.filter((_, i) => i !== idx)
                                });
                              }}
                              className="text-slate-400 hover:text-red-500 transition-colors"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                        {(roleCriteria[selectedRoleForCriteria] || []).length === 0 && (
                          <div className="w-full text-center py-4 text-[10px] text-slate-400 border border-dashed border-slate-200 rounded-lg">
                            لا توجد معايير مضافة لهذا الدور.
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden mt-6">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-slate-700 text-sm">تكويد التوقيعات الرسمية للتقارير</h4>
                    <p className="text-[10px] text-slate-500 mt-0.5">تحديد أسماء المسؤولين الذين تظهر أسماؤهم في أسفل التقارير</p>
                  </div>
                </div>
                <div className="p-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input 
                      type="text" 
                      placeholder="الاسم الكامل"
                      className="border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 text-sm"
                      value={newEmployeeSignatureName}
                      onChange={(e) => setNewEmployeeSignatureName(e.target.value)}
                    />
                    <div className="flex gap-2">
                      <input 
                        type="text" 
                        placeholder="المسمى الوظيفي (مثال: المدير المباشر)"
                        className="flex-1 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 text-sm"
                        value={newEmployeeSignatureRole}
                        onChange={(e) => setNewEmployeeSignatureRole(e.target.value)}
                      />
                      <button 
                        onClick={() => {
                          if (newEmployeeSignatureName.trim() && newEmployeeSignatureRole.trim()) {
                            setEmployeeSignatures([...employeeSignatures, { id: Date.now().toString(), name: newEmployeeSignatureName, role: newEmployeeSignatureRole }]);
                            setNewEmployeeSignatureName('');
                            setNewEmployeeSignatureRole('');
                          }
                        }}
                        className="bg-primary-600 text-white p-2 rounded-lg hover:bg-primary-700 transition-colors shrink-0"
                        title="إضافة توقيع"
                      >
                        <Plus className="w-5 h-5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {employeeSignatures.map(sig => (
                      <div key={sig.id} className="bg-slate-50 border border-slate-200 p-3 rounded-xl flex items-center justify-between group">
                        <div className="flex flex-col">
                          <span className="font-bold text-slate-800 text-sm">{sig.name}</span>
                          <span className="text-[10px] text-slate-500">{sig.role}</span>
                        </div>
                        <button 
                          onClick={() => setEmployeeSignatures(employeeSignatures.filter(s => s.id !== sig.id))}
                          className="text-slate-400 hover:text-red-600 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tasks_management' && (
            <div className="space-y-6">
              <h3 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4 flex items-center gap-2">
                <CheckSquare className="w-5 h-5 text-primary-600" />
                إدارة المهام والعمليات
              </h3>
              
              <div className="space-y-6 max-w-3xl">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <h4 className="font-bold text-slate-700 text-sm">إعدادات سير العمل</h4>
                    <label className="flex items-center gap-3 cursor-pointer p-3 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors">
                      <input type="checkbox" defaultChecked className="w-4 h-4 text-primary-600 rounded border-slate-300" />
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-slate-800">تفعيل التنبيهات التلقائية</span>
                        <span className="text-[10px] text-slate-500">إرسال إشعارات عند اقتراب موعد استحقاق المهمة.</span>
                      </div>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer p-3 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors">
                      <input type="checkbox" defaultChecked className="w-4 h-4 text-primary-600 rounded border-slate-300" />
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-slate-800">السماح بإرفاق الملفات</span>
                        <span className="text-[10px] text-slate-500">تمكين المستخدمين من رفع المرفقات مع المهام.</span>
                      </div>
                    </label>
                  </div>
                  
                  <div className="space-y-4">
                    <h4 className="font-bold text-slate-700 text-sm">سياسات الإنجاز</h4>
                    <label className="flex items-center gap-3 cursor-pointer p-3 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors">
                      <input type="checkbox" className="w-4 h-4 text-primary-600 rounded border-slate-300" />
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-slate-800">إلزامية كتابة سبب التأخير</span>
                        <span className="text-[10px] text-slate-500">منع تحديث المهمة المتأخرة دون ذكر السبب.</span>
                      </div>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer p-3 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors">
                      <input type="checkbox" defaultChecked className="w-4 h-4 text-primary-600 rounded border-slate-300" />
                      <div className="flex flex-col">
                        <span className="text-sm font-bold text-slate-800">أرشفة المهام المكتملة</span>
                        <span className="text-[10px] text-slate-500">أرشفة المهام تلقائياً بعد 30 يوماً من اكتمالها.</span>
                      </div>
                    </label>
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-100">
                  <h4 className="font-bold text-slate-700 text-sm mb-4">تخصيص حالات المهام</h4>

                  {lookupError && (
                    <div className="mb-3 text-xs font-bold text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                      {lookupError}
                    </div>
                  )}
                  
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      <input 
                        type="text" 
                        placeholder="اسم الحالة الجديدة"
                        className="flex-1 min-w-[150px] border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary-500"
                        value={newStatusLabel}
                        onChange={(e) => setNewStatusLabel(e.target.value)}
                      />
                      <select
                        className="border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary-500 bg-white min-w-[120px]"
                        value={newStatusPhase}
                        onChange={(e) => setNewStatusPhase(e.target.value)}
                        title="الطور الذي تُحتسب به الحالة في مؤشرات المهام"
                      >
                        {statusPhases.map((phase) => (
                          <option key={phase.value} value={phase.value}>{phase.label}</option>
                        ))}
                      </select>
                      <input 
                        type="color" 
                        className="w-10 h-10 rounded border border-slate-200 cursor-pointer p-1"
                        value={newStatusColor}
                        onChange={(e) => setNewStatusColor(e.target.value)}
                      />
                      <button 
                        disabled={lookupBusy}
                        onClick={() => void runLookup(async () => {
                          const label = newStatusLabel.trim();
                          if (!label) return;
                          await createTaskLookup({
                            domain: TASK_DOMAINS.status,
                            label,
                            color: newStatusColor,
                            sortOrder: taskStatuses.length,
                            phase: newStatusPhase,
                          });
                          setNewStatusLabel('');
                        })}
                        className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2 font-bold text-sm"
                      >
                        <Plus className="w-4 h-4" />
                        إضافة حالة
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {taskStatuses.map((status) => (
                        <div key={status.id} className="bg-white border border-slate-200 p-3 rounded-xl flex items-center justify-between group">
                          {editingStatusId === status.id ? (
                            <div className="flex flex-col gap-2 w-full">
                              <input 
                                type="text" 
                                className="w-full border border-slate-200 rounded px-2 py-1 text-xs outline-none focus:border-primary-500"
                                value={editingStatusLabel}
                                onChange={(e) => setEditingStatusLabel(e.target.value)}
                              />
                              <div className="flex items-center gap-2">
                                <select
                                  className="flex-1 min-w-0 border border-slate-200 rounded px-1.5 py-1 text-[11px] outline-none focus:border-primary-500 bg-white"
                                  value={editingStatusPhase}
                                  onChange={(e) => setEditingStatusPhase(e.target.value)}
                                >
                                  {statusPhases.map((phase) => (
                                    <option key={phase.value} value={phase.value}>{phase.label}</option>
                                  ))}
                                </select>
                                <input 
                                  type="color" 
                                  className="w-6 h-6 shrink-0 rounded border border-slate-200 cursor-pointer p-0.5"
                                  value={editingStatusColor}
                                  onChange={(e) => setEditingStatusColor(e.target.value)}
                                />
                                <button 
                                  onClick={() => void runLookup(async () => {
                                    const label = editingStatusLabel.trim();
                                    if (!label) return;
                                    await updateTaskLookup(status.id, {
                                      label,
                                      color: editingStatusColor,
                                      phase: editingStatusPhase,
                                    });
                                    setEditingStatusId(null);
                                  })}
                                  className="text-green-600 hover:text-green-700 p-1 shrink-0"
                                >
                                  <Check className="w-4 h-4" />
                                </button>
                                <button 
                                  onClick={() => setEditingStatusId(null)}
                                  className="text-slate-400 hover:text-slate-600 p-1 shrink-0"
                                >
                                  <X className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="w-3 h-3 shrink-0 rounded-full" style={{ backgroundColor: status.color }}></div>
                                <div className="flex flex-col min-w-0">
                                  <span className="text-xs font-bold text-slate-700 truncate">{status.label}</span>
                                  <span className={`text-[10px] ${status.phase ? 'text-slate-400' : 'text-amber-600'}`}>
                                    {phaseLabel(status.phase) ?? 'بلا طور — لا تُحتسب في المؤشرات'}
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button 
                                  onClick={() => {
                                    setEditingStatusId(status.id);
                                    setEditingStatusLabel(status.label);
                                    setEditingStatusColor(status.color);
                                    setEditingStatusPhase(phaseValue(status.phase));
                                  }}
                                  className="text-slate-400 hover:text-primary-600 p-1"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button 
                                  disabled={lookupBusy}
                                  onClick={() => void runLookup(() => deleteTaskLookup(status.id))}
                                  className="text-slate-400 hover:text-red-600 p-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-100">
                  <h4 className="font-bold text-slate-700 text-sm mb-4">تخصيص أنواع المهام</h4>
                  
                  <div className="space-y-4">
                    <div className="flex gap-2">
                      <input 
                        type="text" 
                        placeholder="اسم النوع الجديد (مثال: بحثي، ميداني...)"
                        className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary-500"
                        value={newTypeLabel}
                        onChange={(e) => setNewTypeLabel(e.target.value)}
                      />
                      <button 
                        disabled={lookupBusy}
                        onClick={() => void runLookup(async () => {
                          const label = newTypeLabel.trim();
                          if (!label) return;
                          await createTaskLookup({
                            domain: TASK_DOMAINS.type,
                            label,
                            sortOrder: taskTypes.length,
                          });
                          setNewTypeLabel('');
                        })}
                        className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2 font-bold text-sm"
                      >
                        <Plus className="w-4 h-4" />
                        إضافة نوع
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {taskTypes.map((type) => (
                        <div key={type.id} className="bg-white border border-slate-200 p-3 rounded-xl flex items-center justify-between group">
                          {editingTypeId === type.id ? (
                            <div className="flex items-center gap-2 w-full">
                              <input 
                                type="text" 
                                className="flex-1 border border-slate-200 rounded px-2 py-1 text-xs outline-none focus:border-primary-500"
                                value={editingTypeLabel}
                                onChange={(e) => setEditingTypeLabel(e.target.value)}
                              />
                              <button 
                                onClick={() => void runLookup(async () => {
                                  const label = editingTypeLabel.trim();
                                  if (!label) return;
                                  await updateTaskLookup(type.id, { label });
                                  setEditingTypeId(null);
                                })}
                                className="text-green-600 hover:text-green-700 p-1"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button 
                                onClick={() => setEditingTypeId(null)}
                                className="text-slate-400 hover:text-slate-600 p-1"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <>
                              <span className="text-xs font-bold text-slate-700">{type.label}</span>
                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button 
                                  onClick={() => {
                                    setEditingTypeId(type.id);
                                    setEditingTypeLabel(type.label);
                                  }}
                                  className="text-slate-400 hover:text-primary-600 p-1"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button 
                                  disabled={lookupBusy}
                                  onClick={() => void runLookup(() => deleteTaskLookup(type.id))}
                                  className="text-slate-400 hover:text-red-600 p-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-100">
                  <h4 className="font-bold text-slate-700 text-sm mb-4">تخصيص أولويات المهام</h4>
                  
                  <div className="space-y-4">
                    <div className="flex flex-wrap gap-2">
                      <input 
                        type="text" 
                        placeholder="اسم الأولوية (مثال: عاجل، روتيني...)"
                        className="flex-1 min-w-[150px] border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary-500"
                        value={newPriorityLabel}
                        onChange={(e) => setNewPriorityLabel(e.target.value)}
                      />
                      <input 
                        type="color" 
                        className="w-10 h-10 rounded border border-slate-200 cursor-pointer p-1"
                        value={newPriorityColor}
                        onChange={(e) => setNewPriorityColor(e.target.value)}
                      />
                      <button 
                        disabled={lookupBusy}
                        onClick={() => void runLookup(async () => {
                          const label = newPriorityLabel.trim();
                          if (!label) return;
                          await createTaskLookup({
                            domain: TASK_DOMAINS.priority,
                            label,
                            color: newPriorityColor,
                            sortOrder: taskPriorities.length,
                          });
                          setNewPriorityLabel('');
                        })}
                        className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2 font-bold text-sm"
                      >
                        <Plus className="w-4 h-4" />
                        إضافة أولوية
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {taskPriorities.map((priority) => (
                        <div key={priority.id} className="bg-white border border-slate-200 p-3 rounded-xl flex items-center justify-between group">
                          {editingPriorityId === priority.id ? (
                            <div className="flex items-center gap-2 w-full">
                              <input 
                                type="text" 
                                className="flex-1 border border-slate-200 rounded px-2 py-1 text-xs outline-none focus:border-primary-500"
                                value={editingPriorityLabel}
                                onChange={(e) => setEditingPriorityLabel(e.target.value)}
                              />
                              <input 
                                type="color" 
                                className="w-6 h-6 rounded border border-slate-200 cursor-pointer p-0.5"
                                value={editingPriorityColor}
                                onChange={(e) => setEditingPriorityColor(e.target.value)}
                              />
                              <button 
                                onClick={() => void runLookup(async () => {
                                  const label = editingPriorityLabel.trim();
                                  if (!label) return;
                                  await updateTaskLookup(priority.id, { label, color: editingPriorityColor });
                                  setEditingPriorityId(null);
                                })}
                                className="text-green-600 hover:text-green-700 p-1"
                              >
                                <Check className="w-4 h-4" />
                              </button>
                              <button 
                                onClick={() => setEditingPriorityId(null)}
                                className="text-slate-400 hover:text-slate-600 p-1"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="flex items-center gap-3">
                                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: priority.color }}></div>
                                <span className="text-xs font-bold text-slate-700">{priority.label}</span>
                              </div>
                              <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button 
                                  onClick={() => {
                                    setEditingPriorityId(priority.id);
                                    setEditingPriorityLabel(priority.label);
                                    setEditingPriorityColor(priority.color);
                                  }}
                                  className="text-slate-400 hover:text-primary-600 p-1"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button 
                                  disabled={lookupBusy}
                                  onClick={() => void runLookup(() => deleteTaskLookup(priority.id))}
                                  className="text-slate-400 hover:text-red-600 p-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t border-slate-100 mt-8">
                  <h4 className="font-bold text-slate-700 text-sm mb-4">تكويد التوقيعات الرسمية لتقارير المهام</h4>
                  <p className="text-[10px] text-slate-500 mb-4">تحديد أسماء المسؤولين الذين تظهر أسماؤهم في أسفل تقارير المهام.</p>
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input 
                        type="text" 
                        placeholder="الاسم الكامل"
                        className="border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 text-sm"
                        value={newTaskSignatureName}
                        onChange={(e) => setNewTaskSignatureName(e.target.value)}
                      />
                      <div className="flex gap-2">
                        <input 
                          type="text" 
                          placeholder="المسمى الوظيفي (مثال: المدير المباشر)"
                          className="flex-1 border border-slate-200 rounded-lg px-3 py-2 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100 text-sm"
                          value={newTaskSignatureRole}
                          onChange={(e) => setNewTaskSignatureRole(e.target.value)}
                        />
                        <button 
                          onClick={() => {
                            if (newTaskSignatureName.trim() && newTaskSignatureRole.trim()) {
                              setTaskSignatures([...taskSignatures, { id: Date.now().toString(), name: newTaskSignatureName, role: newTaskSignatureRole }]);
                              setNewTaskSignatureName('');
                              setNewTaskSignatureRole('');
                            }
                          }}
                          className="bg-primary-600 text-white p-2 rounded-lg hover:bg-primary-700 transition-colors shrink-0"
                          title="إضافة توقيع"
                        >
                          <Plus className="w-5 h-5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {taskSignatures.map(sig => (
                        <div key={sig.id} className="bg-slate-50 border border-slate-200 p-3 rounded-xl flex items-center justify-between group">
                          <div className="flex flex-col">
                            <span className="font-bold text-slate-800 text-sm">{sig.name}</span>
                            <span className="text-[10px] text-slate-500">{sig.role}</span>
                          </div>
                          <button 
                            onClick={() => setTaskSignatures(taskSignatures.filter(s => s.id !== sig.id))}
                            className="text-slate-400 hover:text-red-600 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

              </div>
            </div>
          )}

          {activeTab === 'correspondence_management' && (
            <div className="space-y-8 animate-in fade-in duration-500">
              <h3 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4 flex items-center gap-2">
                <Mail className="w-5 h-5 text-primary-600" />
                إعدادات نظام المراسلات
              </h3>

              {/* Correspondence Types */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-slate-700 text-sm">أنواع المراسلات</h4>
                    <p className="text-[10px] text-slate-500">تحديد تصنيفات المراسلات (داخلية، خارجية، تعاميم...)</p>
                  </div>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      placeholder="اسم النوع..."
                      className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs outline-none focus:border-primary-500"
                      value={newCorrTypeLabel}
                      onChange={(e) => setNewCorrTypeLabel(e.target.value)}
                    />
                    <input 
                      type="color" 
                      className="w-8 h-8 rounded border border-slate-200 cursor-pointer p-0.5"
                      value={newCorrTypeColor}
                      onChange={(e) => setNewCorrTypeColor(e.target.value)}
                    />
                    <button 
                      onClick={() => {
                        if (newCorrTypeLabel.trim()) {
                          setCorrespondenceTypes([...correspondenceTypes, { id: Date.now().toString(), label: newCorrTypeLabel, color: newCorrTypeColor, icon: 'FileText' }]);
                          setNewCorrTypeLabel('');
                        }
                      }}
                      className="bg-primary-600 text-white p-1.5 rounded-lg hover:bg-primary-700 transition-colors shadow-sm"
                      title="إضافة نوع"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {correspondenceTypes.map(type => (
                      <div key={type.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200 group">
                        <div className="flex items-center gap-3">
                          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: type.color }}></div>
                          <span className="text-xs font-bold text-slate-700">{type.label}</span>
                        </div>
                        <button 
                          onClick={() => setCorrespondenceTypes(correspondenceTypes.filter(t => t.id !== type.id))}
                          className="text-slate-400 hover:text-red-600 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Correspondence Priorities */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-slate-700 text-sm">درجات الأهمية</h4>
                    <p className="text-[10px] text-slate-500">تخصيص مستويات الاستعجال والسرية للمراسلات</p>
                  </div>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      placeholder="اسم الدرجة..."
                      className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs outline-none focus:border-primary-500"
                      value={newCorrPriorityLabel}
                      onChange={(e) => setNewCorrPriorityLabel(e.target.value)}
                    />
                    <input 
                      type="color" 
                      className="w-8 h-8 rounded border border-slate-200 cursor-pointer p-0.5"
                      value={newCorrPriorityColor}
                      onChange={(e) => setNewCorrPriorityColor(e.target.value)}
                    />
                    <button 
                      onClick={() => {
                        if (newCorrPriorityLabel.trim()) {
                          setCorrespondencePriorities([...correspondencePriorities, { id: Date.now().toString(), label: newCorrPriorityLabel, color: newCorrPriorityColor }]);
                          setNewCorrPriorityLabel('');
                        }
                      }}
                      className="bg-primary-600 text-white p-1.5 rounded-lg hover:bg-primary-700 transition-colors shadow-sm"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {correspondencePriorities.map(prio => (
                      <div key={prio.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200 group">
                        <div className="flex items-center gap-3">
                          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: prio.color }}></div>
                          <span className="text-xs font-bold text-slate-700">{prio.label}</span>
                        </div>
                        <button 
                          onClick={() => setCorrespondencePriorities(correspondencePriorities.filter(p => p.id !== prio.id))}
                          className="text-slate-400 hover:text-red-600 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Status Tracking */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-slate-700 text-sm">حالات المعالجة</h4>
                    <p className="text-[10px] text-slate-500">تتبع دورة حياة المراسلة من الاستلام حتى الأرشفة</p>
                  </div>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      placeholder="اسم الحالة..."
                      className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs outline-none focus:border-primary-500"
                      value={newCorrStatusLabel}
                      onChange={(e) => setNewCorrStatusLabel(e.target.value)}
                    />
                    <input 
                      type="color" 
                      className="w-8 h-8 rounded border border-slate-200 cursor-pointer p-0.5"
                      value={newCorrStatusColor}
                      onChange={(e) => setNewCorrStatusColor(e.target.value)}
                    />
                    <button 
                      onClick={() => {
                        if (newCorrStatusLabel.trim()) {
                          setCorrespondenceStatuses([...correspondenceStatuses, { id: Date.now().toString(), label: newCorrStatusLabel, color: newCorrStatusColor }]);
                          setNewCorrStatusLabel('');
                        }
                      }}
                      className="bg-primary-600 text-white p-1.5 rounded-lg hover:bg-primary-700 transition-colors shadow-sm"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {correspondenceStatuses.map(status => (
                      <div key={status.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200 group">
                        <div className="flex items-center gap-3">
                          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: status.color }}></div>
                          <span className="text-xs font-bold text-slate-700">{status.label}</span>
                        </div>
                        <button 
                          onClick={() => setCorrespondenceStatuses(correspondenceStatuses.filter(s => s.id !== status.id))}
                          className="text-slate-400 hover:text-red-600 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Correspondence Confidentiality Management */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm mt-8">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-slate-700 text-sm">درجات السرية الإدارية</h4>
                    <p className="text-[10px] text-slate-500">تحديد مستويات السرية والوصول للمراسلات (سري، عام، محدود...)</p>
                  </div>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      placeholder="اسم درجة السرية..."
                      className="border border-slate-200 rounded-lg px-3 py-1.5 text-xs outline-none focus:border-primary-500"
                      value={newCorrConfLabel}
                      onChange={(e) => setNewCorrConfLabel(e.target.value)}
                    />
                    <input 
                      type="color" 
                      className="w-8 h-8 rounded border border-slate-200 cursor-pointer p-0.5"
                      value={newCorrConfColor}
                      onChange={(e) => setNewCorrConfColor(e.target.value)}
                    />
                    <button 
                      onClick={() => {
                        if (newCorrConfLabel.trim()) {
                          setCorrespondenceConfidentialities([...correspondenceConfidentialities, { id: Date.now().toString(), label: newCorrConfLabel, color: newCorrConfColor }]);
                          setNewCorrConfLabel('');
                        }
                      }}
                      className="bg-primary-600 text-white p-1.5 rounded-lg hover:bg-primary-700 transition-colors shadow-sm"
                    >
                      <Plus className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                    {correspondenceConfidentialities.map(conf => (
                      <div key={conf.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200 group">
                        <div className="flex items-center gap-3">
                          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: conf.color }}></div>
                          <span className="text-xs font-bold text-slate-700">{conf.label}</span>
                        </div>
                        <button 
                          onClick={() => setCorrespondenceConfidentialities(correspondenceConfidentialities.filter(c => c.id !== conf.id))}
                          className="text-slate-400 hover:text-red-600 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'meetings_management' && (
            <div className="space-y-8 animate-in fade-in duration-500">
              <h3 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-primary-600" />
                إعدادات نظام الاجتماعات
              </h3>

              {/* Meeting Rooms */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-slate-700 text-sm">تكويد قاعات الاجتماعات</h4>
                    <p className="text-[10px] text-slate-500">إدارة أماكن الانعقاد والقدرة الاستيعابية</p>
                  </div>
                  <button 
                    onClick={() => setMeetingRooms([...meetingRooms, { id: Date.now().toString(), name: `قاعة ${meetingRooms.length + 1}`, capacity: 10, location: 'الدور الأول', facilities: [] }])}
                    className="bg-primary-600 text-white p-1.5 rounded-lg hover:bg-primary-700 transition-colors shadow-sm"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {meetingRooms.map(room => (
                      <div key={room.id} className="p-4 bg-slate-50 border border-slate-200 rounded-xl group relative">
                        <div className="font-bold text-slate-800 text-sm mb-1">{room.name}</div>
                        <div className="text-[10px] text-slate-500 flex flex-col gap-1">
                          <span>السعة: {room.capacity} شخص</span>
                          <span>الموقع: {room.location}</span>
                        </div>
                        <button 
                          onClick={() => setMeetingRooms(meetingRooms.filter(r => r.id !== room.id))}
                          className="absolute top-2 left-2 text-slate-400 hover:text-red-600 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Meeting Types */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-slate-700 text-sm">أنواع الاجتماعات</h4>
                    <p className="text-[10px] text-slate-500">تصنيف الاجتماعات (مجلس إدارة، لجنة، ورشة عمل...)</p>
                  </div>
                  <button 
                    onClick={() => setMeetingTypes([...meetingTypes, { id: Date.now().toString(), label: 'اجتماع جديد', color: '#64748b' }])}
                    className="bg-primary-600 text-white p-1.5 rounded-lg hover:bg-primary-700 transition-colors shadow-sm"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    {meetingTypes.map(type => (
                      <div key={type.id} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl group">
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: type.color }}></div>
                          <span className="text-xs font-bold text-slate-700">{type.label}</span>
                        </div>
                        <button 
                          onClick={() => setMeetingTypes(meetingTypes.filter(t => t.id !== type.id))}
                          className="text-slate-400 hover:text-red-600 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Meeting Statuses */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-slate-700 text-sm">تكويد حالات الاجتماعات</h4>
                    <p className="text-[10px] text-slate-500">إدارة الحالات التشغيلية للاجتماعات (مجدول، مكتمل، ملغي...)</p>
                  </div>
                  <button 
                    onClick={() => setMeetingStatuses([...meetingStatuses, { id: Date.now().toString(), label: 'حالة جديدة', color: '#64748b' }])}
                    className="bg-primary-600 text-white p-1.5 rounded-lg hover:bg-primary-700 transition-colors shadow-sm"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    {meetingStatuses.map(status => (
                      <div key={status.id} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl group">
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: status.color }}></div>
                          <span className="text-xs font-bold text-slate-700">{status.label}</span>
                        </div>
                        <button 
                          onClick={() => setMeetingStatuses(meetingStatuses.filter(s => s.id !== status.id))}
                          className="text-slate-400 hover:text-red-600 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Meeting Action Item Statuses */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-slate-700 text-sm">تكويد حالات التوصيات والقرارات</h4>
                    <p className="text-[10px] text-slate-500">إدارة حالات متابعة تنفيذ مخرجات الاجتماع</p>
                  </div>
                  <button 
                    onClick={() => setMeetingActionStatuses([...meetingActionStatuses, { id: Date.now().toString(), label: 'حالة جديدة', color: '#64748b' }])}
                    className="bg-primary-600 text-white p-1.5 rounded-lg hover:bg-primary-700 transition-colors shadow-sm"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    {meetingActionStatuses.map(status => (
                      <div key={status.id} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl group">
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: status.color }}></div>
                          <span className="text-xs font-bold text-slate-700">{status.label}</span>
                        </div>
                        <button 
                          onClick={() => setMeetingActionStatuses(meetingActionStatuses.filter(s => s.id !== status.id))}
                          className="text-slate-400 hover:text-red-600 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Meeting Action Item Priorities */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-slate-700 text-sm">تكويد أولويات التوصيات والقرارات</h4>
                    <p className="text-[10px] text-slate-500">إدارة درجات الأهمية لتنفيذ مخرجات الاجتماع</p>
                  </div>
                  <button 
                    onClick={() => setMeetingPriorityStatuses([...meetingPriorityStatuses, { id: Date.now().toString(), label: 'أولوية جديدة', color: '#64748b' }])}
                    className="bg-primary-600 text-white p-1.5 rounded-lg hover:bg-primary-700 transition-colors shadow-sm"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    {meetingPriorityStatuses.map(priority => (
                      <div key={priority.id} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl group">
                        <div className="flex items-center gap-2">
                          <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: priority.color }}></div>
                          <span className="text-xs font-bold text-slate-700">{priority.label}</span>
                        </div>
                        <button 
                          onClick={() => setMeetingPriorityStatuses(meetingPriorityStatuses.filter(p => p.id !== priority.id))}
                          className="text-slate-400 hover:text-red-600 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Meeting Signatures */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <div className="p-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
                  <div>
                    <h4 className="font-bold text-slate-700 text-sm">توقيعات محاضر الاجتماعات</h4>
                    <p className="text-[10px] text-slate-500">إعداد أسماء وصفات الموقعين على المحاضر الرسمية</p>
                  </div>
                  <button 
                    onClick={() => setMeetingSignatures([...meetingSignatures, { id: Date.now().toString(), name: 'اسم جديد', role: 'صفة جديدة' }])}
                    className="bg-primary-600 text-white p-1.5 rounded-lg hover:bg-primary-700 transition-colors shadow-sm"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
                <div className="p-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {meetingSignatures.map(sig => (
                      <div key={sig.id} className="flex flex-col gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl group relative">
                        <button 
                          onClick={() => setMeetingSignatures(meetingSignatures.filter(s => s.id !== sig.id))}
                          className="absolute left-2 top-2 text-slate-400 hover:text-red-600 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                        <input 
                          type="text" 
                          value={sig.name}
                          onChange={(e) => setMeetingSignatures(meetingSignatures.map(s => s.id === sig.id ? { ...s, name: e.target.value } : s))}
                          className="bg-white border border-slate-200 rounded-lg text-sm px-3 py-1.5 font-bold focus:ring-2 focus:ring-primary-500 outline-none"
                          placeholder="الاسم"
                        />
                        <input 
                          type="text" 
                          value={sig.role}
                          onChange={(e) => setMeetingSignatures(meetingSignatures.map(s => s.id === sig.id ? { ...s, role: e.target.value } : s))}
                          className="bg-white border border-slate-200 rounded-lg text-xs px-3 py-1.5 text-slate-500 focus:ring-2 focus:ring-primary-500 outline-none"
                          placeholder="الصفة"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'risks_management' && (
            <div className="space-y-8 animate-in fade-in duration-500">
              <h3 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4 flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-primary-600" />
                إعدادات إدارة المخاطر (ISO 31000)
              </h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                {/* Risk Categories */}
                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                  <h4 className="font-bold text-slate-800 mb-4">تصنيفات المخاطر</h4>
                  <div className="flex gap-2 mb-4">
                    <input 
                      type="text" 
                      placeholder="اسم التصنيف..."
                      className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary-500"
                      value={newRiskCategoryLabel}
                      onChange={(e) => setNewRiskCategoryLabel(e.target.value)}
                    />
                    <button 
                      onClick={() => {
                        if (newRiskCategoryLabel.trim()) {
                          setRiskCategories([...riskCategories, { id: `cat_${Date.now()}`, label: newRiskCategoryLabel }]);
                          setNewRiskCategoryLabel('');
                        }
                      }}
                      className="bg-slate-800 text-white px-3 py-2 rounded-lg hover:bg-slate-700 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-2">
                    {riskCategories.map(cat => (
                      <div key={cat.id} className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
                        <span className="text-sm font-bold text-slate-700">{cat.label}</span>
                        <button 
                          onClick={() => setRiskCategories(riskCategories.filter(c => c.id !== cat.id))}
                          className="text-slate-400 hover:text-red-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Risk Treatment Strategies */}
                <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                  <h4 className="font-bold text-slate-800 mb-4">استراتيجيات المعالجة</h4>
                  <div className="flex gap-2 mb-4">
                    <input 
                      type="text" 
                      placeholder="استراتيجية جديدة..."
                      className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary-500"
                      value={newTreatmentStrategyLabel}
                      onChange={(e) => setNewTreatmentStrategyLabel(e.target.value)}
                    />
                    <button 
                      onClick={() => {
                        if (newTreatmentStrategyLabel.trim()) {
                          setRiskTreatmentStrategies([...riskTreatmentStrategies, { id: `strat_${Date.now()}`, label: newTreatmentStrategyLabel }]);
                          setNewTreatmentStrategyLabel('');
                        }
                      }}
                      className="bg-slate-800 text-white px-3 py-2 rounded-lg hover:bg-slate-700 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-2">
                    {riskTreatmentStrategies.map(strat => (
                      <div key={strat.id} className="flex items-center justify-between bg-white p-3 rounded-xl border border-slate-200">
                        <span className="text-sm font-bold text-slate-700">{strat.label}</span>
                        <button 
                          onClick={() => setRiskTreatmentStrategies(riskTreatmentStrategies.filter(s => s.id !== strat.id))}
                          className="text-slate-400 hover:text-red-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Risk Statuses */}
              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100 mt-8">
                <h4 className="font-bold text-slate-800 mb-4">حالات تقدم الخطر</h4>
                <div className="flex flex-wrap gap-3 mb-6">
                  <input 
                    type="text" 
                    placeholder="اسم الحالة..."
                    className="flex-1 min-w-[200px] border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary-500"
                    value={newRiskStatusLabel}
                    onChange={(e) => setNewRiskStatusLabel(e.target.value)}
                  />
                  <input 
                    type="color" 
                    value={newRiskStatusColor}
                    onChange={(e) => setNewRiskStatusColor(e.target.value)}
                    className="w-10 h-10 rounded border border-slate-200 cursor-pointer p-1 bg-white"
                  />
                  <button 
                    onClick={() => {
                      if (newRiskStatusLabel.trim()) {
                        setRiskStatuses([...riskStatuses, { id: `status_${Date.now()}`, label: newRiskStatusLabel, color: newRiskStatusColor }]);
                        setNewRiskStatusLabel('');
                      }
                    }}
                    className="bg-primary-600 text-white px-6 py-2 rounded-lg hover:bg-primary-700 font-bold text-sm transition-colors"
                  >
                    إضافة حالة
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                  {riskStatuses.map(status => (
                    <div key={status.id} className="bg-white p-4 rounded-xl border border-slate-200 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-4 h-4 rounded-full" style={{ backgroundColor: status.color }}></div>
                        <span className="font-bold text-slate-700 text-sm">{status.label}</span>
                      </div>
                      <button 
                        onClick={() => setRiskStatuses(riskStatuses.filter(s => s.id !== status.id))}
                        className="text-slate-400 hover:text-red-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'quality_management' && (
            <div className="space-y-6 animate-in fade-in duration-500 h-full flex flex-col">
              <h3 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4 flex items-center gap-2">
                <Activity className="w-5 h-5 text-primary-600" />
                إدارة الجودة والمؤشرات
              </h3>

              <div className="bg-slate-50 p-6 rounded-2xl border border-slate-100">
                <h4 className="font-bold text-slate-800 mb-4">تكويد فئات المؤشرات</h4>
                <div className="flex gap-2 mb-4">
                  <input 
                    type="text" 
                    placeholder="اسم الفئة الجديدة..."
                    className="flex-1 border border-slate-200 rounded-lg px-3 py-2 text-sm outline-none focus:border-primary-500"
                    value={newKpiCategory}
                    onChange={(e) => setNewKpiCategory(e.target.value)}
                  />
                  <button 
                    onClick={() => {
                      if (newKpiCategory.trim() && !kpiCategories.includes(newKpiCategory.trim())) {
                        setKpiCategories([...kpiCategories, newKpiCategory.trim()]);
                        setNewKpiCategory('');
                      }
                    }}
                    className="bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700 transition-colors font-bold text-sm"
                  >
                    إضافة فئة
                  </button>
                </div>
                
                <div className="flex flex-wrap gap-2">
                  {kpiCategories.map(cat => (
                    <div key={cat} className="flex items-center gap-2 bg-white px-3 py-2 rounded-xl border border-slate-200">
                      <span className="text-sm font-bold text-slate-700">{cat}</span>
                      <button 
                        onClick={() => setKpiCategories(kpiCategories.filter(c => c !== cat))}
                        className="text-slate-400 hover:text-red-500"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                  {kpiCategories.length === 0 && (
                    <div className="text-sm text-slate-500 py-2">لا توجد فئات مضافة.</div>
                  )}
                </div>
              </div>

              <div className="flex-1">
                <RegistryBuilder />
              </div>
            </div>
          )}

          {activeTab === 'users' && (
            <UsersManagementTab />
          )}

          {activeTab === 'roles' && (
            <RolesManagementTab />
          )}

          {activeTab === 'audit_logs' && (
            <AuditLogsManagementTab />
          )}

          {activeTab === 'notifications' && (
            <div className="space-y-6">
              <h3 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4">إعدادات الإشعارات</h3>
              <div className="flex items-center justify-center h-64 text-slate-500">
                قريباً: تخصيص إشعارات النظام والبريد الإلكتروني.
              </div>
            </div>
          )}

          {activeTab === 'integrations' && (
            <div className="space-y-6">
              <h3 className="text-lg font-bold text-slate-800 border-b border-slate-100 pb-4">الربط والتكامل</h3>
              <div className="flex items-center justify-center h-64 text-slate-500">
                قريباً: إعدادات الربط مع الأنظمة الخارجية (HIS, ERP).
              </div>
            </div>
          )}

          {activeTab === 'security' && (
            <AuditLogsManagementTab />
          )}
        </div>
      )}
    </div>
  );
};
