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

export type NotificationMuteableCategory =
  | 'tasks'
  | 'subtasks'
  | 'teams'
  | 'board'
  | 'attendance'
  | 'organization';

export type NotificationFilterCategory =
  | NotificationMuteableCategory
  | 'governance'
  | 'security';

export type NotificationDigestMode = 'immediate' | 'daily' | 'off';

export interface NotificationPreferences {
  mutedCategories: NotificationMuteableCategory[];
  emailEnabled: boolean;
  digestMode: NotificationDigestMode;
  availableCategories: NotificationMuteableCategory[];
}

export interface UpdateNotificationPreferencesInput {
  mutedCategories?: NotificationMuteableCategory[];
  emailEnabled?: boolean;
  digestMode?: NotificationDigestMode;
}

export interface NotificationsListResponse {
  items: NotificationItem[];
  meta: NotificationsListMeta;
}
