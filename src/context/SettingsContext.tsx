import React, { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { EntityType, Signature, EmployeeStatus, CorrespondenceType, CorrespondencePriority, CorrespondenceStatus, CorrespondenceConfidentiality, MeetingRoom, MeetingType, MeetingStatus, MeetingActionStatus, MeetingPriorityStatus, RiskCategory, RiskStatus, RiskTreatmentStrategy, RegistrySchema } from '../types';

import { api, hasAccessToken } from '../api/client';
import { ServerSettings, loadServerSettings, saveServerSettings } from '../api/settings';
import { deleteRegistrySchema, fetchRegistrySchemas, saveRegistrySchema } from '../api/quality';
import { brandingLogoUrl } from '../api/storage';
import { useAuth } from './AuthContext';
import { initialSchemasDb } from '../db/quality';

interface SettingsContextType {
  isAnnouncementEnabled: boolean;
  setIsAnnouncementEnabled: (val: boolean) => void;
  announcementText: string;
  setAnnouncementText: (val: string) => void;
  facilityName: string;
  setFacilityName: (val: string) => void;
  facilityNameEn: string;
  setFacilityNameEn: (val: string) => void;
  affiliatedEntity: string;
  setAffiliatedEntity: (val: string) => void;
  affiliatedEntityEn: string;
  setAffiliatedEntityEn: (val: string) => void;
  departmentName: string;
  setDepartmentName: (val: string) => void;
  departmentNameEn: string;
  setDepartmentNameEn: (val: string) => void;
  countryName: string;
  setCountryName: (val: string) => void;
  countryNameEn: string;
  setCountryNameEn: (val: string) => void;
  logo: string | null;
  setLogo: (val: string | null) => void;
  primaryColor: string;
  setPrimaryColor: (val: string) => void;
  secondaryColor: string;
  setSecondaryColor: (val: string) => void;
  language: string;
  setLanguage: (val: string) => void;
  entityTypes: EntityType[];
  setEntityTypes: (val: EntityType[]) => void;
  employeeSignatures: Signature[];
  setEmployeeSignatures: (val: Signature[]) => void;
  taskSignatures: Signature[];
  setTaskSignatures: (val: Signature[]) => void;
  employeeStatuses: EmployeeStatus[];
  setEmployeeStatuses: (val: EmployeeStatus[]) => void;
  employeeRoles: string[];
  setEmployeeRoles: (val: string[]) => void;
  roleCriteria: Record<string, string[]>;
  setRoleCriteria: (val: Record<string, string[]>) => void;
  reportSignatures: { hrManager: string; executiveDirector: string };
  setReportSignatures: (val: { hrManager: string; executiveDirector: string }) => void;
  correspondenceTypes: CorrespondenceType[];
  setCorrespondenceTypes: (val: CorrespondenceType[]) => void;
  correspondencePriorities: CorrespondencePriority[];
  setCorrespondencePriorities: (val: CorrespondencePriority[]) => void;
  correspondenceStatuses: CorrespondenceStatus[];
  setCorrespondenceStatuses: (val: CorrespondenceStatus[]) => void;
  correspondenceConfidentialities: CorrespondenceConfidentiality[];
  setCorrespondenceConfidentialities: (val: CorrespondenceConfidentiality[]) => void;
  meetingRooms: MeetingRoom[];
  setMeetingRooms: (val: MeetingRoom[]) => void;
  meetingTypes: MeetingType[];
  setMeetingTypes: (val: MeetingType[]) => void;
  meetingStatuses: MeetingStatus[];
  setMeetingStatuses: (val: MeetingStatus[]) => void;
  meetingActionStatuses: MeetingActionStatus[];
  setMeetingActionStatuses: (val: MeetingActionStatus[]) => void;
  meetingPriorityStatuses: MeetingPriorityStatus[];
  setMeetingPriorityStatuses: (val: MeetingPriorityStatus[]) => void;
  meetingSignatures: Signature[];
  setMeetingSignatures: (val: Signature[]) => void;
  riskCategories: RiskCategory[];
  setRiskCategories: (val: RiskCategory[]) => void;
  riskStatuses: RiskStatus[];
  setRiskStatuses: (val: RiskStatus[]) => void;
  riskTreatmentStrategies: RiskTreatmentStrategy[];
  setRiskTreatmentStrategies: (val: RiskTreatmentStrategy[]) => void;
  kpiCategories: string[];
  setKpiCategories: (val: string[]) => void;
  schemas: RegistrySchema[];
  /** Registry definitions live in `quality_registries` + `quality_registry_fields`. */
  saveSchema: (schema: RegistrySchema) => Promise<void>;
  deleteSchema: (schemaId: string) => Promise<void>;
}

const SettingsContext = createContext<SettingsContextType | undefined>(undefined);

// Helper to adjust color brightness
const adjustColor = (color: string, amount: number) => {
  return '#' + color.replace(/^#/, '').replace(/../g, color => ('0'+Math.min(255, Math.max(0, parseInt(color, 16) + amount)).toString(16)).substr(-2));
};

export const SettingsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [isLoaded, setIsLoaded] = useState(false);
  const [isAnnouncementEnabled, setIsAnnouncementEnabled] = useState(false);
  const [announcementText, setAnnouncementText] = useState('إعلان هام: سيتم تحديث النظام اليوم في تمام الساعة 12 منتصف الليل.');
  const [facilityName, setFacilityName] = useState('المركز الطبي المتقدم');
  const [facilityNameEn, setFacilityNameEn] = useState('Advanced Medical Center');
  const [affiliatedEntity, setAffiliatedEntity] = useState('وزارة الصحة');
  const [affiliatedEntityEn, setAffiliatedEntityEn] = useState('Ministry of Health');
  const [departmentName, setDepartmentName] = useState('إدارة الشؤون السريرية');
  const [departmentNameEn, setDepartmentNameEn] = useState('Clinical Affairs Department');
  const [countryName, setCountryName] = useState('الجمهورية اليمنية');
  const [countryNameEn, setCountryNameEn] = useState('Republic of Yemen');
  const [logo, setLogo] = useState<string | null>(null);
  const [primaryColor, setPrimaryColor] = useState('#2563eb'); // Default blue
  const [secondaryColor, setSecondaryColor] = useState('#475569'); // Default slate
  const [language, setLanguage] = useState('ar'); // Default Arabic
  const [entityTypes, setEntityTypes] = useState<EntityType[]>([
    { id: '1', name: 'قطاع', level: 1 },
    { id: '2', name: 'إدارة عامة', level: 2 },
    { id: '3', name: 'إدارة', level: 3 },
    { id: '4', name: 'قسم', level: 4 },
    { id: '5', name: 'وحدة', level: 5 }
  ]);
  const [employeeSignatures, setEmployeeSignatures] = useState<Signature[]>([
    { id: '1', name: 'د. خالد العمري', role: 'مدير الإدارة' },
    { id: '2', name: 'أ. سارة أحمد', role: 'رئيس قسم الموارد البشرية' }
  ]);
  const [taskSignatures, setTaskSignatures] = useState<Signature[]>([
    { id: '3', name: 'م. أحمد سالم', role: 'مدير المشاريع' },
    { id: '4', name: 'د. خالد العمري', role: 'مدير الإدارة' }
  ]);
  const [employeeStatuses, setEmployeeStatuses] = useState<EmployeeStatus[]>([
    { id: 'active', label: 'نشط', color: '#10b981' },
    { id: 'on_leave', label: 'في إجازة', color: '#f59e0b' },
    { id: 'inactive', label: 'غير نشط', color: '#64748b' }
  ]);
  const [employeeRoles, setEmployeeRoles] = useState<string[]>([
    'طبيب استشاري', 'طبيب مقيم', 'رئيس قسم', 'أخصائي تمريض', 'إداري', 'سكرتارية'
  ]);
  const [roleCriteria, setRoleCriteria] = useState<Record<string, string[]>>({
    'طبيب استشاري': ['الدقة التشخيصية', 'الالتزام بالبروتوكولات', 'التواصل مع المرضى', 'القيادة'],
    'طبيب مقيم': ['سرعة الاستجابة', 'التعلم المستمر', 'الدقة في التقارير'],
    'أخصائي تمريض': ['العناية بالمرضى', 'الالتزام بالمواعيد', 'العمل الجماعي'],
    'إداري': ['سرعة الإنجاز', 'دقة البيانات', 'حل المشكلات']
  });
  const [reportSignatures, setReportSignatures] = useState({
    hrManager: 'أ. سارة أحمد',
    executiveDirector: 'د. عبدالله محمد'
  });

  const [correspondenceTypes, setCorrespondenceTypes] = useState<CorrespondenceType[]>([
    { id: 'internal', label: 'مراسلة داخلية', color: '#3b82f6', icon: 'FileText' },
    { id: 'external_in', label: 'مراسلة خارجية (وارد)', color: '#10b981', icon: 'ArrowDownLeft' },
    { id: 'external_out', label: 'مراسلة خارجية (صادر)', color: '#f59e0b', icon: 'ArrowUpRight' },
    { id: 'circular', label: 'تعميم', color: '#8b5cf6', icon: 'RotateCcw' }
  ]);

  const [correspondencePriorities, setCorrespondencePriorities] = useState<CorrespondencePriority[]>([
    { id: 'normal', label: 'عادي', color: '#64748b' },
    { id: 'urgent', label: 'عاجل', color: '#f59e0b' },
    { id: 'top_urgent', label: 'عاجل جداً', color: '#ef4444' },
    { id: 'confidential', label: 'سري', color: '#0f172a' }
  ]);

  const [correspondenceStatuses, setCorrespondenceStatuses] = useState<CorrespondenceStatus[]>([
    { id: 'new', label: 'جديد', color: '#3b82f6' },
    { id: 'read', label: 'مقروء', color: '#64748b' },
    { id: 'signed', label: 'معتمد رقمياً', color: '#0f172a' },
    { id: 'processed', label: 'تمت المعالجة', color: '#10b981' },
    { id: 'archived', label: 'مؤرشف', color: '#94a3b8' }
  ]);

  const [correspondenceConfidentialities, setCorrespondenceConfidentialities] = useState<CorrespondenceConfidentiality[]>([
    { id: 'public', label: 'عام', color: '#64748b' },
    { id: 'restricted', label: 'محدود', color: '#3b82f6' },
    { id: 'confidential', label: 'سري', color: '#f59e0b' },
    { id: 'top_confidential', label: 'سري للغاية', color: '#ef4444' }
  ]);

  const [meetingRooms, setMeetingRooms] = useState<MeetingRoom[]>([
    { id: '1', name: 'قاعة المؤتمرات الكبرى', capacity: 50, location: 'الدور الأرضي', facilities: ['شاشة عرض', 'نظام صوتي', 'ترجمة فورية'] },
    { id: '2', name: 'غرفة اجتماعات الإدارة', capacity: 12, location: 'الدور الأول', facilities: ['شاشة ذكية', 'سبورة بيضاء'] },
    { id: '3', name: 'قاعة ورش العمل', capacity: 25, location: 'الدور الثاني', facilities: ['أجهزة كمبيوتر', 'إنترنت عالي السرعة'] }
  ]);

  const [meetingTypes, setMeetingTypes] = useState<MeetingType[]>([
    { id: 'periodic', label: 'اجتماع دوري', color: '#3b82f6' },
    { id: 'emergency', label: 'اجتماع طارئ', color: '#ef4444' },
    { id: 'workshop', label: 'ورشة عمل', color: '#10b981' },
    { id: 'administrative', label: 'اجتماع إداري', color: '#64748b' }
  ]);

  const [meetingStatuses, setMeetingStatuses] = useState<MeetingStatus[]>([
    { id: 'scheduled', label: 'مجدول', color: '#3b82f6' },
    { id: 'ongoing', label: 'قيد الانعقاد', color: '#f59e0b' },
    { id: 'completed', label: 'مكتمل', color: '#10b981' },
    { id: 'cancelled', label: 'ملغي', color: '#ef4444' }
  ]);
  const [meetingActionStatuses, setMeetingActionStatuses] = useState<MeetingActionStatus[]>([
    { id: 'pending', label: 'قيد الانتظار', color: '#64748b' },
    { id: 'in-progress', label: 'قيد التنفيذ', color: '#3b82f6' },
    { id: 'completed', label: 'مكتمل', color: '#10b981' }
  ]);
  const [meetingPriorityStatuses, setMeetingPriorityStatuses] = useState<MeetingPriorityStatus[]>([
    { id: 'high', label: 'عاجل جداً', color: '#ef4444' },
    { id: 'medium', label: 'متوسط', color: '#f59e0b' },
    { id: 'low', label: 'عادي', color: '#3b82f6' }
  ]);
  const [meetingSignatures, setMeetingSignatures] = useState<Signature[]>([
    { id: '1', name: 'أ.د. رئيس الاجتماع', role: 'رئيس الاجتماع' },
    { id: '2', name: 'أ. مقرر الاجتماع', role: 'مقرر الاجتماع' }
  ]);

  const [riskCategories, setRiskCategories] = useState<RiskCategory[]>([
    { id: 'strategic', label: 'استراتيجية', color: '#8b5cf6' },
    { id: 'operational', label: 'تشغيلية', color: '#3b82f6' },
    { id: 'financial', label: 'مالية', color: '#10b981' },
    { id: 'compliance', label: 'الالتزام (قانونية/نظامية)', color: '#f59e0b' },
    { id: 'reputational', label: 'السمعة', color: '#ef4444' },
    { id: 'cybersecurity', label: 'أمن سيبراني / تقنية', color: '#6366f1' }
  ]);

  const [riskStatuses, setRiskStatuses] = useState<RiskStatus[]>([
    { id: 'identified', label: 'تم تحديدها', color: '#94a3b8' },
    { id: 'assessed', label: 'قيد التقييم', color: '#3b82f6' },
    { id: 'treated', label: 'تمت المعالجة', color: '#10b981' },
    { id: 'monitored', label: 'قيد المراقبة', color: '#f59e0b' },
    { id: 'closed', label: 'مغلقة', color: '#64748b' }
  ]);

  const [riskTreatmentStrategies, setRiskTreatmentStrategies] = useState<RiskTreatmentStrategy[]>([
    { id: 'avoid', label: 'تجنب (Avoid)', description: 'تجنب النشاط الذي يسبب الخطر' },
    { id: 'mitigate', label: 'تخفيف (Mitigate)', description: 'اتخاذ إجراءات لتقليل الاحتمالية أو الأثر' },
    { id: 'transfer', label: 'نقل/مشاركة (Transfer)', description: 'نقل الخطر لطرف ثالث مثل التأمين' },
    { id: 'accept', label: 'قبول (Accept)', description: 'القبول بالخطر لأنه ضمن مستوى التسامح' }
  ]);

  const [kpiCategories, setKpiCategories] = useState<string[]>([
    'النتائج السريرية', 'سلامة المرضى', 'الجودة والامتثال', 'الكفاءة', 'عام'
  ]);
  const [schemas, setSchemas] = useState<RegistrySchema[]>([]);

    const currentSettings = {
    isAnnouncementEnabled, announcementText, facilityName, facilityNameEn, affiliatedEntity, affiliatedEntityEn,
    departmentName, departmentNameEn, countryName, countryNameEn, logo, primaryColor, secondaryColor, language,
    entityTypes, employeeSignatures, taskSignatures, employeeStatuses,
    employeeRoles, roleCriteria, reportSignatures, correspondenceTypes, correspondencePriorities, correspondenceStatuses,
    correspondenceConfidentialities, meetingRooms, meetingTypes, meetingStatuses, meetingActionStatuses, meetingPriorityStatuses,
    meetingSignatures, riskCategories, riskStatuses, riskTreatmentStrategies, kpiCategories
  };

  // UI-only lists with no column of their own; they ride in `preferences`.
  const preferencesPayload = () => ({
    affiliatedEntityEn, departmentName, departmentNameEn, countryNameEn,
    entityTypes, employeeSignatures, taskSignatures, employeeStatuses, employeeRoles,
    roleCriteria, reportSignatures, correspondenceTypes, correspondencePriorities,
    correspondenceStatuses, correspondenceConfidentialities, meetingRooms, meetingTypes,
    meetingStatuses, meetingActionStatuses, meetingPriorityStatuses, meetingSignatures,
    riskCategories, riskStatuses, riskTreatmentStrategies, kpiCategories,
  });

  // The logo bytes live in `FileObject`; only its id stays on the settings row.
  const serverPayload = (): Partial<ServerSettings> => ({
    facilityName,
    facilityNameEn,
    affiliatedEntity,
    countryName,
    primaryColor,
    secondaryColor,
    language,
    isAnnouncementOn: isAnnouncementEnabled,
    announcementText,
    preferences: preferencesPayload(),
  });

  useEffect(() => {
    // The logo is a `FileObject` served by the API, and this endpoint is public
    // so the login screen can be branded before anyone signs in.
    void api
      .get<{ logoPath: string | null }>('/reference/branding')
      .then((branding) => {
        if (branding?.logoPath) setLogo(brandingLogoUrl());
      })
      .catch(() => undefined);

    const loadSettings = async () => {
      try {
        const settings = await loadServerSettings();
        if (!settings) return;
        // UI-only lists come from `preferences`; real columns win on a clash.
        const data: Record<string, any> = { ...(settings.preferences ?? {}), ...settings };
        if (settings.isAnnouncementOn !== undefined) setIsAnnouncementEnabled(settings.isAnnouncementOn);
        if (data.announcementText !== undefined) setAnnouncementText(data.announcementText);
        if (data.facilityName !== undefined) setFacilityName(data.facilityName);
        if (data.facilityNameEn !== undefined) setFacilityNameEn(data.facilityNameEn);
        if (data.affiliatedEntity !== undefined) setAffiliatedEntity(data.affiliatedEntity);
        if (data.affiliatedEntityEn !== undefined) setAffiliatedEntityEn(data.affiliatedEntityEn);
        if (data.departmentName !== undefined) setDepartmentName(data.departmentName);
        if (data.departmentNameEn !== undefined) setDepartmentNameEn(data.departmentNameEn);
        if (data.countryName !== undefined) setCountryName(data.countryName);
        if (data.countryNameEn !== undefined) setCountryNameEn(data.countryNameEn);
        if (data.primaryColor !== undefined) setPrimaryColor(data.primaryColor);
        if (data.secondaryColor !== undefined) setSecondaryColor(data.secondaryColor);
        if (data.language !== undefined) setLanguage(data.language);
        if (data.entityTypes !== undefined) setEntityTypes(data.entityTypes);
        if (data.employeeSignatures !== undefined) setEmployeeSignatures(data.employeeSignatures);
        if (data.taskSignatures !== undefined) setTaskSignatures(data.taskSignatures);
        if (data.employeeStatuses !== undefined) setEmployeeStatuses(data.employeeStatuses);
        if (data.employeeRoles !== undefined) setEmployeeRoles(data.employeeRoles);
        if (data.roleCriteria !== undefined) setRoleCriteria(data.roleCriteria);
        if (data.reportSignatures !== undefined) setReportSignatures(data.reportSignatures);
        if (data.correspondenceTypes !== undefined) setCorrespondenceTypes(data.correspondenceTypes);
        if (data.correspondencePriorities !== undefined) setCorrespondencePriorities(data.correspondencePriorities);
        if (data.correspondenceStatuses !== undefined) setCorrespondenceStatuses(data.correspondenceStatuses);
        if (data.correspondenceConfidentialities !== undefined) setCorrespondenceConfidentialities(data.correspondenceConfidentialities);
        if (data.meetingRooms !== undefined) setMeetingRooms(data.meetingRooms);
        if (data.meetingTypes !== undefined) setMeetingTypes(data.meetingTypes);
        if (data.meetingStatuses !== undefined) setMeetingStatuses(data.meetingStatuses);
        if (data.meetingActionStatuses !== undefined) setMeetingActionStatuses(data.meetingActionStatuses);
        if (data.meetingPriorityStatuses !== undefined) setMeetingPriorityStatuses(data.meetingPriorityStatuses);
        if (data.meetingSignatures !== undefined) setMeetingSignatures(data.meetingSignatures);
        if (data.riskCategories !== undefined) setRiskCategories(data.riskCategories);
        if (data.riskStatuses !== undefined) setRiskStatuses(data.riskStatuses);
        if (data.riskTreatmentStrategies !== undefined) setRiskTreatmentStrategies(data.riskTreatmentStrategies);
        if (data.kpiCategories !== undefined) setKpiCategories(data.kpiCategories);
      } catch (e) {
        // Signed out: the defaults from `/reference/branding` stay in place.
        console.error("Error loading settings", e);
      } finally {
        setIsLoaded(true);
      }
    };
    loadSettings();
  }, []); // Run once on mount

  // Registry definitions are server-owned and need a session: this provider also
  // mounts on the login screen, before a token exists, so load them on sign-in
  // (and drop them on sign-out) instead of once at mount.
  useEffect(() => {
    if (!isAuthenticated) {
      setSchemas([]);
      return;
    }
    let active = true;
    void fetchRegistrySchemas(initialSchemasDb)
      .then((loaded) => {
        if (active) setSchemas(loaded);
      })
      .catch((e) => console.error('Error loading quality registries', e));
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const saveSchema = async (schema: RegistrySchema) => {
    const saved = await saveRegistrySchema(schema);
    setSchemas((current) => {
      const exists = current.some((item) => item.id === saved.id);
      return exists ? current.map((item) => (item.id === saved.id ? saved : item)) : [...current, saved];
    });
  };

  const deleteSchema = async (schemaId: string) => {
    await deleteRegistrySchema(schemaId);
    setSchemas((current) => current.filter((item) => item.id !== schemaId));
  };

  // Sync settings when they change, but only after loaded
  useEffect(() => {
    // Nothing to persist before sign-in; the token is in memory only.
    if (!isLoaded || !hasAccessToken()) return;
    const saveSettings = async () => {
      try {
        await saveServerSettings(serverPayload());
      } catch (e) {
        console.error("Error saving settings", e);
      }
    };
    const timer = setTimeout(saveSettings, 1000); // Debounce
    return () => clearTimeout(timer);
  }, [isLoaded, currentSettings.isAnnouncementEnabled, currentSettings.announcementText, currentSettings.facilityName, currentSettings.facilityNameEn, currentSettings.affiliatedEntity, currentSettings.affiliatedEntityEn, currentSettings.departmentName, currentSettings.departmentNameEn, currentSettings.countryName, currentSettings.countryNameEn, currentSettings.logo, currentSettings.primaryColor, currentSettings.secondaryColor, currentSettings.language, currentSettings.entityTypes, currentSettings.employeeSignatures, currentSettings.taskSignatures, currentSettings.employeeStatuses, currentSettings.employeeRoles, currentSettings.roleCriteria, currentSettings.reportSignatures, currentSettings.correspondenceTypes, currentSettings.correspondencePriorities, currentSettings.correspondenceStatuses, currentSettings.correspondenceConfidentialities, currentSettings.meetingRooms, currentSettings.meetingTypes, currentSettings.meetingStatuses, currentSettings.meetingActionStatuses, currentSettings.meetingPriorityStatuses, currentSettings.meetingSignatures, currentSettings.riskCategories, currentSettings.riskStatuses, currentSettings.riskTreatmentStrategies, currentSettings.kpiCategories]);

  // Apply body dir when language changes
  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  // Apply CSS variables when colors change
  useEffect(() => {
    const root = document.documentElement;
    
    // Primary color shades
    root.style.setProperty('--color-primary-50', adjustColor(primaryColor, 180));
    root.style.setProperty('--color-primary-100', adjustColor(primaryColor, 140));
    root.style.setProperty('--color-primary-500', adjustColor(primaryColor, 20));
    root.style.setProperty('--color-primary-600', primaryColor);
    root.style.setProperty('--color-primary-700', adjustColor(primaryColor, -20));
    root.style.setProperty('--color-primary-900', adjustColor(primaryColor, -60));

    // Secondary color (if mapped, currently just a single var if needed, or we can use it on UI directly)
    root.style.setProperty('--color-secondary-600', secondaryColor);

  }, [primaryColor, secondaryColor]);

  return (
    <SettingsContext.Provider value={{
      isAnnouncementEnabled, setIsAnnouncementEnabled,
      announcementText, setAnnouncementText,
      facilityName, setFacilityName,
      facilityNameEn, setFacilityNameEn,
      affiliatedEntity, setAffiliatedEntity,
      affiliatedEntityEn, setAffiliatedEntityEn,
      departmentName, setDepartmentName,
      departmentNameEn, setDepartmentNameEn,
      countryName, setCountryName,
      countryNameEn, setCountryNameEn,
      logo, setLogo,
      primaryColor, setPrimaryColor,
      secondaryColor, setSecondaryColor,
      language, setLanguage,
      entityTypes, setEntityTypes,
      employeeSignatures, setEmployeeSignatures,
      taskSignatures, setTaskSignatures,
      employeeStatuses, setEmployeeStatuses,
      employeeRoles, setEmployeeRoles,
      roleCriteria, setRoleCriteria,
      reportSignatures, setReportSignatures,
      correspondenceTypes, setCorrespondenceTypes,
      correspondencePriorities, setCorrespondencePriorities,
      correspondenceStatuses, setCorrespondenceStatuses,
      correspondenceConfidentialities, setCorrespondenceConfidentialities,
      meetingRooms, setMeetingRooms,
      meetingTypes, setMeetingTypes,
      meetingStatuses, setMeetingStatuses,
      meetingActionStatuses, setMeetingActionStatuses,
      meetingPriorityStatuses, setMeetingPriorityStatuses,
      meetingSignatures, setMeetingSignatures,
      riskCategories, setRiskCategories,
      riskStatuses, setRiskStatuses,
      riskTreatmentStrategies, setRiskTreatmentStrategies,
      kpiCategories, setKpiCategories,
      schemas, saveSchema, deleteSchema
    }}>
      {isLoaded ? children : null}
    </SettingsContext.Provider>
  );
};

export const useSettings = () => {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
};
