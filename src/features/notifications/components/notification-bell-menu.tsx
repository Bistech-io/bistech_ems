'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Bell,
  Building2,
  CheckCheck,
  CheckCircle2,
  CheckSquare,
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
  X,
  Utensils,
} from 'lucide-react';
import {
  BACKDROP_TRANSITION,
  DRAWER_RIGHT_ANIMATE,
  DRAWER_RIGHT_EXIT,
  DRAWER_RIGHT_INITIAL,
  SIDE_PANEL_TRANSITION,
  SMOOTH_EASE_IN_OUT,
} from '@/lib/ui/motion';
import { useRegisterRightDrawer, useSwipeRightToClose } from '@/lib/ui/right-drawer';
import { cn } from '@/lib/utils';
import {
  NOTIFICATION_PING_EVENT,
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
import type { NotificationItem } from '../types';

type InboxFilter = 'all' | 'unread';

const EMPTY_SUBSCRIBE = () => () => {};

function NotificationCategoryBadge({ type }: { type: string }) {
  if (type === 'task.cancelled' || type === 'task.overdue') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/15 text-[#EF4444]">
        <AlertCircle className="h-4 w-4" />
      </span>
    );
  }
  if (type === 'task.due_soon' || type.startsWith('attendance.')) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/15 text-[#F59E0B]">
        <Clock className="h-4 w-4" />
      </span>
    );
  }
  if (type === 'board.notice.pinned') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
        <Pin className="h-4 w-4" />
      </span>
    );
  }
  if (type === 'board.food_menu.announced') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/15 text-[#F59E0B]">
        <Utensils className="h-4 w-4" />
      </span>
    );
  }
  if (type.startsWith('board.') || type.startsWith('feedback.')) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#38BDF8]/35 bg-[#38BDF8]/15 text-[#38BDF8]">
        <StickyNote className="h-4 w-4" />
      </span>
    );
  }
  if (type === 'task.reviewed') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
        <CheckCircle2 className="h-4 w-4" />
      </span>
    );
  }
  if (type.startsWith('task.sub_task')) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
        <ListChecks className="h-4 w-4" />
      </span>
    );
  }
  if (type === 'task.commented') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#38BDF8]/35 bg-[#38BDF8]/15 text-[#38BDF8]">
        <MessageSquare className="h-4 w-4" />
      </span>
    );
  }
  if (type.startsWith('team.')) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/15 text-[#F59E0B]">
        <Users className="h-4 w-4" />
      </span>
    );
  }
  if (type.startsWith('auth.') || type === 'user.account_status_changed') {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/15 text-[#EF4444]">
        <ShieldAlert className="h-4 w-4" />
      </span>
    );
  }
  if (type.startsWith('rbac.')) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
        <ShieldCheck className="h-4 w-4" />
      </span>
    );
  }
  if (type.startsWith('department.')) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/15 text-[#F59E0B]">
        <Crown className="h-4 w-4" />
      </span>
    );
  }
  if (type.startsWith('organization.')) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#38BDF8]/35 bg-[#38BDF8]/15 text-[#38BDF8]">
        <Building2 className="h-4 w-4" />
      </span>
    );
  }
  if (type.startsWith('employee.')) {
    return (
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
        <UserCheck className="h-4 w-4" />
      </span>
    );
  }
  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
      <CheckSquare className="h-4 w-4" />
    </span>
  );
}

function NotificationBellIcon({
  hasBadge,
  className,
}: {
  hasBadge: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.95}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {hasBadge ? (
        <path d="M11.8 3.6A6 6 0 0 0 6 9.6v4.6c0 1-1.15 1.6-1.95 2.15-.45.32-.12 1.05.47 1.05h14.96c.59 0 .92-.73.47-1.05-.8-.55-1.95-1.15-1.95-2.15" />
      ) : (
        <path d="M18 9.6A6 6 0 0 0 6 9.6v4.6c0 1-1.15 1.6-1.95 2.15-.45.32-.12 1.05.47 1.05h14.96c.59 0 .92-.73.47-1.05-.8-.55-1.95-1.15-1.95-2.15V9.6Z" />
      )}
      <path d="M9.6 19.6a2.65 2.65 0 0 0 4.8 0" />
    </svg>
  );
}

