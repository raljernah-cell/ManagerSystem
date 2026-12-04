import { API_BASE, api, apiBlob, apiUpload } from './client';

/** A row of `FileObject` as the API returns it. */
export interface ApiFile {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  sha256: string;
  isConfidential: boolean;
  createdAt: string;
  url: string;
}

export interface ApiAttachment extends ApiFile {
  attachmentId: string;
}

/** Record kinds the storage API accepts an attachment for. */
export type FileEntityType =
  | 'task'
  | 'task_comment'
  | 'correspondence'
  | 'meeting'
  | 'risk'
  | 'quality'
  | 'archive'
  | 'employee';

/** Uploads the bytes; the file becomes visible to its uploader immediately. */
export function uploadFile(file: File, options: { confidential?: boolean } = {}): Promise<ApiFile> {
  const form = new FormData();
  form.append('file', file);
  form.append('isConfidential', options.confidential ? 'true' : 'false');
  return apiUpload<ApiFile>('/files', form);
}

export async function linkFile(fileId: string, entityType: FileEntityType, entityId: string): Promise<void> {
  await api.post(`/files/${fileId}/link`, { entityType, entityId });
}

export async function unlinkFile(fileId: string, entityType: FileEntityType, entityId: string): Promise<void> {
  await api.delete(`/files/${fileId}/link?entityType=${entityType}&entityId=${entityId}`);
}

export async function listAttachments(entityType: FileEntityType, entityId: string): Promise<ApiAttachment[]> {
  const response = await api.get<{ items: ApiAttachment[]; total: number }>(
    `/files?entityType=${entityType}&entityId=${entityId}`,
  );
  return response.items ?? [];
}

export async function deleteFile(fileId: string): Promise<void> {
  await api.delete(`/files/${fileId}`);
}

/** `12 KB`, `1.4 MB` — what the attachment rows show next to the name. */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const objectUrls = new Map<string, string>();

/**
 * Files are behind the bearer token, so an `<img src>` cannot fetch them: read
 * the bytes once per session and reuse the blob URL.
 */
export async function fileObjectUrl(fileId: string): Promise<string> {
  const cached = objectUrls.get(fileId);
  if (cached) return cached;
  const url = URL.createObjectURL(await apiBlob(`/files/${fileId}`));
  objectUrls.set(fileId, url);
  return url;
}

/** Saves a stored file to disk under its original name. */
export async function downloadFile(file: ApiFile): Promise<void> {
  const url = await fileObjectUrl(file.id);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = file.originalName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

/** Points `system_settings.logoFileId` at an uploaded file (or clears it). */
export async function saveLogo(fileId: string | null): Promise<void> {
  await api.patch('/settings', { logoFileId: fileId });
}

/** Public logo URL plus a cache-busting query when it was just replaced. */
export function brandingLogoUrl(version?: number): string {
  return `${API_BASE}/files/branding/logo${version ? `?v=${version}` : ''}`;
}
