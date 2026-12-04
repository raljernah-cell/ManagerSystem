import { api } from './client';

/**
 * Global settings live in PostgreSQL (`SystemSettings` row 1). The identity
 * fields have columns; the UI-only lists (statuses, signatures, categories,
 * quality schemas…) are kept in the `preferences` JSON column.
 */
export interface ServerSettings {
  facilityName?: string | null;
  facilityNameEn?: string | null;
  affiliatedEntity?: string | null;
  countryName?: string | null;
  primaryColor?: string | null;
  secondaryColor?: string | null;
  language?: string | null;
  isAnnouncementOn?: boolean;
  announcementText?: string | null;
  preferences?: Record<string, unknown> | null;
}

export async function loadServerSettings(): Promise<ServerSettings | null> {
  const response = await api.get<{ settings: ServerSettings | null }>('/settings');
  return response.settings ?? null;
}

export function saveServerSettings(patch: Partial<ServerSettings>): Promise<unknown> {
  return api.patch('/settings', patch);
}
