import { useEffect, useState } from 'react';
import { api, Paged } from './client';

/**
 * Read-only reference data from PostgreSQL (org tree and employee list) used by
 * the task forms. Cached per module load: these lists change rarely.
 */

export interface OrgRef {
  id: string;
  name: string;
  parentId?: string | null;
  managerName?: string | null;
}

export interface EmployeeRef {
  id: string;
  name: string;
  department: string;
  jobTitle?: string;
}

let orgCache: OrgRef[] | null = null;
let employeeCache: EmployeeRef[] | null = null;

export async function loadOrgEntities(): Promise<OrgRef[]> {
  if (orgCache) return orgCache;
  const response = await api.get<{ items: any[] }>('/reference/org-entities');
  orgCache = (response.items ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    parentId: item.parentId ?? null,
    managerName: item.managerName ?? null,
  }));
  return orgCache;
}

export async function loadEmployees(): Promise<EmployeeRef[]> {
  if (employeeCache) return employeeCache;
  const response = await api.get<Paged<any>>('/reference/employees');
  employeeCache = (response.items ?? []).map((item) => ({
    id: item.id,
    name: item.fullName,
    department: item.department ?? item.orgEntity?.name ?? '',
    jobTitle: item.jobTitle ?? '',
  }));
  return employeeCache;
}

export function clearReferenceCache(): void {
  orgCache = null;
  employeeCache = null;
}

function useReference<T>(loader: () => Promise<T[]>, initial: T[]) {
  const [data, setData] = useState<T[]>(initial);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    loader()
      .then((items) => {
        if (mounted) setData(items);
      })
      .catch((error) => {
        console.error('reference data failed to load', error);
        if (mounted) setData([]);
      })
      .finally(() => {
        if (mounted) setIsLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return { data, isLoading };
}

export function useOrgEntities() {
  const { data, isLoading } = useReference(loadOrgEntities, [] as OrgRef[]);
  return { departments: data, isLoading };
}

export function useEmployees() {
  const { data, isLoading } = useReference(loadEmployees, [] as EmployeeRef[]);
  return { employees: data, isLoading };
}
