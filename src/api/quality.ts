import { api, Paged } from './client';
import { RegistrySchema } from '../types';
import { loadEmployees, loadOrgEntities } from './reference';
import type { ActionPlan, DynamicRecord } from '../db/quality';

/**
 * The quality screen defines its registries client-side (`RegistrySchema`), so
 * each schema is mapped to its server row by `legacyId` (falling back to the
 * name). Records and action plans carry the client id in `legacyId` too, which
 * keeps the UI ids stable while PostgreSQL owns the primary keys.
 */
interface ApiRegistry {
  id: string;
  legacyId?: string | null;
  name: string;
}

interface ApiRecord {
  id: string;
  legacyId?: string | null;
  registryId: string;
  registry?: { id: string; legacyId?: string | null; name?: string } | null;
  orgEntityId?: string | null;
  patientName?: string | null;
  mrn?: string | null;
  gender?: string | null;
  age?: string | null;
  ageUnit?: string | null;
  diagnosis?: string | null;
  fieldValues?: Record<string, any> | null;
  createdAt?: string;
}

interface ApiPlan {
  id: string;
  legacyId?: string | null;
  registryId: string;
  registry?: { id: string; legacyId?: string | null; name?: string } | null;
  orgEntityId?: string | null;
  identifiedGap: string;
  actionSteps: string;
  assignedEmployee?: { fullName?: string } | null;
  dueDate?: string | null;
  status?: 'pending' | 'in_progress' | 'completed';
  createdAt?: string;
}

const registryIdBySchema = new Map<string, string>();
const schemaIdByRegistry = new Map<string, string>();
const persistedRecordIds = new Set<string>();
const persistedPlanIds = new Set<string>();
/** UI id (legacyId) → server primary key, used by PATCH and DELETE. */
const serverRecordIdByUiId = new Map<string, string>();
const serverPlanIdByUiId = new Map<string, string>();
/** Schemas whose registry could not be created (no permission); don't retry every load. */
const failedRegistrySchemas = new Set<string>();

const optional = (value: string | null | undefined): string | undefined => value ?? undefined;

/**
 * Creates the server registries that the client-side schemas do not have yet.
 * Best-effort: a user who may view quality but not create registries still
 * gets the existing records and plans, so a failed write never hides data.
 */
export async function syncRegistries(schemas: RegistrySchema[]): Promise<void> {
  let rows: ApiRegistry[];
  try {
    const response = await api.get<Paged<ApiRegistry>>('/quality/registries?pageSize=200');
    rows = response.items ?? [];
  } catch (error) {
    console.warn('quality registries unavailable; keeping existing records', error);
    return;
  }
  const byLegacy = new Map(rows.filter((row) => row.legacyId).map((row) => [row.legacyId as string, row]));
  const byName = new Map(rows.map((row) => [row.name, row]));

  for (const schema of schemas) {
    if (failedRegistrySchemas.has(schema.id)) continue;
    const match = byLegacy.get(schema.id) ?? byName.get(schema.name);
    if (match) {
      registryIdBySchema.set(schema.id, match.id);
      schemaIdByRegistry.set(match.id, schema.id);
      continue;
    }
    try {
      const created = await api.post<ApiRegistry>('/quality/registries', {
        legacyId: schema.id,
        name: schema.name,
        kpiName: schema.kpiName,
        targetValue: String(schema.target ?? ''),
        bestDirection: schema.bestDirection ?? 'higher',
        includePatientInfo: Boolean(schema.includePatientInfo),
        iconName: schema.iconName,
      });
      registryIdBySchema.set(schema.id, created.id);
      schemaIdByRegistry.set(created.id, schema.id);
    } catch (error) {
      // No create permission (or a rejected schema): skip only this registry.
      failedRegistrySchemas.add(schema.id);
      console.warn(`could not create registry «${schema.name}»`, error);
    }
  }
}

async function orgNames(): Promise<Map<string, string>> {
  const orgs = await loadOrgEntities();
  return new Map(orgs.map((org) => [org.id, org.name]));
}

