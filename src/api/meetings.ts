/**
 * Meetings against `/meetings` (PostgreSQL).
 *
 * The list response carries the room, type, organizer and the attendee/agenda/
 * action-item rows, so the existing screens keep receiving full `Meeting`
 * objects. Status is stored on the row as a lookup `code` (`scheduled`…), not
 * as a foreign key, so `statusId` is that code.
 */
import { useEffect, useState } from 'react';
import { api, Paged } from './client';
import {
  Meeting,
  MeetingActionItem,
  MeetingAgendaItem,
  MeetingAttendee,
  MeetingRoom,
  MeetingStatus,
  MeetingType,
} from '../types';

const PAGE_SIZE = 200;

export interface ApiMeetingRow {
  id: string;
  title: string;
  typeId: string;
  type?: { id: string; code: string; label: string; color?: string | null } | null;
  status: string;
  roomId: string;
  room?: { id: string; name: string; location?: string | null; capacity?: number | null } | null;
  meetingDate?: string | null;
  startTime: string;
  endTime: string;
  organizer?: { id: string; fullName: string } | null;
  minutes?: string | null;
  attendees?: {
    id: string;
    attendeeName: string;
    roleLabel?: string | null;
    orgEntityId?: string | null;
    orgEntity?: { name: string } | null;
    isPresent: boolean;
    isRequired: boolean;
  }[];
  agendaItems?: {
    id: string;
    title: string;
    durationMinutes?: number | null;
    presenterName?: string | null;
  }[];
  actionItems?: {
    id: string;
    taskTitle: string;
    assigneeEmployeeId?: string | null;
    assignee?: { fullName: string } | null;
    executingOrgEntityId?: string | null;
    executingOrg?: { name: string } | null;
    followUpEmployeeId?: string | null;
    followUp?: { fullName: string } | null;
    dueDate?: string | null;
    actualCompletionDate?: string | null;
    status: string;
    priority?: string | null;
    progress: number;
    createdAt?: string | null;
  }[];
}

function dateOnly(value?: string | null): string {
  return value ? String(value).slice(0, 10) : '';
}

type ApiAttendeeRow = NonNullable<ApiMeetingRow['attendees']>[number];
type ApiAgendaRow = NonNullable<ApiMeetingRow['agendaItems']>[number];
type ApiActionRow = NonNullable<ApiMeetingRow['actionItems']>[number];

function toAttendee(row: ApiAttendeeRow): MeetingAttendee {
  return {
    id: row.id,
    name: row.attendeeName,
    role: row.roleLabel ?? '',
    department: row.orgEntity?.name ?? '',
    departmentId: row.orgEntityId ?? undefined,
    isPresent: row.isPresent,
    isRequired: row.isRequired,
  };
}

function toAttendees(rows: ApiMeetingRow['attendees']): MeetingAttendee[] {
  return (rows ?? []).map(toAttendee);
}

function toAgendaItem(row: ApiAgendaRow): MeetingAgendaItem {
  return {
    id: row.id,
    title: row.title,
    duration: row.durationMinutes ?? 0,
    presenter: row.presenterName ?? '',
  };
}

function toActionItem(row: ApiActionRow): MeetingActionItem {
  return {
    id: row.id,
    task: row.taskTitle,
    assignee: row.assignee?.fullName ?? '',
    assigneeId: row.assigneeEmployeeId ?? undefined,
    executingEntity: row.executingOrg?.name ?? '',
    executingEntityId: row.executingOrgEntityId ?? undefined,
    followUpPerson: row.followUp?.fullName ?? '',
    followUpId: row.followUpEmployeeId ?? undefined,
    dueDate: dateOnly(row.dueDate),
    actualCompletionDate: dateOnly(row.actualCompletionDate) || undefined,
    status: row.status,
    priority: row.priority ?? undefined,
    progress: row.progress,
    createdAt: dateOnly(row.createdAt) || undefined,
  };
}

function toActionItems(rows: ApiMeetingRow['actionItems']): MeetingActionItem[] {
  return (rows ?? []).map(toActionItem);
}

export function toMeeting(row: ApiMeetingRow): Meeting {
  return {
    id: row.id,
    title: row.title,
    typeId: row.typeId,
    statusId: row.status,
    roomId: row.roomId,
    date: dateOnly(row.meetingDate),
    startTime: row.startTime,
    endTime: row.endTime,
    organizer: row.organizer?.fullName ?? '',
    location: row.room ? [row.room.name, row.room.location].filter(Boolean).join(' - ') : undefined,
    minutes: row.minutes ?? undefined,
    attendees: toAttendees(row.attendees),
    agenda: (row.agendaItems ?? []).map((item) => ({
      id: item.id,
      title: item.title,
      duration: item.durationMinutes ?? 0,
      presenter: item.presenterName ?? '',
    })),
    actionItems: toActionItems(row.actionItems),
    approvals: {},
  };
}

export async function loadMeetings(): Promise<Meeting[]> {
  const response = await api.get<Paged<ApiMeetingRow>>(
    `/meetings?pageSize=${PAGE_SIZE}&sort=meetingDate&order=desc`,
  );
  return (response.items ?? []).map(toMeeting);
}

export interface NewMeeting {
  title: string;
  typeId: string;
  status: string;
  roomId: string;
  meetingDate: string;
  startTime: string;
  endTime: string;
  organizerEmployeeId?: string | null;
  orgEntityId?: string | null;
  minutes?: string | null;
}

