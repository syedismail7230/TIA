export interface ApiNotificationRecord {
  id: string;
  title: string;
  message: string;
  type: string;
  tab?: string | null;
  read: boolean;
  timestamp: string;
  actionUrl?: string | null;
}

export function formatNotificationTimeAgo(dateInput: string | number | Date): string {
  const ts = typeof dateInput === 'number' ? dateInput : new Date(dateInput).getTime();
  if (!Number.isFinite(ts)) return 'Just now';

  const diffMs = Math.max(0, Date.now() - ts);
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  return `${days}d ago`;
}

export async function fetchUserNotifications(): Promise<ApiNotificationRecord[]> {
  try {
    const res = await fetch('/api/notifications', {
      method: 'GET',
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (!data?.success || !Array.isArray(data.notifications)) return [];
    return data.notifications;
  } catch {
    return [];
  }
}

export type NotificationActionPayload =
  | { action: 'MARK_ALL_READ' }
  | { action: 'CLEAR_ALL' }
  | { action: 'MARK_READ'; notificationId: string }
  | { action: 'DELETE'; notificationId: string }
  | {
      action: 'CREATE';
      title: string;
      message: string;
      type?: string;
      tab?: string;
      actionUrl?: string;
    };

export async function sendNotificationAction(
  payload: NotificationActionPayload
): Promise<ApiNotificationRecord | null> {
  try {
    const res = await fetch('/api/notifications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.notification ?? null;
  } catch {
    return null;
  }
}
