/**
 * Correspondence against `/correspondence` (PostgreSQL).
 *
 * Reads map the joined row (status/type/priority plus sender and receiver
 * names) into the `Correspondence` the screens already render. The signature
 * file, the official distribution list and the directives are stored on the
 * record and read back with it.
 */
import { useEffect, useState } from 'react';
import { api, Paged } from './client';
import {
  Correspondence,
  CorrespondenceConfidentiality,
  CorrespondencePriority,
  CorrespondenceStatus,
  CorrespondenceType,
} from '../types';

const PAGE_SIZE = 200;
const DOMAINS = 'corr_type,corr_priority,corr_status,corr_confidentiality';

export interface ApiLookupRef {
  id: string;
  code: string;
  label: string;
  color?: string | null;
}

export interface ApiCorrespondenceRow {
  id: string;
  serialNumber: string;
  title: string;
  content: string;
  typeId: string;
  type?: ApiLookupRef | null;
  priorityId: string;
  priority?: ApiLookupRef | null;
  statusId: string;
  status?: ApiLookupRef | null;
  confidentialityId?: string | null;
  sender?: { id: string; fullName: string } | null;
  senderOrg?: { id: string; name: string } | null;
  receiver?: { id: string; fullName: string } | null;
  receiverOrg?: { id: string; name: string } | null;
  templateId?: string | null;
  correspondenceDate?: string | null;
  dueDate?: string | null;
  referenceNumber?: string | null;
  tags?: string[] | null;
  isStarred?: boolean | null;
  signatureFileId?: string | null;
  signatureFile?: { id: string; mimeType?: string } | null;
  distributions?: { orgEntity?: { id: string; name: string } | null }[] | null;
  directives?: {
    id: string;
    directiveText: string;
    createdAt: string;
    author?: { fullName: string } | null;
  }[] | null;
}

function dateOnly(value?: string | null): string {
  return value ? String(value).slice(0, 10) : '';
}

export function toCorrespondence(row: ApiCorrespondenceRow): Correspondence {
  return {
    id: row.id,
    serialNumber: row.serialNumber,
    title: row.title,
    content: row.content,
    sender: row.sender?.fullName ?? '',
    senderDepartment: row.senderOrg?.name ?? '',
    receiver: row.receiver?.fullName ?? '',
    receiverDepartment: row.receiverOrg?.name ?? '',
    date: dateOnly(row.correspondenceDate),
    typeId: row.typeId,
    typeCode: row.type?.code ?? '',
    priorityId: row.priorityId,
    priorityCode: row.priority?.code ?? '',
    statusId: row.statusId,
    statusCode: row.status?.code ?? '',
    confidentialityId: row.confidentialityId ?? undefined,
    templateId: (row.templateId as Correspondence['templateId']) ?? undefined,
    dueDate: dateOnly(row.dueDate) || undefined,
    referenceNumber: row.referenceNumber ?? undefined,
    tags: row.tags ?? undefined,
    isStarred: row.isStarred ?? false,
    signatureFileId: row.signatureFileId ?? undefined,
    distributionList: (row.distributions ?? [])
      .map((distribution) => distribution.orgEntity?.name ?? '')
      .filter(Boolean),
    directives: (row.directives ?? []).map((directive) => ({
      user: directive.author?.fullName ?? '',
      text: directive.directiveText,
      date: dateOnly(directive.createdAt),
    })),
  };
}

export async function loadCorrespondence(): Promise<Correspondence[]> {
  const response = await api.get<Paged<ApiCorrespondenceRow>>(
    `/correspondence?pageSize=${PAGE_SIZE}&sort=correspondenceDate&order=desc`,
  );
  return (response.items ?? []).map(toCorrespondence);
}

export interface NewCorrespondence {
  title: string;
  content: string;
  typeId: string;
  priorityId: string;
  statusId: string;
  senderOrgId: string;
  receiverOrgId: string;
  senderEmployeeId?: string | null;
  receiverEmployeeId?: string | null;
  confidentialityId?: string | null;
  templateId?: string | null;
  correspondenceDate?: string;
  dueDate?: string | null;
}

export async function createCorrespondence(payload: NewCorrespondence): Promise<Correspondence> {
  const row = await api.post<ApiCorrespondenceRow>('/correspondence', payload);
  return toCorrespondence(row);
}

export interface CorrespondenceApproval {
  signatureFileId?: string;
  directiveText?: string;
  distributionOrgIds?: string[];
}

/** Saves the signature file, the directive and the distribution list together. */
export async function approveCorrespondence(
  id: string,
  payload: CorrespondenceApproval,
): Promise<Correspondence> {
  const row = await api.patch<ApiCorrespondenceRow>(`/correspondence/${id}/approval`, payload);
  return toCorrespondence(row);
}

export async function setCorrespondenceStatus(id: string, statusId: string): Promise<void> {
  await api.patch(`/correspondence/${id}`, { statusId });
}

export async function deleteCorrespondence(id: string): Promise<void> {
  await api.delete(`/correspondence/${id}`);
}

export interface CorrespondenceLookups {
  types: CorrespondenceType[];
  priorities: CorrespondencePriority[];
  statuses: CorrespondenceStatus[];
  confidentialities: CorrespondenceConfidentiality[];
}

const EMPTY_LOOKUPS: CorrespondenceLookups = {
  types: [],
  priorities: [],
  statuses: [],
  confidentialities: [],
};

/** Lookup rows are cached for the session; editing them needs a reload. */
let lookupCache: CorrespondenceLookups | null = null;
let lookupRequest: Promise<CorrespondenceLookups> | null = null;

async function fetchLookups(): Promise<CorrespondenceLookups> {
  const response = await api.get<{ items: (ApiLookupRef & { domain: string })[] }>(
    `/reference/lookups?domain=${DOMAINS}`,
  );
  const rows = response.items ?? [];
  const pick = (domain: string) => rows.filter((row) => row.domain === domain);
  return {
    types: pick('corr_type').map((row) => ({
      id: row.id,
      code: row.code,
      label: row.label,
      color: row.color || '#64748b',
      icon: '',
    })),
    priorities: pick('corr_priority').map((row) => ({
      id: row.id,
      code: row.code,
      label: row.label,
      color: row.color || '#64748b',
    })),
    statuses: pick('corr_status').map((row) => ({
      id: row.id,
      code: row.code,
      label: row.label,
      color: row.color || '#64748b',
    })),
    confidentialities: pick('corr_confidentiality').map((row) => ({
      id: row.id,
      label: row.label,
      color: row.color || '#64748b',
    })),
  };
}

export function clearCorrespondenceLookups(): void {
  lookupCache = null;
}

export function useCorrespondenceLookups(): CorrespondenceLookups {
  const [lookups, setLookups] = useState<CorrespondenceLookups>(lookupCache ?? EMPTY_LOOKUPS);

  useEffect(() => {
    if (lookupCache) return;
    let mounted = true;
    if (!lookupRequest) {
      lookupRequest = fetchLookups()
        .then((rows) => {
          lookupCache = rows;
          return rows;
        })
        .catch((error) => {
          console.error('correspondence lookups failed to load', error);
          return EMPTY_LOOKUPS;
        })
        .finally(() => {
          lookupRequest = null;
        });
    }
    lookupRequest.then((rows) => {
      if (mounted) setLookups(rows);
    });
    return () => {
      mounted = false;
    };
  }, []);

  return lookups;
}
