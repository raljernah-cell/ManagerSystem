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
}

const toArchiveItem = (row: ApiArchiveRow): ArchiveItem => ({
  id: row.id,
  title: row.title,
  type: row.itemType,
  date: row.itemDate?.slice(0, 10) ?? '',
  archivedAt: row.archivedAt,
  snapshot: row.snapshot,
});

export async function loadArchiveItems(): Promise<ArchiveItem[]> {
  const response = await api.get<Paged<ApiArchiveRow>>('/archive?pageSize=200');
  return (response.items ?? []).map(toArchiveItem);
}

export function deleteArchiveItem(id: string): Promise<unknown> {
  return api.delete(`/archive/${id}`);
}
