import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Task } from '../types';
import { ApiError, ApiTask, Paged, api } from '../api/client';
import { loadEmployees, loadOrgEntities } from '../api/reference';
import { loadTaskLookupItems, subscribeTaskLookupChanges } from '../api/taskLookups';
import { useAuth } from './AuthContext';

/**
 * Tasks are served by PostgreSQL through the REST API.
 *
 * The rest of the UI was written against a plain `Task[]` and a React
 * `setTasks` setter, so this provider keeps that interface and turns each
 * local change into the matching API mutation, then reloads the server truth.
 *
 * The mapping is deliberately small:
 * - `taskBody` maps one UI task to the API payload;
 * - a patch is just the difference between the body before and after;
 * - children (sub-tasks, comments) are created once, guarded by the ids that
 *   were already sent to the server, and otherwise toggled by their server id.
 */

interface TaskContextType {
  tasks: Task[];
  setTasks: React.Dispatch<React.SetStateAction<Task[]>>;
  isLoading: boolean;
  reloadTasks: () => Promise<void>;
}

const TaskContext = createContext<TaskContextType | undefined>(undefined);

interface Reference {
  statusIdByCode: Map<string, string>;
  typeIdByKey: Map<string, string>;
  orgIdByName: Map<string, string>;
  employeeIdByName: Map<string, string>;
  defaultStatusId: string | null;
}

const emptyReference = (): Reference => ({
  statusIdByCode: new Map(),
  typeIdByKey: new Map(),
  orgIdByName: new Map(),
  employeeIdByName: new Map(),
  defaultStatusId: null,
});

function toDateOnly(value?: string | null): string {
  if (!value) return '';
  return String(value).slice(0, 10);
}

