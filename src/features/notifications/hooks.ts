'use client';

import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getActiveWorkspacePingVersion } from '@/features/remote-workspace/lib/workspace-ping-bridge';
import { invalidateApiCache } from '@/lib/api/get-cache';
import { useAuth } from '@/providers/auth-provider';
import {
  fetchNotificationPreferences,
  fetchNotifications,
  fetchUnreadNotificationCount,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  updateNotificationPreferences,
  type FetchNotificationsParams,
} from './api';
import type {
  NotificationPreferences,
  NotificationsListResponse,
  UpdateNotificationPreferencesInput,
} from './types';

export const NOTIFICATION_POLL_INTERVAL_MS = 30_000;
export const NOTIFICATION_SYNC_EVENT = 'ems:notifications-updated';
export const NOTIFICATION_PING_EVENT = 'ems:notifications-ping';

export type NotificationSyncDetail =
  | { action: 'mark-read'; notificationId: string }
  | { action: 'mark-all-read' }
  | { action: 'refresh' };

function emitNotificationSyncEvent(detail: NotificationSyncDetail): void {
  if (typeof window === 'undefined') return;
  // Something may have changed on the server, so listeners must read fresh data
  invalidateApiCache();
  window.dispatchEvent(new CustomEvent(NOTIFICATION_SYNC_EVENT, { detail }));
}

export const notificationKeys = {
  all: ['notifications'] as const,
  unreadCount: ['notifications', 'unread-count'] as const,
  preferences: ['notifications', 'preferences'] as const,
  lists: () => ['notifications', 'list'] as const,
  list: (params: FetchNotificationsParams) => ['notifications', 'list', params] as const,
};

export function useUnreadNotificationCount() {
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading } = useAuth();
  const enabled = Boolean(isAuthenticated && !isLoading && user?.userId);
  const prevCountRef = useRef<number | undefined>(undefined);

  const query = useQuery({
    queryKey: notificationKeys.unreadCount,
    queryFn: async () => {
      const state = queryClient.getQueryState(notificationKeys.unreadCount);
      const isInitialFetch = !state || state.dataUpdatedAt === 0;
      const wasInvalidated = Boolean(state?.isInvalidated);
      const count = await fetchUnreadNotificationCount(getActiveWorkspacePingVersion());
      if (!isInitialFetch && !wasInvalidated && typeof window !== 'undefined') {
        invalidateApiCache();
        window.dispatchEvent(new CustomEvent(NOTIFICATION_PING_EVENT));
      }
      return count;
    },
    enabled,
    staleTime: 0,
    refetchInterval: enabled ? NOTIFICATION_POLL_INTERVAL_MS : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: 'always',
    retry: false,
  });

  useEffect(() => {
    if (typeof query.data !== 'number') return;
    const prev = prevCountRef.current;
    prevCountRef.current = query.data;
    if (prev !== undefined && prev !== query.data) {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.lists() });
      emitNotificationSyncEvent({ action: 'refresh' });
    }
  }, [query.data, queryClient]);

  return query;
}

export function useNotificationsList(params: FetchNotificationsParams & { enabled?: boolean }) {
  const queryClient = useQueryClient();
  const { user, isAuthenticated, isLoading } = useAuth();
  const { enabled = true, ...queryParams } = params;
  const isQueryEnabled = Boolean(enabled && isAuthenticated && !isLoading && user?.userId);

  return useQuery({
    queryKey: notificationKeys.list(queryParams),
    queryFn: async () => {
      const res = await fetchNotifications(queryParams);
      queryClient.setQueryData<number>(notificationKeys.unreadCount, res.meta.unreadCount);
      return res;
    },
    enabled: isQueryEnabled,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    refetchInterval: isQueryEnabled ? NOTIFICATION_POLL_INTERVAL_MS : false,
    refetchIntervalInBackground: false,
    retry: false,
  });
}

export function useMarkNotificationRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: markNotificationAsRead,
    onMutate: async (notificationId: string) => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const nowIso = new Date().toISOString();
      let foundInList = false;
      let wasUnread = false;

      queryClient.setQueriesData<NotificationsListResponse>(
        { queryKey: notificationKeys.lists() },
        (old) => {
          if (!old) return old;
          const target = old.items.find((item) => item.id === notificationId);
          if (target) foundInList = true;
          if (target && !target.readAt) wasUnread = true;
          return {
            items: old.items.map((item) =>
              item.id === notificationId && !item.readAt
                ? { ...item, readAt: nowIso }
                : item,
            ),
            meta: {
              ...old.meta,
              unreadCount:
                target && !target.readAt
                  ? Math.max(0, old.meta.unreadCount - 1)
                  : old.meta.unreadCount,
            },
          };
        },
      );

      if (wasUnread || !foundInList) {
        queryClient.setQueryData<number>(notificationKeys.unreadCount, (old) =>
          typeof old === 'number' ? Math.max(0, old - 1) : 0,
        );
      }
      emitNotificationSyncEvent({ action: 'mark-read', notificationId });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useMarkAllNotificationsRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: markAllNotificationsAsRead,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: notificationKeys.all });
      const nowIso = new Date().toISOString();

      queryClient.setQueriesData<NotificationsListResponse>(
        { queryKey: notificationKeys.lists() },
        (old) => {
          if (!old) return old;
          return {
            items: old.items.map((item) =>
              item.readAt ? item : { ...item, readAt: nowIso },
            ),
            meta: {
              ...old.meta,
              unreadCount: 0,
            },
          };
        },
      );
      queryClient.setQueryData<number>(notificationKeys.unreadCount, 0);
      emitNotificationSyncEvent({ action: 'mark-all-read' });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
}

export function useNotificationPreferences(enabled = true) {
  const { user, isAuthenticated, isLoading } = useAuth();

  return useQuery({
    queryKey: notificationKeys.preferences,
    queryFn: fetchNotificationPreferences,
    enabled: Boolean(enabled && isAuthenticated && !isLoading && user?.userId),
    staleTime: 30_000,
    retry: false,
  });
}

export function useUpdateNotificationPreferences() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: UpdateNotificationPreferencesInput) => updateNotificationPreferences(input),
    onSuccess: (updated: NotificationPreferences) => {
      queryClient.setQueryData(notificationKeys.preferences, updated);
    },
  });
}
