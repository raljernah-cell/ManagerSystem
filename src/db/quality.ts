import { RegistrySchema } from '../types';

export interface ActionPlan {
  id: string;
  schemaId: string;
  department: string;
  identifiedGap: string;
  actionSteps: string;
  assignedTo: string;
  dueDate: string;
  status: 'pending' | 'in-progress' | 'completed';
  createdAt: string;
}

export interface DynamicRecord {
  id: string;
  schemaId: string;
  department: string;
  patientName?: string;
  mrn?: string;
  gender?: string;
  age?: string;
  ageUnit?: string;
  diagnosis?: string;
  data: Record<string, any>;
  createdAt: string;
}

export const initialSchemasDb: RegistrySchema[] = [
  {
    id: 'schema-mortality',
    name: 'سجل الوفيات',
    iconName: 'UserMinus',
    includePatientInfo: true,
    kpiName: 'معدل الوفيات الإجمالي',
    target: '2',
    bestDirection: 'lower',
    category: 'النتائج السريرية',
    owner: 'الشؤون السريرية',
    fields: [
      { id: 'f-date', label: 'تاريخ ووقت الوفاة', type: 'datetime-local', required: true },
      { id: 'f-cause', label: 'السبب المباشر للوفاة', type: 'text', required: true },
      { id: 'f-doc', label: 'اسم الطبيب المعالج', type: 'text', required: true },
    ]
  },
  {
    id: 'schema-bedsores',
    name: 'سجل قرح الفراش',
    iconName: 'ActivitySquare',
    includePatientInfo: true,
    kpiName: 'معدل قرح الفراش المكتسبة',
    target: '1',
    bestDirection: 'lower',
    category: 'سلامة المرضى',
    owner: 'التمريض',
    fields: [
      { id: 'f-bdate', label: 'تاريخ الاكتشاف', type: 'date', required: true },
      { id: 'f-bloc', label: 'مكان القرحة', type: 'text', required: true },
      { id: 'f-bstage', label: 'الدرجة', type: 'select', options: 'الأولى,الثانية,الثالثة,الرابعة,غير قابلة للتصنيف', required: true },
      { id: 'f-bacq', label: 'المنشأ', type: 'select', options: 'داخلي (مكتسب بالمستشفى),خارجي (قبل الدخول)', required: true },
    ]
  },
  {
    id: 'schema-falls',
    name: 'سجل السقوط',
    iconName: 'FileWarning',
    includePatientInfo: true,
    kpiName: 'معدل سقوط المرضى',
    target: '0',
    bestDirection: 'lower',
    category: 'سلامة المرضى',
    owner: 'الجودة والتمريض',
    fields: [
      { id: 'f-fdate', label: 'تاريخ السقوط', type: 'datetime-local', required: true },
      { id: 'f-frisk', label: 'درجة الخطورة', type: 'select', options: 'عالي,متوسط,منخفض', required: true },
      { id: 'f-fsev', label: 'مستوى الضرر', type: 'select', options: 'بدون ضرر,ضرر خفيف,ضرر متوسط,ضرر جسيم,وفاة', required: true },
    ]
  }
];

export const initialRecordsDb: DynamicRecord[] = [
  {
    id: 'REC-101',
    schemaId: 'schema-mortality',
    department: 'العناية المركزة',
    patientName: 'صالح عبدالله',
    mrn: 'MRN-84721',
    gender: 'ذكر',
    age: '72',
    ageUnit: 'سنة',
    diagnosis: 'فشل قلبي حاد',
    data: { 'f-date': '2026-08-10T14:30', 'f-cause': 'توقف القلب التنفسي', 'f-doc': 'د. خالد سعيد' },
    createdAt: '2026-08-10T15:00:00Z'
  },
  {
    id: 'REC-102',
    schemaId: 'schema-bedsores',
    department: 'الباطنية',
    patientName: 'فاطمة عبدالرحمن',
    mrn: 'MRN-33214',
    gender: 'أنثى',
    age: '65',
    ageUnit: 'سنة',
    diagnosis: 'جلطة دماغية',
    data: { 'f-bdate': '2026-08-12', 'f-bloc': 'أسفل الظهر (Sacrum)', 'f-bstage': 'الثانية', 'f-bacq': 'داخلي (مكتسب بالمستشفى)' },
    createdAt: '2026-08-12T09:00:00Z'
  }
];

export const yearlyDataDb = [
  { month: 'يناير', compliance: 85, patientSat: 82 },
  { month: 'فبراير', compliance: 88, patientSat: 84 },
  { month: 'مارس', compliance: 82, patientSat: 81 },
  { month: 'أبريل', compliance: 91, patientSat: 86 },
  { month: 'مايو', compliance: 94, patientSat: 89 },
  { month: 'يونيو', compliance: 95, patientSat: 90 },
  { month: 'يوليو', compliance: 93, patientSat: 91 },
  { month: 'أغسطس', compliance: 96, patientSat: 92 },
];

import {
  createQualityPlan,
  createQualityRecord,
  deleteQualityPlan,
  deleteQualityRecord,
  fetchQualityPlans,
  fetchQualityRecords,
  syncRegistries,
  updateQualityPlan,
  updateQualityRecord,
} from '../api/quality';

/**
 * Quality records and action plans live in PostgreSQL. The screen's registry
 * schemas are local, so `syncSchemas` first maps them to server registries
 * (creating the missing ones) before any record is read or written.
 */
class QualityDatabase {
  async syncSchemas(schemas: RegistrySchema[]): Promise<void> {
    await syncRegistries(schemas);
  }

  async getActionPlans(): Promise<ActionPlan[]> {
    return fetchQualityPlans();
  }

  /** Persists every plan whose `id` is not on the server yet. */
  async saveActionPlans(plans: ActionPlan[]): Promise<ActionPlan[]> {
    const saved: ActionPlan[] = [];
    for (const plan of plans) {
      saved.push(await createQualityPlan(plan));
    }
    return saved;
  }

  async getRecords(): Promise<DynamicRecord[]> {
    return fetchQualityRecords();
  }

  /** Persists every record whose `id` is not on the server yet. */
  async saveRecords(records: DynamicRecord[]): Promise<DynamicRecord[]> {
    const saved: DynamicRecord[] = [];
    for (const record of records) {
      saved.push(await createQualityRecord(record));
    }
    return saved;
  }

  /** Updates an existing record via PATCH and returns the refreshed list. */
  async updateRecord(record: DynamicRecord): Promise<DynamicRecord[]> {
    const updated = await updateQualityRecord(record);
    const current = await fetchQualityRecords();
    return current.map((row) => (row.id === updated.id ? updated : row));
  }

  /** Deletes a record via DELETE and returns the refreshed list. */
  async deleteRecord(recordId: string): Promise<DynamicRecord[]> {
    await deleteQualityRecord(recordId);
    return fetchQualityRecords();
  }

  /** Updates an existing action plan via PATCH and returns the refreshed list. */
  async updateActionPlan(plan: ActionPlan): Promise<ActionPlan[]> {
    const updated = await updateQualityPlan(plan);
    const current = await fetchQualityPlans();
    return current.map((row) => (row.id === updated.id ? updated : row));
  }

  /** Deletes an action plan via DELETE and returns the refreshed list. */
  async deleteActionPlan(planId: string): Promise<ActionPlan[]> {
    await deleteQualityPlan(planId);
    return fetchQualityPlans();
  }
}

export const db = new QualityDatabase();