async function orgIdForName(name: string): Promise<string | null> {
  if (!name) return null;
  const orgs = await loadOrgEntities();
  return orgs.find((org) => org.name === name)?.id ?? null;
}

function schemaIdFor(row: { registryId: string; registry?: { legacyId?: string | null } | null }): string {
  return row.registry?.legacyId ?? schemaIdByRegistry.get(row.registryId) ?? row.registryId;
}

export async function fetchQualityRecords(): Promise<DynamicRecord[]> {
  const [response, names] = await Promise.all([
    api.get<Paged<ApiRecord>>('/quality/records?pageSize=500&sort=createdAt&order=asc'),
    orgNames(),
  ]);
  return (response.items ?? []).map((row) => {
    const uiId = row.legacyId ?? row.id;
    persistedRecordIds.add(uiId);
    serverRecordIdByUiId.set(uiId, row.id);
    return {
      id: uiId,
      schemaId: schemaIdFor(row),
      department: row.orgEntityId ? names.get(row.orgEntityId) ?? '' : '',
      patientName: optional(row.patientName),
      mrn: optional(row.mrn),
      gender: optional(row.gender),
      age: optional(row.age),
      ageUnit: optional(row.ageUnit),
      diagnosis: optional(row.diagnosis),
      data: row.fieldValues ?? {},
      createdAt: row.createdAt ?? new Date().toISOString(),
    };
  });
}

const planStatusFrom = (status: ApiPlan['status']): ActionPlan['status'] =>
  status === 'completed' ? 'completed' : status === 'in_progress' ? 'in-progress' : 'pending';

const planStatusTo = (status: ActionPlan['status']): 'pending' | 'in_progress' | 'completed' =>
  status === 'completed' ? 'completed' : status === 'in-progress' ? 'in_progress' : 'pending';

export async function fetchQualityPlans(): Promise<ActionPlan[]> {
  const [response, names] = await Promise.all([
    api.get<Paged<ApiPlan>>('/quality/plans?pageSize=500&sort=dueDate&order=asc'),
    orgNames(),
  ]);
  return (response.items ?? []).map((row) => {
    const uiId = row.legacyId ?? row.id;
    persistedPlanIds.add(uiId);
    serverPlanIdByUiId.set(uiId, row.id);
    return {
      id: uiId,
      schemaId: schemaIdFor(row),
      department: row.orgEntityId ? names.get(row.orgEntityId) ?? '' : '',
      identifiedGap: row.identifiedGap,
      actionSteps: row.actionSteps,
      assignedTo: row.assignedEmployee?.fullName ?? '',
      dueDate: row.dueDate?.slice(0, 10) ?? '',
      status: planStatusFrom(row.status),
      createdAt: row.createdAt ?? new Date().toISOString(),
    };
  });
}

export async function createQualityRecord(record: DynamicRecord): Promise<DynamicRecord> {
  if (persistedRecordIds.has(record.id)) return record;
  const registryId = registryIdBySchema.get(record.schemaId);
  if (!registryId) throw new Error('سجل الجودة غير مربوط بالخادم بعد، أعد تحميل الشاشة.');
  const orgEntityId = await orgIdForName(record.department);
  if (!orgEntityId) throw new Error(`القسم «${record.department}» غير موجود في الهيكل التنظيمي.`);

  const created = await api.post<ApiRecord>('/quality/records', {
    legacyId: record.id,
    registryId,
    orgEntityId,
    patientName: record.patientName || null,
    mrn: record.mrn || null,
    gender: record.gender || null,
    age: record.age || null,
    ageUnit: record.ageUnit || null,
    diagnosis: record.diagnosis || null,
    fieldValues: record.data ?? {},
  });
  const uiId = created.legacyId ?? record.id;
  persistedRecordIds.add(uiId);
  serverRecordIdByUiId.set(uiId, created.id);
  return { ...record, id: uiId };
}

