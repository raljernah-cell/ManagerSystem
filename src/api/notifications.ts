/**
 * Alerts for the signed-in user against `/notifications` (PostgreSQL).
 * The API only ever returns the caller's own rows, so the header can render
 * them directly without filtering by recipient on the client.
 */
import { api } from './client';

export interface AppNotification {
  id: string;
  recipientUserId: string;
  title: string;
  body: string | null;
  module: string | null;
  entityId: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationList {
  items: AppNotification[];
  unreadCount: number;
  total: number;
}

export function fetchNotifications(): Promise<NotificationList> {
  return api.get<NotificationList>('/notifications');
}

export function markNotificationRead(id: string): Promise<AppNotification> {
  return api.patch<AppNotification>(`/notifications/${encodeURIComponent(id)}/read`, {});
}

export function markAllNotificationsRead(): Promise<{ ok: boolean }> {
  return api.post<{ ok: boolean }>('/notifications/read-all', {});
}
