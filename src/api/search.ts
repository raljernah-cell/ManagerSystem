/**
 * Rows behind the header's global search.
 *
 * Loaded lazily on the first keystroke, then cached for the session. Every
 * module is fetched on its own, so a module the user cannot read (403) or one
 * that fails contributes no rows instead of breaking the whole dropdown.
 */
import { api, Paged } from './client';

export interface SearchEmployee {
  id: string;
  name: string;
  jobTitle: string;
  department: string;
  email: string;
  phone: string;
}

export interface SearchRisk {
  id: string;
  title: string;
  description: string;
  level: string;
}

export interface SearchMeeting {
  id: string;
  title: string;
  date: string;
  organizer: string;
}

export interface SearchCorrespondence {
  id: string;
  title: string;
  serialNumber: string;
  type: string;
  status: string;
}

export interface SearchDepartment {
  id: string;
  name: string;
  manager: string;
}

export interface SearchIndex {
  employees: SearchEmployee[];
  risks: SearchRisk[];
  meetings: SearchMeeting[];
  correspondence: SearchCorrespondence[];
  departments: SearchDepartment[];
}

export const EMPTY_SEARCH_INDEX: SearchIndex = {
  employees: [],
  risks: [],
  meetings: [],
  correspondence: [],
  departments: [],
};

const PAGE_SIZE = 200;

function text(value: unknown): string {
  return value === null || value === undefined ? '' : String(value);
}

async function rows<T>(path: string): Promise<T[]> {
  try {
    const response = await api.get<Paged<T>>(path);
    return response.items ?? [];
  } catch {
    return [];
  }
}

async function fetchIndex(): Promise<SearchIndex> {
  const [employees, risks, meetings, correspondence, tree] = await Promise.all([
    rows<any>(`/employees?pageSize=${PAGE_SIZE}&sort=fullName&order=asc`),
    rows<any>(`/risks?pageSize=${PAGE_SIZE}`),
    rows<any>(`/meetings?pageSize=${PAGE_SIZE}`),
    rows<any>(`/correspondence?pageSize=${PAGE_SIZE}`),
    api
      .get<{ items: any[] }>('/org-entities/tree')
      .catch(() => ({ items: [] as any[] })),
  ]);

  return {
    employees: employees.map((row) => ({
      id: row.id,
      name: text(row.fullName),
      jobTitle: text(row.jobTitle),
      department: text(row.orgEntity?.name),
      email: text(row.email),
      phone: text(row.phone),
    })),
    risks: risks.map((row) => ({
      id: row.id,
      title: text(row.title),
      description: text(row.description),
      level: text(row.inherentLevel),
    })),
    meetings: meetings.map((row) => ({
      id: row.id,
      title: text(row.title),
      date: text(row.meetingDate).slice(0, 10),
      organizer: text(row.organizer?.fullName),
    })),
    correspondence: correspondence.map((row) => ({
      id: row.id,
      title: text(row.title),
      serialNumber: text(row.serialNumber),
      type: text(row.type?.label),
      status: text(row.status?.label),
    })),
    departments: (tree.items ?? []).map((row) => ({
      id: row.id,
      name: text(row.name),
      manager: text(row.manager?.fullName),
    })),
  };
}

let cache: SearchIndex | null = null;
let inflight: Promise<SearchIndex> | null = null;

/** Never rejects: a failed load yields an empty index and is retried later. */
export function loadSearchIndex(): Promise<SearchIndex> {
  if (cache) return Promise.resolve(cache);
  if (!inflight) {
    inflight = fetchIndex()
      .then((index) => {
        cache = index;
        return index;
      })
      .catch(() => EMPTY_SEARCH_INDEX)
      .finally(() => {
        inflight = null;
      });
  }
  return inflight;
}