export async function updateQualityRecord(record: DynamicRecord): Promise<DynamicRecord> {
  const serverId = serverRecordIdByUiId.get(record.id);
  if (!serverId) throw new Error('هذا السجل غير محفوظ على الخادم بعد، أعد تحميل الشاشة.');
  const registryId = registryIdBySchema.get(record.schemaId);
  if (!registryId) throw new Error('سجل الجودة غير مربوط بالخادم بعد، أعد تحميل الشاشة.');
  const orgEntityId = await orgIdForName(record.department);
  if (!orgEntityId) throw new Error(`القسم «${record.department}» غير موجود في الهيكل التنظيمي.`);

  await api.patch<ApiRecord>(`/quality/records/${serverId}`, {
    registryId,
    orgEntityId,
    patientName: record.patientName || null,
    mrn: record.mrn || null,
    gender: record.gender || null,
    age: record.age || null,
    ageUnit: record.ageUnit || null,
    diagnosis: record.diagnosis || null,
    fieldValues: record.data ?? {},
  });
  return record;
}

export async function deleteQualityRecord(recordId: string): Promise<void> {
  const serverId = serverRecordIdByUiId.get(recordId);
  if (!serverId) throw new Error('هذا السجل غير محفوظ على الخادم بعد، أعد تحميل الشاشة.');
  await api.delete(`/quality/records/${serverId}`);
  serverRecordIdByUiId.delete(recordId);
  persistedRecordIds.delete(recordId);
}

export async function createQualityPlan(plan: ActionPlan): Promise<ActionPlan> {
  if (persistedPlanIds.has(plan.id)) return plan;
  const registryId = registryIdBySchema.get(plan.schemaId);
  if (!registryId) throw new Error('المؤشر غير مربوط بالخادم بعد، أعد تحميل الشاشة.');
  const orgEntityId = await orgIdForName(plan.department);
  if (!orgEntityId) throw new Error(`القسم «${plan.department}» غير موجود في الهيكل التنظيمي.`);

  const employees = await loadEmployees();
  const assignee = employees.find((employee) => employee.name === plan.assignedTo);
  const created = await api.post<ApiPlan>('/quality/plans', {
    legacyId: plan.id,
    registryId,
    orgEntityId,
    identifiedGap: plan.identifiedGap,
    actionSteps: plan.actionSteps,
    assignedEmployeeId: assignee?.id ?? null,
    dueDate: plan.dueDate,
    status: planStatusTo(plan.status),
  });
  const uiId = created.legacyId ?? plan.id;
  persistedPlanIds.add(uiId);
  serverPlanIdByUiId.set(uiId, created.id);
  return { ...plan, id: uiId };
}

export async function updateQualityPlan(plan: ActionPlan): Promise<ActionPlan> {
  const serverId = serverPlanIdByUiId.get(plan.id);
  if (!serverId) throw new Error('هذه الخطة غير محفوظة على الخادم بعد، أعد تحميل الشاشة.');
  const registryId = registryIdBySchema.get(plan.schemaId);
  if (!registryId) throw new Error('المؤشر غير مربوط بالخادم بعد، أعد تحميل الشاشة.');
  const orgEntityId = await orgIdForName(plan.department);
  if (!orgEntityId) throw new Error(`القسم «${plan.department}» غير موجود في الهيكل التنظيمي.`);

  const employees = await loadEmployees();
  const assignee = employees.find((employee) => employee.name === plan.assignedTo);
  await api.patch<ApiPlan>(`/quality/plans/${serverId}`, {
    registryId,
    orgEntityId,
    identifiedGap: plan.identifiedGap,
    actionSteps: plan.actionSteps,
    assignedEmployeeId: assignee?.id ?? null,
    dueDate: plan.dueDate,
    status: planStatusTo(plan.status),
  });
  return plan;
}

export async function deleteQualityPlan(planId: string): Promise<void> {
  const serverId = serverPlanIdByUiId.get(planId);
  if (!serverId) throw new Error('هذه الخطة غير محفوظة على الخادم بعد، أعد تحميل الشاشة.');
  await api.delete(`/quality/plans/${serverId}`);
  serverPlanIdByUiId.delete(planId);
  persistedPlanIds.delete(planId);
}
