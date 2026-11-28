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

import { collection, getDocs, doc, setDoc, writeBatch } from 'firebase/firestore';
import { db as firestoreDb } from '../firebase';

/**
 * Database Service Interface
 * Replaced localStorage with Firebase Firestore.
 */
class QualityDatabase {
  
  // -- Action Plans --
  async getActionPlans(): Promise<ActionPlan[]> {
    try {
      const snapshot = await getDocs(collection(firestoreDb, 'actionPlans'));
      const plans = snapshot.docs.map(doc => doc.data() as ActionPlan);
      return plans;
    } catch (error) {
      console.error("Error getting action plans from Firestore:", error);
      // Fallback or handle error
      return [];
    }
  }

  async saveActionPlans(plans: ActionPlan[]): Promise<void> {
    try {
      const currentSnap = await getDocs(collection(firestoreDb, 'actionPlans'));
      const batch = writeBatch(firestoreDb);
      
      const nextIds = new Set(plans.map(p => p.id));
      
      currentSnap.docs.forEach(docSnap => {
          if (!nextIds.has(docSnap.id)) {
              batch.delete(docSnap.ref);
          }
      });

      plans.forEach(plan => {
        const docRef = doc(firestoreDb, 'actionPlans', plan.id);
        batch.set(docRef, plan);
      });
      await batch.commit();
    } catch (error) {
      console.error("Error saving action plans to Firestore:", error);
    }
  }

  // -- Records --
  async getRecords(): Promise<DynamicRecord[]> {
    try {
      const snapshot = await getDocs(collection(firestoreDb, 'records'));
      if (snapshot.empty) {
        return [];
      }
      return snapshot.docs.map(doc => doc.data() as DynamicRecord);
    } catch (error) {
      console.error("Error getting records from Firestore:", error);
      return initialRecordsDb;
    }
  }

  async saveRecords(records: DynamicRecord[]): Promise<void> {
    try {
      const currentSnap = await getDocs(collection(firestoreDb, 'records'));
      const batch = writeBatch(firestoreDb);
      
      const nextIds = new Set(records.map(r => r.id));
      
      currentSnap.docs.forEach(docSnap => {
          if (!nextIds.has(docSnap.id)) {
              batch.delete(docSnap.ref);
          }
      });

      records.forEach(record => {
        const docRef = doc(firestoreDb, 'records', record.id);
        batch.set(docRef, record);
      });
      await batch.commit();
    } catch (error) {
      console.error("Error saving records to Firestore:", error);
    }
  }
}

export const db = new QualityDatabase();

