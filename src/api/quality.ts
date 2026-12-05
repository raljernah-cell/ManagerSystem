import { api, Paged } from './client';
import { FieldType, RegistrySchema } from '../types';
import { loadEmployees, loadOrgEntities } from './reference';
import type { ActionPlan, DynamicRecord } from '../db/quality';

/**
 * The quality screen defines its registries client-side (`RegistrySchema`), so
 * each schema is mapped to its server row by `legacyId` (falling back to the
 * name). Records and action plans carry the client id in `legacyId` too, which
 * keeps the UI ids stable while PostgreSQL owns the primary keys.
 */
interface ApiRegistryField {
  id: string;
  fieldKey: string;
  label: string;
  fieldType: string;
  optionsCsv?: string | null;
  isRequired: boolean;
  sortOrder: number;
}

interface ApiRegistry {
  id: string;
  legacyId?: string | null;
  name: string;
  iconName?: string | null;
  includePatientInfo?: boolean;
  kpiName?: string | null;
  targetValue?: string | null;
  categoryLabel?: string | null;
  ownerLabel?: string | null;
  numeratorLabel?: string | null;
  denominatorLabel?: string | null;
  factor?: string | null;
  bestDirection?: string | null;
  fields?: ApiRegistryField[];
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
/** UI id (legacyId) → server primary key; also marks what is already persisted. */
const serverRecordIdByUiId = new Map<string, string>();
const serverPlanIdByUiId = new Map<string, string>();

const optional = (value: string | null | undefined): string | undefined => value ?? undefined;
const FIELD_TYPES: FieldType[] = ['text', 'number', 'date', 'datetime-local', 'select'];

const toFieldType = (value?: string | null): FieldType =>
  FIELD_TYPES.includes(value as FieldType) ? (value as FieldType) : 'text';

/** Server row → the shape the quality screen and its builder already use. */
function toSchema(row: ApiRegistry): RegistrySchema {
  const uiId = row.legacyId ?? row.id;
  registryIdBySchema.set(uiId, row.id);
  schemaIdByRegistry.set(row.id, uiId);
  return {
    id: uiId,
    name: row.name,
    iconName: row.iconName ?? 'LayoutList',
    includePatientInfo: Boolean(row.includePatientInfo),
    kpiName: row.kpiName ?? '',
    target: row.targetValue ?? '',
    category: row.categoryLabel ?? '',
    owner: row.ownerLabel ?? '',
    bestDirection: row.bestDirection === 'lower' ? 'lower' : 'higher',
    numerator: optional(row.numeratorLabel),
    denominator: optional(row.denominatorLabel),
    factor: optional(row.factor),
    fields: (row.fields ?? []).map((field) => ({
      id: field.fieldKey,
      label: field.label,
      type: toFieldType(field.fieldType),
      options: field.optionsCsv ?? '',
      required: field.isRequired,
    })),
  };
}

function registryPayload(schema: RegistrySchema) {
  return {
    legacyId: schema.id,
    name: schema.name,
    iconName: schema.iconName,
    includePatientInfo: Boolean(schema.includePatientInfo),
    kpiName: schema.kpiName,
    targetValue: String(schema.target ?? ''),
    categoryLabel: schema.category || null,
    ownerLabel: schema.owner || null,
    numeratorLabel: schema.numerator || null,
    denominatorLabel: schema.denominator || null,
    factor: schema.factor || null,
    bestDirection: schema.bestDirection === 'lower' ? 'lower' : 'higher',
  };
}

async function listRegistryRows(): Promise<ApiRegistry[]> {
  const response = await api.get<Paged<ApiRegistry>>('/quality/registries?pageSize=200&sort=name&order=asc');
  return response.items ?? [];
}

async function putFields(registryId: string, schema: RegistrySchema): Promise<ApiRegistryField[]> {
  const response = await api.put<{ items: ApiRegistryField[] }>(`/quality/registries/${registryId}/fields`, {
    fields: schema.fields.map((field) => ({
      key: field.id,
      label: field.label,
      type: field.type,
      options: field.options ?? '',
      required: Boolean(field.required),
    })),
  });
  return response.items ?? [];
}

/**
 * Reads the registry schemas from PostgreSQL. A fresh install (or one that
 * still only has `preferences.schemas`) is seeded from `seeds` once, and a
 * registry whose field list is empty inherits the matching seed fields.
 */
export async function fetchRegistrySchemas(seeds: RegistrySchema[] = []): Promise<RegistrySchema[]> {
  let rows = await listRegistryRows();
  const seedFor = (row: ApiRegistry) => seeds.find((seed) => seed.id === row.legacyId || seed.name === row.name);
  let mutated = false;

  if (rows.length === 0) {
    for (const seed of seeds) {
      const created = await api.post<ApiRegistry>('/quality/registries', registryPayload(seed));
      if (seed.fields.length) await putFields(created.id, seed);
      mutated = true;
    }
  } else {
    for (const row of rows) {
      const seed = seedFor(row);
      if (!seed) continue;
      let changed = false;
      if ((row.fields?.length ?? 0) === 0 && seed.fields.length) {
        await putFields(row.id, seed);
        changed = true;
      }
      if (!row.categoryLabel || !row.ownerLabel) {
        await api.patch<ApiRegistry>(`/quality/registries/${row.id}`, {
          categoryLabel: row.categoryLabel ?? (seed.category || null),
          ownerLabel: row.ownerLabel ?? (seed.owner || null),
        });
        changed = true;
      }
      if (changed) mutated = true;
    }
  }

  if (mutated) rows = await listRegistryRows();
  return rows.map(toSchema);
}

/** Creates or updates a registry and replaces its field list atomically. */
export async function saveRegistrySchema(schema: RegistrySchema): Promise<RegistrySchema> {
  const rows = await listRegistryRows();
  const existing = rows.find((row) => row.legacyId === schema.id) ?? rows.find((row) => row.name === schema.name);

  const saved = existing
    ? await api.patch<ApiRegistry>(`/quality/registries/${existing.id}`, registryPayload(schema))
    : await api.post<ApiRegistry>('/quality/registries', registryPayload(schema));

  const fields = await putFields(saved.id, schema);
  return toSchema({ ...saved, fields });
}

export async function deleteRegistrySchema(schemaId: string): Promise<void> {
  const rows = await listRegistryRows();
  const existing = rows.find((row) => row.legacyId === schemaId);
  if (!existing) return;
  await api.delete(`/quality/registries/${existing.id}`);
  registryIdBySchema.delete(schemaId);
  schemaIdByRegistry.delete(existing.id);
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

/** One point of the dashboard trend: records created in a UTC calendar month. */
export interface QualityTrendPoint {
  /** `YYYY-MM` */
  month: string;
  count: number;
}

export interface QualityTrendQuery {
  months?: number;
  orgEntityId?: string;
  /** `YYYY-MM-DD` from the dashboard filter; omitted means no lower bound. */
  from?: string;
  /** `YYYY-MM-DD` from the dashboard filter; omitted means up to now. */
  to?: string;
}

/**
 * Monthly record counts straight from `quality_records` (scoped, aggregated on
 * the server), so the dashboard chart is not a fixed array and does not depend
 * on how many rows the list endpoint returned. `from`/`to` mirror the
 * dashboard date filters, so the chart narrows with the rest of the cards.
 */
export async function fetchQualityTrend(query: QualityTrendQuery = {}): Promise<QualityTrendPoint[]> {
  const params = new URLSearchParams({ months: String(query.months ?? 6) });
  if (query.orgEntityId) params.set('orgEntityId', query.orgEntityId);
  if (query.from) params.set('from', query.from);
  if (query.to) params.set('to', query.to);
  const response = await api.get<{ items: QualityTrendPoint[] }>(`/quality/records/trend?${params.toString()}`);
  return response.items ?? [];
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
  if (serverRecordIdByUiId.has(record.id)) return record;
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
  serverRecordIdByUiId.set(uiId, created.id);
  return { ...record, id: uiId };
}

export async function updateQualityRecord(record: DynamicRecord): Promise<void> {
  const serverId = serverRecordIdByUiId.get(record.id);
  if (!serverId) throw new Error('هذا السجل غير محفوظ على الخادم بعد، أعد تحميل الشاشة.');
  const orgEntityId = await orgIdForName(record.department);
  if (!orgEntityId) throw new Error(`القسم «${record.department}» غير موجود في الهيكل التنظيمي.`);

  await api.patch<ApiRecord>(`/quality/records/${serverId}`, {
    orgEntityId,
    patientName: record.patientName || null,
    mrn: record.mrn || null,
    gender: record.gender || null,
    age: record.age || null,
    ageUnit: record.ageUnit || null,
    diagnosis: record.diagnosis || null,
    fieldValues: record.data ?? {},
  });
}

export async function deleteQualityRecord(recordId: string): Promise<void> {
  const serverId = serverRecordIdByUiId.get(recordId);
  if (!serverId) throw new Error('هذا السجل غير محفوظ على الخادم بعد، أعد تحميل الشاشة.');
  await api.delete(`/quality/records/${serverId}`);
  serverRecordIdByUiId.delete(recordId);
}

export async function createQualityPlan(plan: ActionPlan): Promise<ActionPlan> {
  if (serverPlanIdByUiId.has(plan.id)) return plan;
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
  serverPlanIdByUiId.set(uiId, created.id);
  return { ...plan, id: uiId };
}

export async function updateQualityPlan(plan: ActionPlan): Promise<void> {
  const serverId = serverPlanIdByUiId.get(plan.id);
  if (!serverId) throw new Error('هذه الخطة غير محفوظة على الخادم بعد، أعد تحميل الشاشة.');
  const orgEntityId = await orgIdForName(plan.department);
  if (!orgEntityId) throw new Error(`القسم «${plan.department}» غير موجود في الهيكل التنظيمي.`);

  const employees = await loadEmployees();
  const assignee = employees.find((employee) => employee.name === plan.assignedTo);
  await api.patch<ApiPlan>(`/quality/plans/${serverId}`, {
    orgEntityId,
    identifiedGap: plan.identifiedGap,
    actionSteps: plan.actionSteps,
    assignedEmployeeId: assignee?.id ?? null,
    dueDate: plan.dueDate,
    status: planStatusTo(plan.status),
  });
}

export async function deleteQualityPlan(planId: string): Promise<void> {
  const serverId = serverPlanIdByUiId.get(planId);
  if (!serverId) throw new Error('هذه الخطة غير محفوظة على الخادم بعد، أعد تحميل الشاشة.');
  await api.delete(`/quality/plans/${serverId}`);
  serverPlanIdByUiId.delete(planId);
}
