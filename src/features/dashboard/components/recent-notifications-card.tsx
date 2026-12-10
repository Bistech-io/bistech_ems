'use client';

import Link from 'next/link';
import { Bell, CheckCheck } from 'lucide-react';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from '@/features/notifications/hooks';
import {
  dispatchNotificationDeepLink,
  formatRelativeNotificationTime,
  resolveNotificationHref,
} from '@/features/notifications/lib/resolve-notification-href';
import type { NotificationItem } from '@/features/notifications/types';
import { cn } from '@/lib/utils';

interface RecentNotificationsCardProps {
  notifications: Array<{
    id: string;
    type: string;
    title: string;
    body?: string | null;
    payload?: Record<string, unknown>;
    readAt?: string | null;
    createdAt: string;
  }>;
}

export function RecentNotificationsCard({ notifications }: RecentNotificationsCardProps) {
  const markReadMutation = useMarkNotificationRead();
  const markAllReadMutation = useMarkAllNotificationsRead();

  const unreadCount = notifications.filter((item) => !item.readAt).length;

  const handleItemClick = (item: NotificationItem) => {
    if (!item.readAt && !markReadMutation.isPending) {
      markReadMutation.mutate(item.id);
    }
    dispatchNotificationDeepLink(item);
  };

  return (
    <section className="rounded-3xl border border-[#23302B] bg-[#131A17] p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/40 text-[#4CAF7D]">
            <Bell className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-heading text-base font-semibold text-[#F0F5F2]">
              Recent Notifications
            </h2>
            <p className="text-xs text-[#6E8078]">
              {unreadCount > 0 ? `${unreadCount} unread updates` : 'Latest workspace updates'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markAllReadMutation.mutate()}
              disabled={markAllReadMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 py-1.5 text-xs font-medium text-[#A3B3AC] transition-colors hover:border-[#2E8B57]/50 hover:text-[#4CAF7D] disabled:opacity-50"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              <span>Mark all read</span>
            </button>
          )}
          <Link
            href="/notifications"
            className="inline-flex items-center rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 py-1.5 text-xs font-medium text-[#A3B3AC] transition-colors hover:border-[#2E8B57]/50 hover:text-[#F0F5F2]"
          >
            View all
          </Link>
        </div>
      </div>

      {notifications.length === 0 ? (
        <p className="mt-4 text-xs text-[#6E8078]">
          No recent notifications. Task assignments, review decisions, and team updates appear here.
        </p>
      ) : (
        <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {notifications.map((raw) => {
            const item: NotificationItem = {
              id: raw.id,
              type: raw.type,
              title: raw.title,
              body: raw.body ?? null,
              payload: raw.payload ?? {},
              readAt: raw.readAt ?? null,
              createdAt: raw.createdAt,
            };
            const href = resolveNotificationHref(item.type, item.payload);
            const isUnread = !item.readAt;

            return (
              <li key={item.id}>
                <Link
                  href={href}
                  onClick={() => handleItemClick(item)}
                  className={cn(
                    'flex h-full flex-col justify-between gap-2 rounded-2xl border p-3.5 transition-colors',
                    isUnread
                      ? 'border-[#2E8B57]/55 bg-[#1F5C3A]/20 hover:border-[#4CAF7D]/70'
                      : 'border-[#23302B] bg-[#0B0F0E]/70 hover:border-[#2E8B57]/40',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className={cn(
                        'text-xs leading-snug',
                        isUnread ? 'font-semibold text-[#F0F5F2]' : 'font-medium text-[#C5D1CC]',
                      )}
                    >
                      {item.title}
                    </p>
                    {isUnread && (
                      <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#4CAF7D]" />
                    )}
                  </div>
                  {item.body && (
                    <p className="line-clamp-2 text-[12px] text-[#A3B3AC]">{item.body}</p>
                  )}
                  <div className="flex items-center justify-between text-[11px] text-[#6E8078]">
                    <span className="font-mono">{item.type}</span>
                    <span>{formatRelativeNotificationTime(item.createdAt)}</span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
