/**
 * Phases the task screens understand (todo, in progress, done, delayed,
 * postponed, closed). This is the single list behind `metadata.phase` on
 * `task_status` rows: the seed types its statuses against it,
 * `LookupsService` refuses any other value on write, and
 * `GET /reference/lookups` serves `TASK_STATUS_PHASE_OPTIONS` to the UI, so no
 * screen keeps its own copy of the vocabulary.
 */
export const TASK_STATUS_PHASES = [
  'todo',
  'in_progress',
  'completed',
  'delayed',
  'postponed',
  'closed',
] as const;

export type TaskStatusPhase = (typeof TASK_STATUS_PHASES)[number];

/** `Record<TaskStatusPhase, …>` makes the compiler reject a new phase without a label. */
export const TASK_STATUS_PHASE_LABELS: Record<TaskStatusPhase, string> = {
  todo: 'بانتظار البدء',
  in_progress: 'قيد التنفيذ',
  completed: 'مكتملة',
  delayed: 'متعثرة',
  postponed: 'مؤجلة',
  closed: 'مغلقة نهائياً',
};

export interface TaskStatusPhaseOption {
  value: TaskStatusPhase;
  label: string;
}

/** What pickers render, in canonical order, exactly as the API sends it. */
export const TASK_STATUS_PHASE_OPTIONS: TaskStatusPhaseOption[] = TASK_STATUS_PHASES.map((value) => ({
  value,
  label: TASK_STATUS_PHASE_LABELS[value],
}));

export function isTaskStatusPhase(value: unknown): value is TaskStatusPhase {
  return typeof value === 'string' && (TASK_STATUS_PHASES as readonly string[]).includes(value);
}
