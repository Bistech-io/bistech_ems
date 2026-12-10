'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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

export const notificationKeys = {
  all: ['notifications'] as const,
  unreadCount: ['notifications', 'unread-count'] as const,
  preferences: ['notifications', 'preferences'] as const,
  lists: () => ['notifications', 'list'] as const,
  list: (params: FetchNotificationsParams) => ['notifications', 'list', params] as const,
};

export function useUnreadNotificationCount() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const enabled = Boolean(isAuthenticated && !isLoading && user?.userId);

  return useQuery({
    queryKey: notificationKeys.unreadCount,
    queryFn: fetchUnreadNotificationCount,
    enabled,
    staleTime: 15_000,
    refetchInterval: NOTIFICATION_POLL_INTERVAL_MS,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    retry: false,
  });
}

export function useNotificationsList(params: FetchNotificationsParams & { enabled?: boolean }) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const { enabled = true, ...queryParams } = params;

  return useQuery({
    queryKey: notificationKeys.list(queryParams),
    queryFn: () => fetchNotifications(queryParams),
    enabled: Boolean(enabled && isAuthenticated && !isLoading && user?.userId),
    staleTime: 10_000,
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
      let wasUnread = false;

      queryClient.setQueriesData<NotificationsListResponse>(
        { queryKey: notificationKeys.lists() },
        (old) => {
          if (!old) return old;
          const target = old.items.find((item) => item.id === notificationId);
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

      if (wasUnread) {
        queryClient.setQueryData<number>(notificationKeys.unreadCount, (old) =>
          typeof old === 'number' ? Math.max(0, old - 1) : 0,
        );
      }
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
