/**
 * Reference option lists: the vocabulary behind correspondence, meetings,
 * risks and employees. It lives in `lookup_items` (rows keyed by `domain`), so
 * the settings screens read it from `GET /reference/lookups` and write through
 * `POST/PATCH/DELETE /lookups` instead of storing another copy in `preferences`.
 *
 * `id` is the lookup `code`: that is what records and screens compare against
 * (employee status, risk category, …), while the uuid identifies the row for
 * writes.
 */
import { api, Paged } from './client';

export interface LookupRow {
  id: string;
  domain: string;
  code: string;
  label: string;
  description?: string | null;
  color?: string | null;
  icon?: string | null;
  level?: number | null;
  sortOrder?: number;
  isActive?: boolean;
}

export interface LookupOption {
  id: string;
  label: string;
  color?: string | null;
  icon?: string | null;
  description?: string | null;
  level?: number | null;
  sortOrder?: number;
}

export interface RoomOption {
  id: string;
  name: string;
  capacity?: number;
  location?: string;
  facilities?: string[];
}

export async function fetchLookupRows(domains: string[]): Promise<LookupRow[]> {
  const response = await api.get<{ items: LookupRow[] }>(
    `/reference/lookups?domain=${encodeURIComponent(domains.join(','))}`,
  );
  return response.items ?? [];
}

export function optionsOf(rows: LookupRow[], domain: string): LookupOption[] {
  return rows
    .filter((row) => row.domain === domain)
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((row) => ({
      id: row.code,
      label: row.label,
      color: row.color ?? null,
      icon: row.icon ?? null,
      description: row.description ?? null,
      level: row.level ?? null,
      sortOrder: row.sortOrder ?? 0,
    }));
}

/** A code is only an identity here; keep it readable and inside the column. */
function safeCode(value: string, fallback: string): string {
  const cleaned = value.trim().replace(/\s+/g, '_').slice(0, 60);
  return cleaned || fallback;
}

/**
 * Makes one domain match `options`: rows are matched by code first, then by
 * label, so a renamed option updates the existing row instead of duplicating it.
 * A list that disappeared is disabled rather than deleted when it is referenced.
 */
export async function syncLookupDomain(domain: string, options: LookupOption[]): Promise<void> {
  const rows = (await fetchLookupRows([domain])).filter((row) => row.domain === domain);
  if (options.length === 0 && rows.length > 0) {
    // An empty list is almost always an unfinished load, not a request to wipe
    // a vocabulary that records may reference.
    console.warn(`syncLookupDomain(${domain}): skipped because the new list is empty`);
    return;
  }

  const byCode = new Map(rows.map((row) => [row.code, row]));
  const byLabel = new Map(rows.map((row) => [row.label.trim(), row]));
  const kept = new Set<string>();

  for (const [index, option] of options.entries()) {
    const label = option.label.trim();
    if (!label) continue;
    const existing = byCode.get(option.id) ?? byLabel.get(label);
    const payload = {
      domain,
      code: existing?.code ?? safeCode(option.id, `option-${index + 1}`),
      label,
      color: option.color ?? null,
      icon: option.icon ?? null,
      description: option.description ?? null,
      level: option.level ?? null,
      sortOrder: index,
      isActive: true,
    };

    if (!existing) {
      await api.post('/lookups', payload);
      continue;
    }

    kept.add(existing.id);
    const changed =
      existing.label !== payload.label ||
      (existing.color ?? null) !== payload.color ||
      (existing.icon ?? null) !== payload.icon ||
      (existing.description ?? null) !== payload.description ||
      (existing.level ?? null) !== payload.level ||
      (existing.sortOrder ?? 0) !== payload.sortOrder ||
      existing.isActive === false;
    if (changed) await api.patch(`/lookups/${existing.id}`, payload);
  }

  for (const row of rows) {
    if (kept.has(row.id)) continue;
    try {
      await api.delete(`/lookups/${row.id}`);
    } catch {
      // Referenced by records: keep the row but take it out of every picker.
      await api.patch(`/lookups/${row.id}`, { isActive: false }).catch(() => undefined);
    }
  }
}

/** Domains the settings screens own and the app screens read. */
export const LIST_DOMAINS = [
  'corr_type',
  'corr_priority',
  'corr_status',
  'corr_confidentiality',
  'meeting_type',
  'meeting_status',
  'meeting_action_status',
  'meeting_priority',
  'risk_category',
  'risk_status',
  'risk_strategy',
  'employee_status',
  'employee_role',
  'entity_type',
  'kpi_category',
] as const;

const DEFAULT_COLOR = '#64748b';

