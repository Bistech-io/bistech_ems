export interface NotificationPayload {
  taskId?: string;
  assignmentId?: string;
  submissionId?: string;
  commentId?: string;
  teamId?: string;
  href?: string;
  [key: string]: unknown;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string | null;
  payload: NotificationPayload;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationsListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  unreadCount: number;
}

export interface NotificationsListResponse {
  items: NotificationItem[];
  meta: NotificationsListMeta;
}