export async function createMeeting(payload: NewMeeting): Promise<Meeting> {
  const row = await api.post<ApiMeetingRow>('/meetings', payload);
  return toMeeting(row);
}

export async function updateMeeting(
  id: string,
  payload: { minutes?: string; status?: string },
): Promise<void> {
  await api.patch(`/meetings/${id}`, payload);
}

export async function deleteMeeting(id: string): Promise<void> {
  await api.delete(`/meetings/${id}`);
}

export interface NewMeetingAttendee {
  name: string;
  role?: string;
  /** Org entity uuid; blank stays unlinked. */
  departmentId?: string;
  isRequired?: boolean;
}

export async function addMeetingAttendee(
  meetingId: string,
  payload: NewMeetingAttendee,
): Promise<MeetingAttendee> {
  const row = await api.post<ApiAttendeeRow>(`/meetings/${meetingId}/attendees`, {
    attendeeName: payload.name,
    roleLabel: payload.role ?? null,
    orgEntityId: payload.departmentId || null,
    isRequired: payload.isRequired ?? true,
  });
  return toAttendee(row);
}

export async function setMeetingAttendeePresence(
  meetingId: string,
  attendeeId: string,
  isPresent: boolean,
): Promise<MeetingAttendee> {
  const row = await api.patch<ApiAttendeeRow>(`/meetings/${meetingId}/attendees/${attendeeId}`, { isPresent });
  return toAttendee(row);
}

export async function removeMeetingAttendee(meetingId: string, attendeeId: string): Promise<void> {
  await api.delete(`/meetings/${meetingId}/attendees/${attendeeId}`);
}

export interface NewMeetingAgendaItem {
  title: string;
  duration: number;
  presenter: string;
}

export async function addMeetingAgendaItem(
  meetingId: string,
  payload: NewMeetingAgendaItem,
): Promise<MeetingAgendaItem> {
  const row = await api.post<ApiAgendaRow>(`/meetings/${meetingId}/agenda`, {
    title: payload.title,
    durationMinutes: payload.duration,
    presenterName: payload.presenter || null,
  });
  return toAgendaItem(row);
}

export async function removeMeetingAgendaItem(meetingId: string, itemId: string): Promise<void> {
  await api.delete(`/meetings/${meetingId}/agenda/${itemId}`);
}

export interface MeetingActionPayload {
  taskTitle: string;
  assigneeEmployeeId?: string | null;
  executingOrgEntityId?: string | null;
  followUpEmployeeId?: string | null;
  dueDate: string;
  actualCompletionDate?: string | null;
  status?: string;
  priority?: string | null;
  progress?: number;
}

export async function addMeetingActionItem(
  meetingId: string,
  payload: MeetingActionPayload,
): Promise<MeetingActionItem> {
  const row = await api.post<ApiActionRow>(`/meetings/${meetingId}/actions`, payload);
  return toActionItem(row);
}

export async function updateMeetingActionItem(
  meetingId: string,
  actionId: string,
  payload: Partial<MeetingActionPayload>,
): Promise<MeetingActionItem> {
  const row = await api.patch<ApiActionRow>(`/meetings/${meetingId}/actions/${actionId}`, payload);
  return toActionItem(row);
}

export async function removeMeetingActionItem(meetingId: string, actionId: string): Promise<void> {
  await api.delete(`/meetings/${meetingId}/actions/${actionId}`);
}

export interface MeetingLookups {
  types: MeetingType[];
  statuses: MeetingStatus[];
  rooms: MeetingRoom[];
}

const EMPTY: MeetingLookups = { types: [], statuses: [], rooms: [] };

let cache: MeetingLookups | null = null;
let request: Promise<MeetingLookups> | null = null;

async function fetchLookups(): Promise<MeetingLookups> {
  const [lookups, rooms] = await Promise.all([
    api.get<{ items: { id: string; domain: string; code: string; label: string; color?: string | null }[] }>(
      '/reference/lookups?domain=meeting_type,meeting_status',
    ),
    api.get<Paged<{ id: string; name: string; capacity?: number | null; location?: string | null }>>(
      '/meeting-rooms?pageSize=100',
    ),
  ]);
  const rows = lookups.items ?? [];
  return {
    types: rows
      .filter((row) => row.domain === 'meeting_type')
      .map((row) => ({ id: row.id, code: row.code, label: row.label, color: row.color || '#3b82f6' })),
    statuses: rows
      .filter((row) => row.domain === 'meeting_status')
      .map((row) => ({ id: row.code, code: row.code, label: row.label, color: row.color || '#64748b' })),
    rooms: (rooms.items ?? []).map((room) => ({
      id: room.id,
      name: room.name,
      capacity: room.capacity ?? 0,
      location: room.location ?? undefined,
    })),
  };
}

export function useMeetingLookups(): MeetingLookups {
  const [lookups, setLookups] = useState<MeetingLookups>(cache ?? EMPTY);

  useEffect(() => {
    if (cache) return;
    let mounted = true;
    if (!request) {
      request = fetchLookups()
        .then((rows) => {
          cache = rows;
          return rows;
        })
        .catch((error) => {
          console.error('meeting lookups failed to load', error);
          return EMPTY;
        })
        .finally(() => {
          request = null;
        });
    }
    request.then((rows) => {
      if (mounted) setLookups(rows);
    });
    return () => {
      mounted = false;
    };
  }, []);

  return lookups;
}
