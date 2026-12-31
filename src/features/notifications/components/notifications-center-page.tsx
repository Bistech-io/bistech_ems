'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  Bell,
  Building2,
  Check,
  CheckCheck,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  ListChecks,
  MessageSquare,
  Pin,
  RefreshCw,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  StickyNote,
  UserCheck,
  Users,
  Utensils,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotificationsList,
  useUnreadNotificationCount,
} from '../hooks';
import {
  dispatchNotificationDeepLink,
  formatRelativeNotificationTime,
  resolveNotificationHref,
} from '../lib/resolve-notification-href';
import type { NotificationFilterCategory, NotificationItem } from '../types';

type InboxFilter = 'all' | 'unread';

const CATEGORY_FILTERS: Array<{
  value: NotificationFilterCategory | 'all';
  label: string;
}> = [
  { value: 'all', label: 'All Categories' },
  { value: 'tasks', label: 'Tasks' },
  { value: 'subtasks', label: 'Sub-tasks' },
  { value: 'teams', label: 'Teams' },
  { value: 'board', label: 'Board' },
  { value: 'attendance', label: 'Attendance' },
  { value: 'organization', label: 'Organization' },
  { value: 'governance', label: 'Governance' },
  { value: 'security', label: 'Security' },
];

function NotificationIconBadge({ type }: { type: string }) {
  if (type === 'task.cancelled' || type === 'task.overdue') {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/15 text-[#EF4444]">
        <AlertCircle className="h-4 w-4" />
      </span>
    );
  }
  if (type === 'task.due_soon' || type.startsWith('attendance.')) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/15 text-[#F59E0B]">
        <Clock className="h-4 w-4" />
      </span>
    );
  }
  if (type === 'board.notice.pinned') {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
        <Pin className="h-4 w-4" />
      </span>
    );
  }
  if (type === 'board.food_menu.announced') {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/15 text-[#F59E0B]">
        <Utensils className="h-4 w-4" />
      </span>
    );
  }
  if (type.startsWith('board.') || type.startsWith('feedback.')) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#38BDF8]/35 bg-[#38BDF8]/15 text-[#38BDF8]">
        <StickyNote className="h-4 w-4" />
      </span>
    );
  }
  if (type === 'task.reviewed') {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
        <CheckCircle2 className="h-4 w-4" />
      </span>
    );
  }
  if (type.startsWith('task.sub_task')) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
        <ListChecks className="h-4 w-4" />
      </span>
    );
  }
  if (type === 'task.commented') {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#38BDF8]/35 bg-[#38BDF8]/15 text-[#38BDF8]">
        <MessageSquare className="h-4 w-4" />
      </span>
    );
  }
  if (type.startsWith('team.')) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/15 text-[#F59E0B]">
        <Users className="h-4 w-4" />
      </span>
    );
  }
  if (type.startsWith('auth.') || type === 'user.account_status_changed') {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/15 text-[#EF4444]">
        <ShieldAlert className="h-4 w-4" />
      </span>
    );
  }
  if (type.startsWith('rbac.')) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
        <ShieldCheck className="h-4 w-4" />
      </span>
    );
  }
  if (type.startsWith('department.')) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/15 text-[#F59E0B]">
        <Crown className="h-4 w-4" />
      </span>
    );
  }
  if (type.startsWith('organization.')) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#38BDF8]/35 bg-[#38BDF8]/15 text-[#38BDF8]">
        <Building2 className="h-4 w-4" />
      </span>
    );
  }
  if (type.startsWith('employee.')) {
    return (
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
        <UserCheck className="h-4 w-4" />
      </span>
    );
  }
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
      <CheckSquare className="h-4 w-4" />
    </span>
  );
}