export function NotificationBellMenu() {
  const isClient = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => true,
    () => false,
  );
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<InboxFilter>('all');
  const [limit, setLimit] = useState(20);
  const [pingCount, setPingCount] = useState(0);
  const [isJiggling, setIsJiggling] = useState(false);
  const suppressNextOpenPingRef = useRef(false);
  const jiggleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const unreadQuery = useUnreadNotificationCount();
  const listQuery = useNotificationsList({
    page: 1,
    limit,
    unreadOnly: filter === 'unread',
    enabled: open,
  });
  const markReadMutation = useMarkNotificationRead();
  const markAllReadMutation = useMarkAllNotificationsRead();

  const unreadCount = unreadQuery.data ?? listQuery.data?.meta.unreadCount ?? 0;
  const items = listQuery.data?.items ?? [];
  const total = listQuery.data?.meta.total ?? items.length;
  const hasMore = items.length < total;

  useRegisterRightDrawer(open, 400);
  const { x: drawerDragX, ...drawerSwipeHandlers } = useSwipeRightToClose(open, () =>
    setOpen(false),
  );

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePing = () => {
      if (suppressNextOpenPingRef.current) {
        suppressNextOpenPingRef.current = false;
        return;
      }
      setPingCount((prev) => prev + 1);
      setIsJiggling(true);
      if (jiggleTimerRef.current) {
        clearTimeout(jiggleTimerRef.current);
      }
      jiggleTimerRef.current = setTimeout(() => {
        setIsJiggling(false);
      }, 700);
    };
    window.addEventListener(NOTIFICATION_PING_EVENT, handlePing);
    return () => {
      window.removeEventListener(NOTIFICATION_PING_EVENT, handlePing);
      if (jiggleTimerRef.current) {
        clearTimeout(jiggleTimerRef.current);
      }
    };
  }, []);

  const badgeLabel = useMemo(() => {
    if (unreadCount <= 0) return null;
    return unreadCount > 99 ? '99+' : String(unreadCount);
  }, [unreadCount]);

  const handleOpenToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen) {
      suppressNextOpenPingRef.current = true;
      void unreadQuery.refetch().finally(() => {
        suppressNextOpenPingRef.current = false;
      });
    }
  };

  const handleNotificationSelect = (item: NotificationItem) => {
    if (!item.readAt) {
      markReadMutation.mutate(item.id);
    }
    dispatchNotificationDeepLink(item);
    setOpen(false);
  };

  const badgeLength = badgeLabel?.length ?? 0;

  return (
    <>
      <motion.button
        type="button"
        whileTap={{ scale: 0.88 }}
        onClick={handleOpenToggle}
        aria-label={
          unreadCount > 0 ? `Notifications (${unreadCount} unread)` : 'Notifications'
        }
        aria-expanded={open}
        title="Notifications"
        data-ping-count={pingCount}
        data-jiggling={isJiggling ? 'true' : 'false'}
        className={cn(
          'mobile-header-icon-btn relative flex h-8 items-center rounded-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D] md:h-9 md:rounded-[12px]',
          badgeLength >= 3
            ? 'justify-start pl-[5px] pr-[16px] md:pl-[6.5px] md:pr-[17px]'
            : badgeLength === 2
              ? 'justify-start pl-[5px] pr-[10px] md:pl-[6.5px] md:pr-[11px]'
              : 'w-8 justify-center md:w-9',
        )}
      >
        <motion.span
          animate={
            isJiggling
              ? { rotate: [0, -14, 14, -10, 10, -5, 4, 0] }
              : { rotate: 0 }
          }
          transition={{ duration: 0.65, ease: 'easeInOut' }}
          style={{ transformOrigin: '50% 18%' }}
          className="relative inline-flex h-[20px] w-[20px] shrink-0 items-center justify-center md:h-[21px] md:w-[21px]"
        >
          <NotificationBellIcon
            hasBadge={Boolean(badgeLabel)}
            className="h-[20px] w-[20px] md:h-[21px] md:w-[21px]"
          />
          <AnimatePresence initial={false}>
            {badgeLabel && (
              <motion.span
                key="notification-badge-pill"
                initial={{ opacity: 0, scaleX: 0.4, scaleY: 0.75 }}
                animate={{ opacity: 1, scaleX: 1, scaleY: 1 }}
                exit={{ opacity: 0, scaleX: 0.4, scaleY: 0.75 }}
                transition={{ duration: 0.22, ease: SMOOTH_EASE_IN_OUT }}
                style={{ originX: 0 }}
                data-testid="notification-unread-badge"
                className="notification-unread-badge pointer-events-none absolute -top-[2px] left-[11.5px] inline-flex h-[12px] min-w-[12px] items-center justify-center rounded-full px-[3.5px] text-[8.5px] leading-none font-bold tabular-nums whitespace-nowrap md:-top-[2px] md:left-[12px] md:h-[13px] md:min-w-[13px] md:px-[4px] md:text-[9px]"
              >
                {badgeLabel}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.span>
      </motion.button>

      {isClient &&
        createPortal(
          <AnimatePresence>
            {open && (
              <div className="fixed inset-0 z-[60] flex justify-end">
                <motion.div
                  aria-hidden="true"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={BACKDROP_TRANSITION}
                  onClick={() => setOpen(false)}
                  className="fixed inset-0 touch-none overscroll-none bg-black/55 backdrop-blur-[2px]"
                />

                <motion.aside
                  role="dialog"
                  aria-modal="true"
                  aria-label="Notifications inbox"
                  initial={DRAWER_RIGHT_INITIAL}
                  animate={DRAWER_RIGHT_ANIMATE}
                  exit={DRAWER_RIGHT_EXIT}
                  transition={SIDE_PANEL_TRANSITION}
                  style={{ x: drawerDragX }}
                  {...drawerSwipeHandlers}
                  className="relative z-10 flex h-full w-[calc(100%-3rem)] max-w-[400px] flex-col overscroll-contain rounded-l-[1.75rem] border-l border-[#23302B] bg-[#131A17] text-[#F0F5F2] shadow-2xl"
                >
                  {/* Drawer Header */}
                  <div className="flex items-center justify-between gap-2 border-b border-[#23302B] px-4 pt-[calc(0.9rem+env(safe-area-inset-top,0px))] pb-3.5 sm:px-5 sm:py-4">
                    <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D] sm:h-9 sm:w-9">
                        <Bell className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <h2 className="font-heading truncate text-[15px] font-bold text-[#F0F5F2] sm:text-base">
                          Notifications
                        </h2>
                        <p className="text-xs text-[#6E8078]">
                          {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => markAllReadMutation.mutate()}
                        disabled={unreadCount === 0 || markAllReadMutation.isPending}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#23302B] bg-[#131A17] px-2 py-1 text-[11px] font-medium whitespace-nowrap text-[#A3B3AC] transition-colors hover:border-[#2E8B57]/50 hover:text-[#4CAF7D] disabled:cursor-not-allowed disabled:opacity-45 sm:gap-1.5 sm:px-2.5 sm:py-1.5 sm:text-xs"
                      >
                        <CheckCheck className="h-3.5 w-3.5 shrink-0" />
                        <span>Mark all read</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setOpen(false)}
                        aria-label="Close notifications"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#23302B] bg-[#131A17] text-[#A3B3AC] transition-colors hover:text-[#F0F5F2]"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Filter Bar */}
                  <div className="flex items-center justify-between gap-2 border-b border-[#23302B]/80 px-4 py-2.5 sm:px-5">
                    <div className="inline-flex rounded-xl border border-[#23302B] bg-[#0B0F0E] p-0.5">
                      <button
                        type="button"
                        onClick={() => setFilter('all')}
                        className={cn(
                          'rounded-[10px] px-3 py-1 text-xs font-medium transition-colors',
                          filter === 'all'
                            ? 'bg-[#1F5C3A]/55 text-[#F0F5F2]'
                            : 'text-[#6E8078] hover:text-[#A3B3AC]',
                        )}
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() => setFilter('unread')}
                        className={cn(
                          'rounded-[10px] px-3 py-1 text-xs font-medium transition-colors',
                          filter === 'unread'
                            ? 'bg-[#1F5C3A]/55 text-[#F0F5F2]'
                            : 'text-[#6E8078] hover:text-[#A3B3AC]',
                        )}
                      >
                        Unread ({unreadCount})
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => void listQuery.refetch()}
                      disabled={listQuery.isFetching}
                      aria-label="Refresh notifications"
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-[#6E8078] transition-colors hover:text-[#4CAF7D] disabled:opacity-50"
                    >
                      <RefreshCw
                        className={cn('h-3.5 w-3.5', listQuery.isFetching && 'animate-spin')}
                      />
                      <span>Refresh</span>
                    </button>
                  </div>

                  {/* Notification List */}
                  <div className="flex-1 overflow-y-auto px-4 py-3">
                    {listQuery.isLoading ? (
                      <div className="flex h-40 items-center justify-center">
                        <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#23302B] border-t-[#4CAF7D]" />
                      </div>
                    ) : listQuery.isError ? (
                      <div className="rounded-2xl border border-[#EF4444]/30 bg-[#EF4444]/10 p-4 text-center text-xs text-[#EF4444]">
                        Could not load notifications right now.
                      </div>
                    ) : items.length === 0 ? (
                      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#23302B] bg-[#131A17]/60 px-6 py-12 text-center">
                        <Bell className="mb-2.5 h-7 w-7 text-[#6E8078]" />
                        <p className="text-sm font-semibold text-[#F0F5F2]">
                          {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
                        </p>
                        <p className="mt-1 text-xs text-[#6E8078]">
                          Task assignments, reviews, comments, and team updates appear here.
                        </p>
                      </div>
                    ) : (
                      <ul className="space-y-2">
                        {items.map((item) => {
                          const href = resolveNotificationHref(item.type, item.payload);
                          const isUnread = !item.readAt;
                          return (
                            <li key={item.id}>
                              <Link
                                href={href}
                                onClick={() => handleNotificationSelect(item)}
                                className={cn(
                                  'group flex items-start gap-3 rounded-2xl border px-3.5 py-3 transition-colors',
                                  isUnread
                                    ? 'border-[#2E8B57]/55 bg-[#1F5C3A]/20 hover:border-[#4CAF7D]/70 hover:bg-[#1F5C3A]/30'
                                    : 'border-[#23302B]/80 bg-[#0B0F0E]/70 hover:border-[#2E8B57]/35 hover:bg-[#1A2420]/70',
                                )}
                              >
                                <NotificationCategoryBadge type={item.type} />
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-start justify-between gap-2">
                                    <p
                                      className={cn(
                                        'text-xs leading-snug',
                                        isUnread
                                          ? 'font-semibold text-[#F0F5F2]'
                                          : 'font-medium text-[#C5D1CC]',
                                      )}
                                    >
                                      {item.title}
                                    </p>
                                    {isUnread && (
                                      <span
                                        aria-label="Unread"
                                        className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#4CAF7D]"
                                      />
                                    )}
                                  </div>
                                  {item.body && (
                                    <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-[#A3B3AC]">
                                      {item.body}
                                    </p>
                                  )}
                                  <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[#6E8078]">
                                    <span className="font-mono">{item.type}</span>
                                    <span>{formatRelativeNotificationTime(item.createdAt)}</span>
                                  </div>
                                </div>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    {hasMore && (
                      <div className="mt-3 flex justify-center">
                        <button
                          type="button"
                          onClick={() => setLimit((prev) => Math.min(50, prev + 20))}
                          className="rounded-xl border border-[#23302B] bg-[#131A17] px-4 py-2 text-xs font-medium text-[#A3B3AC] transition-colors hover:border-[#2E8B57]/50 hover:text-[#F0F5F2]"
                        >
                          Load more ({total - items.length} remaining)
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Drawer Footer */}
                  <div className="flex items-center justify-between gap-2 border-t border-[#23302B] bg-[#131A17]/80 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:py-3">
                    <Link
                      href="/notifications"
                      onClick={() => setOpen(false)}
                      className="text-xs font-medium text-[#4CAF7D] transition-colors hover:text-[#F0F5F2]"
                    >
                      View full history
                    </Link>
                    <Link
                      href="/account/profile#notifications"
                      onClick={() => setOpen(false)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 py-1.5 text-xs font-medium text-[#A3B3AC] transition-colors hover:border-[#2E8B57]/50 hover:text-[#F0F5F2]"
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      <span>Preferences</span>
                    </Link>
                  </div>
                </motion.aside>
              </div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}
