import { useEffect, useState } from 'react';
import { api } from './client';
import { TaskPriority, TaskStatus, TaskType } from '../types';

/** One row of `lookup_items` as returned by `GET /reference/lookups`. */
export interface TaskLookupItem {
  id: string;
  domain: string;
  code: string;
  label: string;
  color: string | null;
  sortOrder: number;
  /** Free-form row data; task statuses carry `phase` (todo/completed/closed…). */
  metadata: Record<string, unknown> | null;
}

export interface TaskLookups {
  taskStatuses: TaskStatus[];
  taskTypes: TaskType[];
  taskPriorities: TaskPriority[];
}

export const TASK_DOMAINS = {
  status: 'task_status',
  type: 'task_type',
  priority: 'task_priority',
} as const;

/**
 * Shown until the API answers, and kept when it fails, so pickers never end up
 * empty. The `id` is the lookup `code`, which is what `Task.status`,
 * `Task.priority` and `Task.type` hold; the UUID never reaches these screens.
 */
const FALLBACK: TaskLookups = {
  taskStatuses: [
    { id: 'pending', label: 'بانتظار البدء', color: '#64748b', phase: 'todo' },
    { id: 'in_progress', label: 'قيد التنفيذ', color: '#3b82f6', phase: 'in_progress' },
    { id: 'completed', label: 'مكتملة', color: '#10b981', phase: 'completed' },
    { id: 'delayed', label: 'متعثرة', color: '#ef4444', phase: 'delayed' },
    { id: 'postponed', label: 'مؤجلة', color: '#f59e0b', phase: 'postponed' },
    { id: 'closed_non_final', label: 'مغلق غير نهائي', color: '#64748b', phase: 'closed' },
  ],
  taskTypes: [
    { id: 'project', label: 'مشروع' },
    { id: 'committee', label: 'لجنة' },
    { id: 'administrative', label: 'قرار إداري' },
    { id: 'periodic', label: 'مهمة دورية' },
    { id: 'meeting', label: 'اجتماع' },
  ],
  taskPriorities: [
    { id: 'low', label: 'منخفضة', color: '#94a3b8' },
    { id: 'medium', label: 'متوسطة', color: '#3b82f6' },
    { id: 'high', label: 'عالية', color: '#f59e0b' },
    { id: 'critical', label: 'عاجلة جداً', color: '#ef4444' },
  ],
};

export interface TaskStatusPhaseOption {
  value: string;
  label: string;
}

/**
 * Only shown until `GET /reference/lookups` answers, and kept if it fails:
 * the server's `phases` list is the vocabulary, so adding a phase there needs
 * no frontend change.
 */
const FALLBACK_STATUS_PHASES: TaskStatusPhaseOption[] = [
  { value: 'todo', label: 'بانتظار البدء' },
  { value: 'in_progress', label: 'قيد التنفيذ' },
  { value: 'completed', label: 'مكتملة' },
  { value: 'delayed', label: 'متعثرة' },
  { value: 'postponed', label: 'مؤجلة' },
  { value: 'closed', label: 'مغلقة نهائياً' },
];

let statusPhases: TaskStatusPhaseOption[] = FALLBACK_STATUS_PHASES;

/**
 * What a status means to the screens, as the API serves it. A status without a
 * phase is still selectable but never lands in a KPI bucket, so the settings
 * tab makes the choice explicit instead of guessing.
 */
export function statusPhaseOptions(): TaskStatusPhaseOption[] {
  return statusPhases;
}

export function phaseLabel(phase: string | undefined): string | null {
  return statusPhaseOptions().find((entry) => entry.value === phase)?.label ?? null;
}

/** A status without a phase is shown as such; nothing is guessed from its code. */
export function phaseOf(item: TaskLookupItem): string | undefined {
  const phase = item.metadata?.phase;
  return typeof phase === 'string' && phase ? phase : undefined;
}

let cache: TaskLookupItem[] | null = null;
let pending: Promise<TaskLookupItem[]> | null = null;
const listeners = new Set<() => void>();

