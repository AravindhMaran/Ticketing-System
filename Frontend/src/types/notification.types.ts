export interface NotificationItem {
  notification_id: number;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface NotificationListResponse {
  unread_count: number;
  notifications: NotificationItem[];
}

export interface NotificationReadAllResponse {
  message: string;
  updated_count: number;
}
