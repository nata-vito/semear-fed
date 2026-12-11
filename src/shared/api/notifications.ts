import { apiFetch } from "@/shared/api/client";

export interface NotificationItem {
  notification_id: string;
  kind: string;
  title: string;
  body: string;
  link_path: string | null;
  is_read: boolean;
  read_at: string | null;
  whatsapp_dispatched: boolean;
  created_at: string;
}

export interface NotificationListResponse {
  unread_count: number;
  items: NotificationItem[];
}

export function getMyNotifications(limit = 30) {
  return apiFetch<NotificationListResponse>(
    `/api/v1/notifications/me?limit=${limit}`
  );
}

export function markNotificationRead(notificationId: string) {
  return apiFetch<NotificationItem>(
    `/api/v1/notifications/${notificationId}/read`,
    { method: "POST" }
  );
}

export function markAllNotificationsRead() {
  return apiFetch<{ status: string }>("/api/v1/notifications/me/read-all", {
    method: "POST",
  });
}
