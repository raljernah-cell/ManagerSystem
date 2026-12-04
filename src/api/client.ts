/**
 * HTTP client for the PostgreSQL API (NestJS, /api/v1).
 *
 * Security notes:
 * - The access token lives in memory only; it is never written to localStorage.
 * - The refresh token is an HttpOnly cookie set by the server and is sent
 *   automatically because every call uses `credentials: 'include'`.
 * - On a 401 the client refreshes once, then retries the original request.
 */

const env = ((import.meta as any).env ?? {}) as Record<string, string | undefined>;

export const API_BASE: string = env.VITE_API_URL || '/api/v1';

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, code?: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let accessToken: string | null = null;
let refreshPromise: Promise<boolean> | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function hasAccessToken(): boolean {
  return Boolean(accessToken);
}

async function readBody(response: Response): Promise<any> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function errorFrom(response: Response, body: any): ApiError {
  const message =
    (body && typeof body === 'object' && (body.message || body.error)) ||
    `فشل الطلب (${response.status})`;
  const text = Array.isArray(message) ? message.join(', ') : String(message);
  return new ApiError(text, response.status, body?.code, body);
}

/** Attempts a silent re-authentication using the HttpOnly refresh cookie. */
export async function refreshSession(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const response = await fetch(`${API_BASE}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'content-type': 'application/json' },
        });
        if (!response.ok) {
          accessToken = null;
          return false;
        }
        const body = await readBody(response);
        accessToken = body?.accessToken ?? null;
        return Boolean(accessToken);
      } catch {
        accessToken = null;
        return false;
      } finally {
        // Allow a later refresh attempt (cookie may exist again after login).
        setTimeout(() => {
          refreshPromise = null;
        }, 0);
      }
    })();
  }
  return refreshPromise;
}

let sessionBootstrap: Promise<boolean> | null = null;
let sessionFailedAt = 0;
const SESSION_FAILURE_COOLDOWN_MS = 2000;

/**
 * Restores the session from the HttpOnly refresh cookie exactly once, so the
 * first calls made by the mounted providers wait for it instead of each firing
 * an unauthenticated request and a 401. A recent failure is remembered briefly
 * so a signed-out page does not retry the refresh on every call.
 */
export function ensureSession(): Promise<boolean> {
  if (accessToken) return Promise.resolve(true);
  if (Date.now() - sessionFailedAt < SESSION_FAILURE_COOLDOWN_MS) return Promise.resolve(false);
  if (!sessionBootstrap) {
    sessionBootstrap = refreshSession()
      .then((restored) => {
        if (!restored) sessionFailedAt = Date.now();
        return restored;
      })
      .finally(() => {
        sessionBootstrap = null;
      });
  }
  return sessionBootstrap;
}

export interface RequestOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  /** Set to true for the refresh call itself to avoid recursion. */
  skipRefresh?: boolean;
}

export async function apiRequest<T = any>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, skipRefresh, headers, ...rest } = options;
  const isForm = body instanceof FormData;
  const isSessionEndpoint =
    path.startsWith('/auth/login') || path.startsWith('/auth/refresh') || path.startsWith('/auth/logout');
  // Wait for the session restore before the first request, so it carries the
  // token and does not 401 just because it ran before `/auth/refresh`.
  if (!accessToken && !skipRefresh && !isSessionEndpoint) {
    await ensureSession();
  }
  const requestHeaders: Record<string, string> = {
    ...(body !== undefined && !isForm ? { 'content-type': 'application/json' } : {}),
    ...((headers as Record<string, string>) ?? {}),
  };
  if (accessToken) requestHeaders.authorization = `Bearer ${accessToken}`;

  const send = () =>
    fetch(`${API_BASE}${path}`, {
      ...rest,
      credentials: 'include',
      headers: requestHeaders,
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
    });

  let response = await send();

  if (response.status === 401 && !skipRefresh) {
    const refreshed = await refreshSession();
    if (refreshed) {
      if (accessToken) requestHeaders.authorization = `Bearer ${accessToken}`;
      response = await send();
    }
  }

  const payload = await readBody(response);
  if (!response.ok) throw errorFrom(response, payload);
  return payload as T;
}

export const api = {
  get: <T = any>(path: string) => apiRequest<T>(path),
  post: <T = any>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'POST', body }),
  put: <T = any>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PUT', body }),
  patch: <T = any>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PATCH', body }),
  delete: <T = any>(path: string) => apiRequest<T>(path, { method: 'DELETE' }),
};

/** Multipart upload: the browser sets the content type (with its boundary). */
export function apiUpload<T = any>(path: string, form: FormData): Promise<T> {
  return apiRequest<T>(path, { method: 'POST', body: form });
}

/** Raw bytes from the API (file downloads need the bearer token, not an <img src>). */
export async function apiBlob(path: string): Promise<Blob> {
  const headers: Record<string, string> = {};
  if (accessToken) headers.authorization = `Bearer ${accessToken}`;
  const send = () => fetch(`${API_BASE}${path}`, { credentials: 'include', headers });

  let response = await send();
  if (response.status === 401 && (await refreshSession())) {
    if (accessToken) headers.authorization = `Bearer ${accessToken}`;
    response = await send();
  }
  if (!response.ok) throw errorFrom(response, await readBody(response));
  return response.blob();
}

/** Shapes returned by the API (only the fields the SPA consumes). */
export interface ApiPermission {
  moduleId: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
  canViewConfidential: boolean;
  canAssign: boolean;
  canReopen: boolean;
  canViewAuditLog: boolean;
  dataScope: 'all' | 'branch' | 'department' | 'section' | 'own';
  scopeTargetIds: string[];
  fields: Record<string, 'hidden' | 'read_only' | 'write'>;
}

export interface ApiProfile {
  id: string;
  username: string;
  email: string;
  fullName: string;
  jobTitle?: string | null;
  roleId: string;
  roleName: string;
  isSystemAdmin: boolean;
  employee?: { id: string; fullName: string; jobTitle?: string | null } | null;
  org?: { id: string; name: string } | null;
  mustResetPassword: boolean;
  lastLoginAt?: string | null;
  permissions: ApiPermission[];
}

export interface ApiTask {
  id: string;
  title: string;
  description?: string | null;
  priority: 'low' | 'medium' | 'high' | 'critical';
  progress: number;
  startDate?: string | null;
  dueDate: string;
  actualCompletionDate?: string | null;
  statusId: string;
  status?: { id: string; code: string; label: string } | null;
  taskType?: { id: string; code: string; label: string } | null;
  assignee?: { id: string; fullName: string } | null;
  orgEntity?: { id: string; name: string } | null;
  subTasks?: { id: string; title: string; isCompleted: boolean }[];
  comments?: { id: string; body: string; createdAt: string; author?: { fullName: string } }[];
  version?: number;
  createdAt?: string;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
