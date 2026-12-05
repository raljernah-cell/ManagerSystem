/**
 * Risks against `/risks` (PostgreSQL).
 *
 * Category, status and treatment strategy are lookup rows, so the forms use
 * the uuids from `GET /reference/lookups` (domains `risk_category`,
 * `risk_status`, `risk_strategy`) instead of the in-memory defaults.
 */
import { useEffect, useState } from 'react';
import { api, Paged } from './client';
import { Risk, RiskCategory, RiskStatus, RiskTreatmentPlan, RiskTreatmentStrategy } from '../types';

const PAGE_SIZE = 200;

interface ApiLookup {
  id: string;
  domain: string;
  code: string;
  label: string;
  color?: string | null;
  metadata?: { description?: string } | null;
}

export interface ApiRiskRow {
  id: string;
  title: string;
  description: string;
  categoryId: string;
  category?: ApiLookup | null;
  statusId: string;
  status?: ApiLookup | null;
  orgEntityId: string;
  orgEntity?: { id: string; name: string } | null;
  ownerEmployeeId?: string | null;
  owner?: { id: string; fullName: string } | null;
  rootCause?: string | null;
  linkedAsset?: string | null;
  inherentProbability: number;
  inherentImpact: number;
  inherentLevel: Risk['inherentLevel'];
  residualProbability: number;
  residualImpact: number;
  residualLevel: Risk['residualLevel'];
  treatmentStrategyId?: string | null;
  treatmentStrategy?: ApiLookup | null;
  mitigation?: string | null;
  dueDate?: string | null;
  kri?: string | null;
  notes?: string | null;
  createdAt: string;
  treatmentPlans?: {
    id: string;
    strategyId: string;
    strategy?: ApiLookup | null;
    description: string;
    owner?: { fullName: string } | null;
    startDate?: string | null;
    endDate?: string | null;
    resources?: string | null;
    completionPercentage: number;
    status: RiskTreatmentPlan['status'];
  }[];
}

function dateOnly(value?: string | null): string {
  return value ? String(value).slice(0, 10) : '';
}

function toPlan(row: NonNullable<ApiRiskRow['treatmentPlans']>[number]): RiskTreatmentPlan {
  return {
    id: row.id,
    strategyId: row.strategyId,
    description: row.description,
    owner: row.owner?.fullName ?? '',
    startDate: dateOnly(row.startDate),
    endDate: dateOnly(row.endDate),
    resources: row.resources ?? '',
    completionPercentage: row.completionPercentage,
    status: row.status,
  };
}

export function toRisk(row: ApiRiskRow): Risk {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    categoryId: row.categoryId,
    statusId: row.statusId,
    orgEntityId: row.orgEntityId,
    rootCause: row.rootCause ?? undefined,
    linkedAsset: row.linkedAsset ?? undefined,
    creationDate: dateOnly(row.createdAt),
    notes: row.notes ?? undefined,
    inherentProbability: row.inherentProbability as Risk['inherentProbability'],
    inherentImpact: row.inherentImpact as Risk['inherentImpact'],
    inherentLevel: row.inherentLevel,
    treatmentStrategyId: row.treatmentStrategyId ?? undefined,
    mitigation: row.mitigation ?? undefined,
    actionOwner: row.orgEntity?.name ?? row.owner?.fullName ?? '',
    dueDate: dateOnly(row.dueDate) || undefined,
    treatmentPlans: (row.treatmentPlans ?? []).map(toPlan),
    residualProbability: row.residualProbability as Risk['residualProbability'],
    residualImpact: row.residualImpact as Risk['residualImpact'],
    residualLevel: row.residualLevel,
    kri: row.kri ?? undefined,
  };
}

export async function loadRisks(): Promise<Risk[]> {
  const response = await api.get<Paged<ApiRiskRow>>(
    `/risks?pageSize=${PAGE_SIZE}&sort=createdAt&order=desc`,
  );
  return (response.items ?? []).map(toRisk);
}

export interface RiskPayload {
  title: string;
  description: string;
  categoryId: string;
  statusId: string;
  orgEntityId: string;
  ownerEmployeeId?: string | null;
  rootCause?: string | null;
  linkedAsset?: string | null;
  inherentProbability: number;
  inherentImpact: number;
  inherentLevel: Risk['inherentLevel'];
  residualProbability: number;
  residualImpact: number;
  residualLevel: Risk['residualLevel'];
  treatmentStrategyId?: string | null;
  mitigation?: string | null;
  dueDate?: string | null;
  kri?: string | null;
  notes?: string | null;
}

export async function createRisk(payload: RiskPayload): Promise<Risk> {
  const row = await api.post<ApiRiskRow>('/risks', payload);
  return toRisk(row);
}

export async function updateRisk(id: string, payload: Partial<RiskPayload>): Promise<Risk> {
  const row = await api.patch<ApiRiskRow>(`/risks/${id}`, payload);
  return toRisk(row);
}

export interface NewRiskPlan {
  strategyId: string;
  description: string;
  startDate?: string | null;
  endDate?: string | null;
  resources?: string | null;
  completionPercentage?: number;
}

/** Creates a treatment plan from the risk detail window and returns its row. */
export async function createRiskPlan(riskId: string, payload: NewRiskPlan): Promise<RiskTreatmentPlan> {
  const row = await api.post<Parameters<typeof toPlan>[0]>(`/risks/${riskId}/plans`, payload);
  return toPlan(row);
}

/** The server derives the plan status from the percentage and returns the row. */
export async function updateRiskPlan(
  riskId: string,
  planId: string,
  completionPercentage: number,
): Promise<RiskTreatmentPlan> {
  const row = await api.patch<Parameters<typeof toPlan>[0]>(`/risks/${riskId}/plans/${planId}`, {
    completionPercentage,
  });
  return toPlan(row);
}

export interface RiskLookups {
  categories: RiskCategory[];
  statuses: RiskStatus[];
  strategies: RiskTreatmentStrategy[];
}

const EMPTY: RiskLookups = { categories: [], statuses: [], strategies: [] };

let cache: RiskLookups | null = null;
let request: Promise<RiskLookups> | null = null;

async function fetchLookups(): Promise<RiskLookups> {
  const response = await api.get<{ items: ApiLookup[] }>(
    '/reference/lookups?domain=risk_category,risk_status,risk_strategy',
  );
  const rows = response.items ?? [];
  const toCategory = (row: ApiLookup): RiskCategory => ({
    id: row.id,
    label: row.label,
    color: row.color || '#64748b',
  });
  return {
    categories: rows.filter((row) => row.domain === 'risk_category').map(toCategory),
    statuses: rows.filter((row) => row.domain === 'risk_status').map(toCategory),
    strategies: rows
      .filter((row) => row.domain === 'risk_strategy')
      .map((row) => ({ id: row.id, label: row.label, description: row.metadata?.description ?? '' })),
  };
}

export function useRiskLookups(): RiskLookups {
  const [lookups, setLookups] = useState<RiskLookups>(cache ?? EMPTY);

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
          console.error('risk lookups failed to load', error);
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