function taskReference(id: string): string {
  return `TSK-${id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

function mapApiTask(row: ApiTask): Task {
  return {
    id: row.id,
    reference: taskReference(row.id),
    title: row.title,
    description: row.description ?? '',
    type: row.taskType?.label ?? '',
    priority: row.priority,
    assignee: row.assignee?.fullName ?? '',
    department: row.orgEntity?.name ?? '',
    dueDate: toDateOnly(row.dueDate),
    startDate: toDateOnly(row.startDate) || undefined,
    actualCompletionDate: toDateOnly(row.actualCompletionDate) || undefined,
    progress: row.progress ?? 0,
    status: row.status?.code ?? 'pending',
    subTasks: (row.subTasks ?? []).map((subTask) => ({
      id: subTask.id,
      title: subTask.title,
      completed: subTask.isCompleted,
    })),
    comments: (row.comments ?? []).map((comment) => ({
      id: comment.id,
      user: comment.author?.fullName ?? 'مستخدم',
      text: comment.body,
      date: toDateOnly(comment.createdAt),
    })),
    // Task history is derived from the immutable server audit log, not stored
    // on the task row; the UI tab stays empty until it reads /audit-logs.
    history: [],
  };
}

function messageFrom(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return 'تعذر حفظ التغيير على الخادم.';
}

/** Fields the API refuses to take as null on an update. */
const REQUIRED_BODY_FIELDS = new Set(['title', 'priority', 'statusId', 'dueDate']);

/** One UI task expressed in API field names. */
function taskBody(task: Task, reference: Reference): Record<string, unknown> {
  return {
    title: task.title,
    description: task.description ?? '',
    priority: task.priority,
    progress: task.progress,
    dueDate: toDateOnly(task.dueDate) || null,
    startDate: toDateOnly(task.startDate) || null,
    actualCompletionDate: toDateOnly(task.actualCompletionDate) || null,
    statusId: reference.statusIdByCode.get(task.status) ?? null,
    taskTypeId: reference.typeIdByKey.get(task.type) ?? null,
    orgEntityId: reference.orgIdByName.get(task.department) ?? null,
    assigneeEmployeeId: reference.employeeIdByName.get(task.assignee) ?? null,
  };
}

function changedFields(before: Record<string, unknown>, after: Record<string, unknown>): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const [field, value] of Object.entries(after)) {
    if (before[field] === value) continue;
    if (value === null && REQUIRED_BODY_FIELDS.has(field)) continue;
    body[field] = value;
  }
  return body;
}

export const TaskProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [tasks, setTasksState] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /** Last server state, used to compute what actually changed. */
  const serverSnapshot = useRef<Task[]>([]);
  const tasksRef = useRef<Task[]>([]);
  const reference = useRef<Reference>(emptyReference());
  const queue = useRef<Promise<void>>(Promise.resolve());
  /** UI ids of tasks created in this session, mapped to their server ids. */
  const taskIds = useRef<Map<string, string>>(new Map());
  /** UI ids of children already sent, so a stale panel cannot duplicate them. */
  const subTaskIds = useRef<Map<string, string>>(new Map());
  const sentComments = useRef<Set<string>>(new Set());

  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  const loadReference = useCallback(async () => {
    const next = emptyReference();
    try {
      // Codes → UUIDs. The screens keep working with codes; only the request
      // body carries server ids.
      const lookups = await loadTaskLookupItems();
      for (const status of lookups.filter((item) => item.domain === 'task_status')) {
        next.statusIdByCode.set(status.code, status.id);
        if (!next.defaultStatusId || status.code === 'pending') next.defaultStatusId = status.id;
      }
      for (const type of lookups.filter((item) => item.domain === 'task_type')) {
        next.typeIdByKey.set(type.label, type.id);
        next.typeIdByKey.set(type.code, type.id);
      }
    } catch (loadError) {
      console.warn('task lookups unavailable', messageFrom(loadError));
    }
    try {
      const orgs = await loadOrgEntities();
      for (const org of orgs) next.orgIdByName.set(org.name, org.id);
    } catch {
      /* org list is optional for mapping */
    }
    try {
      const employees = await loadEmployees();
      for (const employee of employees) next.employeeIdByName.set(employee.name, employee.id);
    } catch {
      /* employee list is optional for mapping */
    }
    reference.current = next;
  }, []);

  // Lookups edited in settings must map to UUIDs without a page reload.
  useEffect(() => {
    if (!isAuthenticated) return;
    return subscribeTaskLookupChanges(() => {
      loadReference();
    });
  }, [isAuthenticated, loadReference]);

  const reloadTasks = useCallback(async () => {
    const response = await api.get<Paged<ApiTask>>('/tasks?pageSize=200&sort=dueDate&order=asc');
    const mapped = (response.items ?? []).map(mapApiTask);
    serverSnapshot.current = mapped;
    tasksRef.current = mapped;
    setTasksState(mapped);
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      if (!isAuthenticated) {
        if (mounted) {
          setTasksState([]);
          serverSnapshot.current = [];
          taskIds.current.clear();
          subTaskIds.current.clear();
          sentComments.current.clear();
          setIsLoading(false);
        }
        return;
      }
      setIsLoading(true);
      await loadReference();
      try {
        await reloadTasks();
      } catch (loadError) {
        if (mounted) setError(messageFrom(loadError));
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [isAuthenticated, loadReference, reloadTasks]);

  const createTask = useCallback(async (task: Task): Promise<string> => {
    const ref = reference.current;
    const body = taskBody(task, ref);
    const statusId = body.statusId ?? ref.defaultStatusId;
    if (statusId) body.statusId = statusId;
    if (!body.dueDate) body.dueDate = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);

    const created = await api.post<ApiTask>('/tasks', body);
    taskIds.current.set(task.id, created.id);
    return created.id;
  }, []);

  const saveTask = useCallback(async (serverId: string, before: Task, after: Task) => {
    const ref = reference.current;
    const body = changedFields(taskBody(before, ref), taskBody(after, ref));
    if (Object.keys(body).length) await api.patch(`/tasks/${serverId}`, body);
  }, []);

  const setSubTaskDone = (serverTaskId: string, serverSubTaskId: string, isCompleted: boolean) =>
    api.patch(`/tasks/${serverTaskId}/subtasks/${serverSubTaskId}`, { isCompleted });

  const syncChildren = useCallback(async (serverId: string, before: Task, after: Task) => {
    const knownSubTasks = new Map((before.subTasks ?? []).map((subTask) => [subTask.id, subTask]));

    for (const subTask of after.subTasks ?? []) {
      const previous = knownSubTasks.get(subTask.id);
      if (previous) {
        if (previous.completed !== subTask.completed) {
          await setSubTaskDone(serverId, subTaskIds.current.get(subTask.id) ?? subTask.id, subTask.completed);
        }
        continue;
      }
      if (subTaskIds.current.has(subTask.id)) continue;
      const created = await api.post<{ id: string }>(`/tasks/${serverId}/subtasks`, { title: subTask.title });
      subTaskIds.current.set(subTask.id, created.id);
      if (subTask.completed) await setSubTaskDone(serverId, created.id, true);
    }

    const knownComments = new Set((before.comments ?? []).map((comment) => comment.id));
    // The panel prepends new comments, so replay them oldest-first.
    for (const comment of [...(after.comments ?? [])].reverse()) {
      const text = comment.text?.trim();
      const attachmentFileIds = comment.attachmentFileIds ?? [];
      if ((!text && attachmentFileIds.length === 0) || knownComments.has(comment.id) || sentComments.current.has(comment.id)) continue;
      await api.post(`/tasks/${serverId}/comments`, { body: text ?? '', attachmentFileIds });
      sentComments.current.add(comment.id);
    }
  }, []);

  const persist = useCallback(
    async (next: Task[]) => {
      const beforeById = new Map(serverSnapshot.current.map((task) => [task.id, task]));

      for (const task of next) {
        const previous = beforeById.get(task.id);
        if (previous) {
          await saveTask(task.id, previous, task);
          await syncChildren(task.id, previous, task);
          continue;
        }
        // Not on the server yet: create it, then send the children it already has.
        const serverId = taskIds.current.get(task.id) ?? (await createTask(task));
        await syncChildren(serverId, { ...task, subTasks: [], comments: [] }, task);
      }

      await reloadTasks();
    },
    [createTask, reloadTasks, saveTask, syncChildren],
  );

  const setTasks: React.Dispatch<React.SetStateAction<Task[]>> = useCallback(
    (updater) => {
      const next = typeof updater === 'function' ? (updater as (previous: Task[]) => Task[])(tasksRef.current) : updater;
      tasksRef.current = next;
      setTasksState(next);

      queue.current = queue.current
        .then(() => persist(next))
        .catch((persistError) => {
          console.error('task persistence failed', persistError);
          setError(messageFrom(persistError));
          // Fall back to the last server truth so the screen never lies.
          void reloadTasks().catch(() => undefined);
        });
    },
    [persist, reloadTasks],
  );

  return (
    <TaskContext.Provider value={{ tasks, setTasks, isLoading, reloadTasks }}>
      {isLoading && isAuthenticated ? (
        <div className="flex items-center justify-center h-screen text-slate-500 text-sm">
          جاري تحميل المهام من الخادم...
        </div>
      ) : (
        children
      )}
      {error && (
        <div className="fixed bottom-4 start-4 z-[200] max-w-sm bg-rose-600 text-white text-xs font-bold px-4 py-3 rounded-xl shadow-lg flex items-start gap-3">
          <span className="flex-1 leading-relaxed">{error}</span>
          <button type="button" onClick={() => setError(null)} className="opacity-80 hover:opacity-100">
            إغلاق
          </button>
        </div>
      )}
    </TaskContext.Provider>
  );
};

export const useTasks = () => {
  const context = useContext(TaskContext);
  if (!context) {
    throw new Error('useTasks must be used within a TaskProvider');
  }
  return context;
};
