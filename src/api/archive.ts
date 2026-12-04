import { api, Paged } from './client';
import { ArchiveItem } from '../types';

/** Row shape of `GET /archive` (PostgreSQL `ArchiveItem`). */
interface ApiArchiveRow {
  id: string;
  title: string;
  itemType: ArchiveItem['type'];
  itemDate: string;
  archivedAt: string;
  snapshot: unknown;
  pdfFileId?: string | null;
}

const toArchiveItem = (row: ApiArchiveRow): ArchiveItem => ({
  id: row.id,
  title: row.title,
  type: row.itemType,
  date: row.itemDate?.slice(0, 10) ?? '',
  archivedAt: row.archivedAt,
  snapshot: row.snapshot,
  pdfFileId: row.pdfFileId ?? null,
});

export async function loadArchiveItems(): Promise<ArchiveItem[]> {
  const response = await api.get<Paged<ApiArchiveRow>>('/archive?pageSize=200');
  return (response.items ?? []).map(toArchiveItem);
}

export function deleteArchiveItem(id: string): Promise<unknown> {
  return api.delete(`/archive/${id}`);
}

/** Points the archived row at its stored PDF (or clears the link). */
export function setArchivePdfFile(id: string, fileId: string | null): Promise<unknown> {
  return api.patch(`/archive/${id}`, { pdfFileId: fileId });
}
