import { z } from 'zod';
import { successEnvelopeSchema } from '@ems/contracts';
import { boardSnapshotSchema } from '@/features/remote-workspace/api';
import { notifyWorkspacePingSnapshot } from '@/features/remote-workspace/lib/workspace-ping-bridge';
import { apiRequest } from '@/lib/api/client';
import type {
  NotificationDigestMode,
  NotificationFilterCategory,
  NotificationMuteableCategory,
  NotificationPreferences,
  NotificationsListResponse,
  UpdateNotificationPreferencesInput,
} from './types';

export const NOTIFICATION_MUTEABLE_CATEGORIES: NotificationMuteableCategory[] = [
  'tasks',
  'subtasks',
  'teams',
  'board',
  'attendance',
  'organization',
];

export const NOTIFICATION_DIGEST_MODES: NotificationDigestMode[] = [
  'immediate',
  'daily',
  'off',
];

const muteableCategoryEnum = z.enum([
  'tasks',
  'subtasks',
  'teams',
  'board',
  'attendance',
  'organization',
]);

const digestModeEnum = z.enum(['immediate', 'daily', 'off']);

export const notificationPreferencesSchema = z.object({
  mutedCategories: z.array(muteableCategoryEnum).default([]),
  emailEnabled: z.boolean().default(true),
  digestMode: digestModeEnum.default('immediate'),
  availableCategories: z
    .array(muteableCategoryEnum)
    .default(NOTIFICATION_MUTEABLE_CATEGORIES),
});

const notificationPreferencesEnvelopeSchema = successEnvelopeSchema(
  notificationPreferencesSchema,
);

export const notificationPayloadSchema = z.record(z.string(), z.unknown()).default({});

export const notificationItemSchema = z.object({
  id: z.string(),
  type: z.string(),
  title: z.string(),
  body: z.string().nullable().optional().default(null),
  payload: notificationPayloadSchema.optional().default({}),
  readAt: z.string().nullable().optional().default(null),
  createdAt: z.string(),
});

const notificationsListEnvelopeSchema = successEnvelopeSchema(z.array(notificationItemSchema));

const unreadCountEnvelopeSchema = successEnvelopeSchema(
  z.object({
    unreadCount: z.number().int().min(0).default(0),
    workspace: boardSnapshotSchema.optional(),
  }),
);

const markReadEnvelopeSchema = successEnvelopeSchema(
  z.object({
    id: z.string(),
    readAt: z.string(),
  }),
);

const markAllReadEnvelopeSchema = successEnvelopeSchema(
  z.object({
    updatedCount: z.number().int().min(0).default(0),
  }),
);

export interface FetchNotificationsParams {
  page?: number;
  limit?: number;
  unreadOnly?: boolean;
  type?: string;
  category?: NotificationFilterCategory;
}

export async function fetchNotifications(
  params: FetchNotificationsParams = {},
): Promise<NotificationsListResponse> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.unreadOnly) qs.set('unreadOnly', 'true');
  if (params.type) qs.set('type', params.type);
  if (params.category) qs.set('category', params.category);

  const query = qs.toString();
  const path = query ? `/notifications?${query}` : '/notifications';
  const res = await apiRequest(path, {
    method: 'GET',
    schema: notificationsListEnvelopeSchema,
  });

  const meta = res.meta ?? {};
  const page = typeof meta.page === 'number' ? meta.page : (params.page ?? 1);
  const limit = typeof meta.limit === 'number' ? meta.limit : (params.limit ?? 20);
  const total = typeof meta.total === 'number' ? meta.total : res.data.length;
  const totalPages =
    typeof meta.totalPages === 'number'
      ? meta.totalPages
      : Math.max(1, Math.ceil(total / Math.max(1, limit)));
  const unreadCount =
    typeof meta.unreadCount === 'number'
      ? meta.unreadCount
      : res.data.filter((item) => !item.readAt).length;

  return {
    items: res.data,
    meta: {
      page,
      limit,
      total,
      totalPages,
      unreadCount,
    },
  };
}

export async function fetchUnreadNotificationCount(
  workspaceVersion?: number | null,
): Promise<number> {
  const path =
    workspaceVersion !== null && workspaceVersion !== undefined
      ? `/notifications/unread-count?workspaceVersion=${encodeURIComponent(String(workspaceVersion))}`
      : '/notifications/unread-count';
  const res = await apiRequest(path, {
    method: 'GET',
    schema: unreadCountEnvelopeSchema,
  });
  if (res.data.workspace) {
    notifyWorkspacePingSnapshot(res.data.workspace);
  }
  return res.data.unreadCount;
}

export async function markNotificationAsRead(
  id: string,
): Promise<{ id: string; readAt: string }> {
  const res = await apiRequest(`/notifications/${encodeURIComponent(id)}/read`, {
    method: 'PATCH',
    schema: markReadEnvelopeSchema,
  });
  return res.data;
}

export async function markAllNotificationsAsRead(): Promise<{ updatedCount: number }> {
  const res = await apiRequest('/notifications/read-all', {
    method: 'POST',
    schema: markAllReadEnvelopeSchema,
  });
  return res.data;
}

export async function fetchNotificationPreferences(): Promise<NotificationPreferences> {
  const res = await apiRequest('/notifications/preferences', {
    method: 'GET',
    schema: notificationPreferencesEnvelopeSchema,
  });
  return res.data;
}

export async function updateNotificationPreferences(
  input: UpdateNotificationPreferencesInput,
): Promise<NotificationPreferences> {
  const res = await apiRequest('/notifications/preferences', {
    method: 'PATCH',
    body: input,
    schema: notificationPreferencesEnvelopeSchema,
  });
  return res.data;
}