/** Lookup rows (UUID `id` + `code`) shared by every screen this session. */
export async function loadTaskLookupItems(force = false): Promise<TaskLookupItem[]> {
  if (cache && !force) return cache;
  if (pending) return pending;

  pending = api
    .get<{ items: TaskLookupItem[]; phases?: TaskStatusPhaseOption[] }>('/reference/lookups')
    .then((response) => {
      if (response.phases?.length) statusPhases = response.phases;
      cache = (response.items ?? []).map((item) => ({
        id: item.id,
        domain: item.domain,
        code: item.code,
        label: item.label,
        color: item.color ?? null,
        sortOrder: item.sortOrder ?? 0,
        metadata: item.metadata ?? null,
      }));
      return cache;
    })
    .finally(() => {
      pending = null;
    });

  return pending;
}

/**
 * Reloads the lists after they were edited and tells every screen to refresh,
 * so task panels and the settings tabs never show different values.
 *
 * Listeners are notified only after the fresh read lands: a request that was
 * already in flight when the edit was saved could otherwise replay the old
 * rows into every screen.
 */
export function refreshTaskLookups(): Promise<TaskLookupItem[]> {
  cache = null;
  const next = (pending ?? Promise.resolve()).then(() => loadTaskLookupItems(true));
  return next.then((items) => {
    for (const listener of listeners) listener();
    return items;
  });
}

export function subscribeTaskLookupChanges(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Codes are internal identifiers; the label is what people read. */
function newLookupCode(): string {
  const suffix = Math.random().toString(36).slice(2, 8);
  return `custom_${Date.now().toString(36)}${suffix}`.slice(0, 64);
}

export async function createTaskLookup(input: {
  domain: string;
  label: string;
  color?: string;
  sortOrder?: number;
  phase?: string;
}): Promise<TaskLookupItem> {
  return api.post<TaskLookupItem>('/lookups', {
    domain: input.domain,
    code: newLookupCode(),
    label: input.label,
    color: input.color ?? null,
    sortOrder: input.sortOrder ?? 0,
    isActive: true,
    ...(input.phase ? { metadata: { phase: input.phase } } : {}),
  });
}

/**
 * `metadata` is replaced whole by `PATCH /lookups/:id`, so the phase is merged
 * into the row's current metadata rather than sent on its own.
 */
export async function updateTaskLookup(
  id: string,
  changes: { label?: string; color?: string | null; sortOrder?: number; phase?: string | null },
): Promise<TaskLookupItem> {
  const { phase, ...rest } = changes;
  if (phase === undefined) return api.patch<TaskLookupItem>(`/lookups/${id}`, rest);

  const metadata = { ...(cache?.find((item) => item.id === id)?.metadata ?? {}) };
  if (phase) metadata.phase = phase;
  else delete metadata.phase;
  return api.patch<TaskLookupItem>(`/lookups/${id}`, { ...rest, metadata });
}

export async function deleteTaskLookup(id: string): Promise<void> {
  await api.delete(`/lookups/${id}`);
}

/** One domain's rows in display order; shared by pickers and settings. */
export function lookupRows(items: TaskLookupItem[], domain: string): TaskLookupItem[] {
  return items
    .filter((item) => item.domain === domain)
    .sort((first, second) => first.sortOrder - second.sortOrder);
}

export function taskLookupsFrom(items: TaskLookupItem[]): TaskLookups {
  const statuses = lookupRows(items, TASK_DOMAINS.status);
  const types = lookupRows(items, TASK_DOMAINS.type);
  const priorities = lookupRows(items, TASK_DOMAINS.priority);
  return {
    taskStatuses: statuses.length
      ? statuses.map((status) => ({
          id: status.code,
          label: status.label,
          color: status.color ?? '#64748b',
          phase: phaseOf(status),
        }))
      : FALLBACK.taskStatuses,
    taskTypes: types.length
      ? types.map((type) => ({ id: type.code, label: type.label }))
      : FALLBACK.taskTypes,
    taskPriorities: priorities.length
      ? priorities.map((priority) => ({ id: priority.code, label: priority.label, color: priority.color ?? '#64748b' }))
      : FALLBACK.taskPriorities,
  };
}

export function useTaskLookups(): TaskLookups {
  const [lookups, setLookups] = useState<TaskLookups>(() =>
    cache ? taskLookupsFrom(cache) : FALLBACK,
  );

  useEffect(() => {
    let active = true;
    const apply = () => {
      loadTaskLookupItems()
        .then((items) => {
          if (active) setLookups(taskLookupsFrom(items));
        })
        .catch((error) => {
          console.warn('task lookups unavailable', error);
        });
    };
    apply();
    const unsubscribe = subscribeTaskLookupChanges(apply);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return lookups;
}