export function NotificationsCenterPage() {
  const [statusFilter, setStatusFilter] = useState<InboxFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<NotificationFilterCategory | 'all'>('all');
  const [page, setPage] = useState(1);
  const limit = 20;

  const unreadQuery = useUnreadNotificationCount();
  const listQuery = useNotificationsList({
    page,
    limit,
    unreadOnly: statusFilter === 'unread',
    category: categoryFilter === 'all' ? undefined : categoryFilter,
  });
  const markReadMutation = useMarkNotificationRead();
  const markAllReadMutation = useMarkAllNotificationsRead();

  const items = listQuery.data?.items ?? [];
  const meta = listQuery.data?.meta;
  const unreadCount = meta?.unreadCount ?? unreadQuery.data ?? 0;
  const total = meta?.total ?? items.length;
  const totalPages = Math.max(1, meta?.totalPages ?? 1);

  const handleNotificationSelect = (item: NotificationItem) => {
    if (!item.readAt) {
      markReadMutation.mutate(item.id);
    }
    dispatchNotificationDeepLink(item);
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <header className="flex flex-col gap-4 rounded-3xl border border-[#23302B] bg-[#131A17] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-3.5">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
            <Bell className="h-5 w-5" />
          </span>
          <div>
            <h1 className="font-heading text-xl font-semibold text-[#F0F5F2]">
              Notification History
            </h1>
            <p className="text-xs text-[#6E8078]">
              {unreadCount > 0
                ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'} · ${total} in current view`
                : `All caught up · ${total} in current view`}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void listQuery.refetch()}
            disabled={listQuery.isFetching}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 py-2 text-xs font-medium text-[#A3B3AC] transition-colors hover:border-[#2E8B57]/50 hover:text-[#F0F5F2] disabled:opacity-50"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', listQuery.isFetching && 'animate-spin')} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => markAllReadMutation.mutate()}
            disabled={unreadCount === 0 || markAllReadMutation.isPending}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 py-2 text-xs font-medium text-[#A3B3AC] transition-colors hover:border-[#2E8B57]/50 hover:text-[#4CAF7D] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            <span>Mark all read</span>
          </button>

          <Link
            href="/account/profile#notifications"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2E8B57]/45 bg-[#1F5C3A]/30 px-3 py-2 text-xs font-medium text-[#4CAF7D] transition-colors hover:bg-[#1F5C3A]/50"
          >
            <Settings2 className="h-3.5 w-3.5" />
            <span>Preferences</span>
          </Link>
        </div>
      </header>

      <section className="rounded-3xl border border-[#23302B] bg-[#131A17] p-4 sm:p-6">
        <div className="flex flex-col gap-3 border-b border-[#23302B] pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl border border-[#23302B] bg-[#0B0F0E] p-1">
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('all');
                  setPage(1);
                }}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                  statusFilter === 'all'
                    ? 'bg-[#1F5C3A] text-[#F0F5F2]'
                    : 'text-[#A3B3AC] hover:text-[#F0F5F2]',
                )}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('unread');
                  setPage(1);
                }}
                className={cn(
                  'rounded-lg px-3 py-1.5 text-xs font-medium transition-colors',
                  statusFilter === 'unread'
                    ? 'bg-[#1F5C3A] text-[#F0F5F2]'
                    : 'text-[#A3B3AC] hover:text-[#F0F5F2]',
                )}
              >
                Unread ({unreadCount})
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter notifications by category">
            {CATEGORY_FILTERS.map((category) => {
              const active = categoryFilter === category.value;
              return (
                <button
                  key={category.value}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(category.value);
                    setPage(1);
                  }}
                  aria-pressed={active}
                  className={cn(
                    'rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors',
                    active
                      ? 'border-[#2E8B57]/70 bg-[#1F5C3A]/45 text-[#4CAF7D]'
                      : 'border-[#23302B] bg-[#0B0F0E]/70 text-[#A3B3AC] hover:border-[#2E8B57]/40 hover:text-[#F0F5F2]',
                  )}
                >
                  {category.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4">
          {listQuery.isLoading ? (
            <div className="flex h-48 items-center justify-center">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#23302B] border-t-[#4CAF7D]" />
            </div>
          ) : listQuery.isError ? (
            <div className="rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-6 text-center text-xs text-[#EF4444]">
              Could not load notification history right now.
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#23302B] bg-[#0B0F0E]/50 px-6 py-14 text-center">
              <Bell className="mb-3 h-8 w-8 text-[#6E8078]" />
              <p className="text-sm font-semibold text-[#F0F5F2]">
                {statusFilter === 'unread'
                  ? 'No unread notifications matching this filter'
                  : 'No notifications found in this category'}
              </p>
              <p className="mt-1 text-xs text-[#6E8078]">
                Try switching categories or clearing the unread-only filter.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {items.map((item) => {
                const href = resolveNotificationHref(item.type, item.payload);
                const isUnread = !item.readAt;
                return (
                  <li
                    key={item.id}
                    className={cn(
                      'flex flex-col gap-3 rounded-2xl border p-4 transition-colors sm:flex-row sm:items-center sm:justify-between',
                      isUnread
                        ? 'border-[#2E8B57]/55 bg-[#1F5C3A]/20'
                        : 'border-[#23302B] bg-[#0B0F0E]/70',
                    )}
                  >
                    <Link
                      href={href}
                      onClick={() => handleNotificationSelect(item)}
                      className="flex min-w-0 flex-1 items-start gap-3"
                    >
                      <NotificationIconBadge type={item.type} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p
                            className={cn(
                              'text-sm leading-snug',
                              isUnread ? 'font-semibold text-[#F0F5F2]' : 'font-medium text-[#C5D1CC]',
                            )}
                          >
                            {item.title}
                          </p>
                          {isUnread && (
                            <span
                              aria-label="Unread"
                              className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#4CAF7D]"
                            />
                          )}
                        </div>
                        {item.body && (
                          <p className="mt-1 text-xs leading-relaxed text-[#A3B3AC]">{item.body}</p>
                        )}
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-[#6E8078]">
                          <span className="font-mono">{item.type}</span>
                          <span>{formatRelativeNotificationTime(item.createdAt)}</span>
                        </div>
                      </div>
                    </Link>

                    {isUnread && (
                      <button
                        type="button"
                        onClick={() => markReadMutation.mutate(item.id)}
                        disabled={markReadMutation.isPending}
                        className="inline-flex shrink-0 items-center gap-1.5 self-end rounded-xl border border-[#2E8B57]/40 bg-[#0B0F0E] px-3 py-1.5 text-xs font-medium text-[#4CAF7D] transition-colors hover:bg-[#1F5C3A]/40 sm:self-center"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Mark read</span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {totalPages > 1 && (
          <div className="mt-5 flex items-center justify-between border-t border-[#23302B] pt-4 text-xs text-[#A3B3AC]">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || listQuery.isFetching}
                className="inline-flex items-center gap-1 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 py-1.5 font-medium transition-colors hover:border-[#2E8B57]/50 hover:text-[#F0F5F2] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Previous</span>
              </button>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || listQuery.isFetching}
                className="inline-flex items-center gap-1 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 py-1.5 font-medium transition-colors hover:border-[#2E8B57]/50 hover:text-[#F0F5F2] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