/** App shapes built straight from the rows, keyed by their lookup code. */
export interface ReferenceLists {
  employeeStatuses: { id: string; label: string; color: string }[];
  employeeRoles: string[];
  entityTypes: { id: string; name: string; level: number }[];
  kpiCategories: string[];
  correspondenceTypes: { id: string; label: string; color: string; icon?: string }[];
  correspondencePriorities: { id: string; label: string; color: string }[];
  correspondenceStatuses: { id: string; label: string; color: string }[];
  correspondenceConfidentialities: { id: string; label: string; color: string }[];
  meetingRooms: RoomOption[];
  meetingTypes: { id: string; label: string; color: string }[];
  meetingStatuses: { id: string; label: string; color: string }[];
  meetingActionStatuses: { id: string; label: string; color: string }[];
  meetingPriorityStatuses: { id: string; label: string; color: string }[];
  riskCategories: { id: string; label: string; color: string }[];
  riskStatuses: { id: string; label: string; color: string }[];
  riskTreatmentStrategies: { id: string; label: string; description?: string }[];
}

export async function loadReferenceLists(): Promise<ReferenceLists> {
  const [rows, rooms] = await Promise.all([fetchLookupRows([...LIST_DOMAINS]), fetchRooms()]);
  const options = (domain: string) => optionsOf(rows, domain);
  const colored = (domain: string) =>
    options(domain).map((option) => ({ id: option.id, label: option.label, color: option.color || DEFAULT_COLOR }));

  return {
    employeeStatuses: colored('employee_status'),
    employeeRoles: options('employee_role').map((option) => option.label),
    entityTypes: options('entity_type').map((option) => ({
      id: option.id,
      name: option.label,
      level: option.level ?? 0,
    })),
    kpiCategories: options('kpi_category').map((option) => option.label),
    correspondenceTypes: options('corr_type').map((option) => ({
      id: option.id,
      label: option.label,
      color: option.color || DEFAULT_COLOR,
      icon: option.icon ?? undefined,
    })),
    correspondencePriorities: colored('corr_priority'),
    correspondenceStatuses: colored('corr_status'),
    correspondenceConfidentialities: colored('corr_confidentiality'),
    meetingRooms: rooms,
    meetingTypes: colored('meeting_type'),
    meetingStatuses: colored('meeting_status'),
    meetingActionStatuses: colored('meeting_action_status'),
    meetingPriorityStatuses: colored('meeting_priority'),
    riskCategories: colored('risk_category'),
    riskStatuses: colored('risk_status'),
    riskTreatmentStrategies: options('risk_strategy').map((option) => ({
      id: option.id,
      label: option.label,
      description: option.description ?? undefined,
    })),
  };
}

/** Options edited in the app keep their code as `id`, so it doubles as code. */
export function toOptions(
  list: { id: string; label: string; color?: string | null; icon?: string | null; description?: string | null; level?: number | null }[],
): LookupOption[] {
  return list.map((item) => ({
    id: item.id,
    label: item.label,
    color: item.color ?? null,
    icon: item.icon ?? null,
    description: item.description ?? null,
    level: item.level ?? null,
  }));
}

/** Lists the screens hold as plain labels (roles, KPI categories). */
export function syncLookupLabels(domain: string, labels: string[]): Promise<void> {
  return syncLookupDomain(
    domain,
    labels.map((label) => ({ id: label, label })),
  );
}

export async function fetchRooms(): Promise<RoomOption[]> {
  const response = await api.get<Paged<{ id: string; name: string; capacity?: number | null; location?: string | null; facilities?: unknown }>>(
    '/meeting-rooms?pageSize=200',
  );
  return (response.items ?? []).map((room) => ({
    id: room.id,
    name: room.name,
    capacity: room.capacity ?? 0,
    location: room.location ?? undefined,
    facilities: Array.isArray(room.facilities) ? room.facilities.map(String) : [],
  }));
}

/** Rooms belong to `meeting_rooms`; the settings screen keeps its list editing. */
export async function syncMeetingRooms(rooms: RoomOption[]): Promise<void> {
  const current = await fetchRooms();
  if (rooms.length === 0 && current.length > 0) {
    console.warn('syncMeetingRooms: skipped because the new list is empty');
    return;
  }

  const byId = new Map(current.map((room) => [room.id, room]));
  const byName = new Map(current.map((room) => [room.name.trim(), room]));
  const kept = new Set<string>();

  for (const room of rooms) {
    const name = room.name.trim();
    if (!name) continue;
    const existing = byId.get(room.id) ?? byName.get(name);
    const payload = {
      name,
      capacity: room.capacity ?? null,
      location: room.location ?? null,
      facilities: room.facilities ?? [],
      isActive: true,
    };

    if (!existing) {
      await api.post('/meeting-rooms', payload);
      continue;
    }
    kept.add(existing.id);
    const changed =
      existing.name !== name ||
      (existing.capacity ?? 0) !== (room.capacity ?? 0) ||
      (existing.location ?? '') !== (room.location ?? '') ||
      JSON.stringify(existing.facilities ?? []) !== JSON.stringify(room.facilities ?? []);
    if (changed) await api.patch(`/meeting-rooms/${existing.id}`, payload);
  }

  for (const room of current) {
    if (kept.has(room.id)) continue;
    try {
      await api.delete(`/meeting-rooms/${room.id}`);
    } catch {
      await api.patch(`/meeting-rooms/${room.id}`, { isActive: false }).catch(() => undefined);
    }
  }
}
