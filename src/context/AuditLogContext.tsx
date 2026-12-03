import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from './AuthContext';

export type AuditLogAction = 'CREATE' | 'UPDATE' | 'DELETE' | 'APPROVE' | 'EXPORT' | 'LOGIN' | 'LOGOUT' | 'SECURITY';
export type AuditLogSeverity = 'info' | 'warning' | 'critical';
export type AuditLogStatus = 'success' | 'failed';

export interface FieldChange {
  field: string;
  fieldLabel: string;
  oldValue: any;
  newValue: any;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string; // ISO string
  formattedDate: string;
  formattedTime: string;
  userId: string;
  userName: string;
  userEmail: string;
  userRole: string;
  department: string;
  module: string;
  action: AuditLogAction;
  entityType: string;
  entityId: string;
  entityName: string;
  description: string;
  ipAddress: string;
  deviceInfo: string;
  severity: AuditLogSeverity;
  status: AuditLogStatus;
  changes?: FieldChange[];
}

/** One row of `GET /audit-logs` (Prisma `AuditLog` + actor). */
interface AuditLogRow {
  id: string;
  actorUserId: string | null;
  actorName: string | null;
  actorRole: string | null;
  actor?: { username: string; fullName: string } | null;
  module: string;
  action: string;
  entityType: string;
  entityId: string;
  entityName: string | null;
  description: string | null;
  changes: unknown;
  severity: string;
  status: string;
  ipAddress: string | null;
  userAgent: string | null;
  occurredAt: string;
}

/** The newest page the screens filter client-side; the API caps at 200. */
const PAGE_SIZE = 200;

function toFieldChanges(changes: unknown): FieldChange[] {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) return [];
  return Object.entries(changes as Record<string, unknown>).map(([field, value]) => ({
    field,
    fieldLabel: field,
    oldValue: '—',
    newValue: typeof value === 'string' ? value : JSON.stringify(value),
  }));
}

function toEntry(row: AuditLogRow): AuditLogEntry {
  const occurred = new Date(row.occurredAt);
  return {
    id: row.id,
    timestamp: occurred.toISOString(),
    formattedDate: occurred.toLocaleDateString('ar-SA'),
    formattedTime: occurred.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }),
    userId: row.actorUserId ?? '',
    userName: row.actorName ?? row.actor?.fullName ?? 'مستخدم محذوف',
    userEmail: row.actor?.username ?? '',
    userRole: row.actorRole ?? '',
    department: '',
    module: row.module,
    action: row.action as AuditLogAction,
    entityType: row.entityType,
    entityId: row.entityId,
    entityName: row.entityName ?? '',
    description: row.description ?? '',
    ipAddress: row.ipAddress ?? '',
    deviceInfo: row.userAgent ?? '',
    severity: (row.severity as AuditLogSeverity) ?? 'info',
    status: (row.status as AuditLogStatus) ?? 'success',
    changes: toFieldChanges(row.changes),
  };
}

/**
 * Read-only view of the server audit trail.
 *
 * The browser cannot append, edit or clear an entry: every write happens on the
 * server, and `GET /audit-logs` is the only path to this data (it requires
 * `canViewAuditLog`). There is deliberately no `logAction`/`clearAuditLogs`.
 */
interface AuditLogContextType {
  auditLogs: AuditLogEntry[];
  total: number;
  isLoading: boolean;
  error: string | null;
  reload: () => Promise<void>;
}

const AuditLogContext = createContext<AuditLogContextType | undefined>(undefined);

export const AuditLogProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isRestoring } = useAuth();
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await api.get<{ items: AuditLogRow[]; total: number }>(
        `/audit-logs?pageSize=${PAGE_SIZE}`,
      );
      setAuditLogs((response.items ?? []).map(toEntry));
      setTotal(response.total ?? 0);
    } catch (loadError) {
      setAuditLogs([]);
      setTotal(0);
      setError(loadError instanceof Error ? loadError.message : 'تعذر تحميل سجل التدقيق');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isRestoring) return;
    if (!isAuthenticated) {
      setAuditLogs([]);
      setTotal(0);
      setIsLoading(false);
      return;
    }
    void reload();
  }, [isAuthenticated, isRestoring, reload]);

  return (
    <AuditLogContext.Provider value={{ auditLogs, total, isLoading, error, reload }}>
      {children}
    </AuditLogContext.Provider>
  );
};

export const useAuditLog = () => {
  const context = useContext(AuditLogContext);
  if (!context) {
    throw new Error('useAuditLog must be used within an AuditLogProvider');
  }
  return context;
};
