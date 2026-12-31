'use client';

import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ChevronRight,
  Clock,
  FileText,
  Loader2,
  MessageCircle,
  MessageSquarePlus,
  Pin,
  Search,
  Send,
  StickyNote,
  Utensils,
  X,
} from 'lucide-react';
import { RemoteWorkIcon } from '@/components/ui/remote-work-icon';
import { PinnedFoodMenu } from '@/features/food-menu/components/pinned-food-menu';
import type { FoodMenu } from '@/features/food-menu/types';
import { menuMatches, useFoodMenus } from '@/features/food-menu/use-food-menus';
import { FOOD_ANNOUNCER_ROLE_NAME, can, hasAnyRole } from '@/lib/auth/permissions';
import { useDeferredMount } from '@/lib/ui/use-deferred-mount';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import {
  createBoardComment,
  fetchBoardComments,
  fetchBoardPosts,
} from '../api';
import {
  BOARD_CATEGORY_LABELS,
  MINI_STICKY_COLORS,
  OPINION_STICKY_PALETTES,
  PUSHPIN_COLORS,
  formatNoticeTimeRemaining,
  hashString,
  isNoticeExpired,
  type BoardCommentItem,
  type BoardPostItem,
} from '../types';

const CreateBoardPostModal = dynamic(
  () => import('./create-board-post-modal').then((mod) => mod.CreateBoardPostModal),
  { ssr: false },
);
const BoardPostDetailModal = dynamic(
  () => import('./board-post-detail-modal').then((mod) => mod.BoardPostDetailModal),
  { ssr: false },
);

const FoodMenuComposer = dynamic(
  () =>
    import('@/features/food-menu/components/food-menu-composer').then(
      (mod) => mod.FoodMenuComposer,
    ),
  { ssr: false },
);

/** The board shows the menus of today and the next day. The Food tab shows later ones too. */
const MAX_MENUS_ON_BOARD = 2;

const EASE = [0.22, 1, 0.36, 1] as const;

function formatShortDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'B';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function BoardDashboard() {
  const { user, activeRole } = useAuth();

  const canPostNotice = useMemo(() => {
    if (
      activeRole === 'super_admin' ||
      activeRole === 'hr_manager' ||
      activeRole === 'dept_head'
    ) {
      return true;
    }
    return (
      hasAnyRole(user, ['super_admin', 'hr_manager', 'dept_head']) ||
      can(user, 'feedback.manage', 'org')
    );
  }, [user, activeRole]);

  const canAnnounceFood = hasAnyRole(user, [FOOD_ANNOUNCER_ROLE_NAME]);

  const canModerateAll = useMemo(
    () =>
      activeRole === 'super_admin' ||
      hasAnyRole(user, ['super_admin']) ||
      can(user, 'feedback.manage', 'org'),
    [user, activeRole],
  );

  const canDeleteCommentsAny = useMemo(
    () =>
      canModerateAll ||
      activeRole === 'hr_manager' ||
      hasAnyRole(user, ['hr_manager']),
    [canModerateAll, user, activeRole],
  );

  const [posts, setPosts] = useState<BoardPostItem[]>([]);
  const [commentsByPost, setCommentsByPost] = useState<Record<string, BoardCommentItem[]>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [filterTab, setFilterTab] = useState<'all' | 'food' | 'notices' | 'opinions'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [composerOpen, setComposerOpen] = useState(false);
  const [composerMode, setComposerMode] = useState<'notice' | 'opinion'>('opinion');
  const [foodComposerOpen, setFoodComposerOpen] = useState(false);
  const [editingFoodMenu, setEditingFoodMenu] = useState<FoodMenu | null>(null);
  const mountFoodComposer = useDeferredMount(foodComposerOpen);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const mountComposer = useDeferredMount(composerOpen);
  const mountPostDetail = useDeferredMount(selectedPostId !== null);

  // Quick inline mini sticky-note composer per card
  const [quickReplyPostId, setQuickReplyPostId] = useState<string | null>(null);
  const [quickReplyText, setQuickReplyText] = useState('');
  const [isSubmittingQuickReply, setIsSubmittingQuickReply] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetchBoardPosts({ limit: 50, commentsLimit: 20 })
      .then(async (items) => {
        if (cancelled) return;
        setPosts(items);
        if (typeof window !== 'undefined') {
          const postId = new URLSearchParams(window.location.search).get('postId');
          if (postId && items.some((item) => item.id === postId)) {
            setSelectedPostId(postId);
          }
        }

        // Comments arrive with the posts; an older backend omits them, so fetch those separately
        const commentEntries = await Promise.all(
          items.map(async (item) => {
            if (item.comments) return [item.id, item.comments] as const;
            try {
              const list = await fetchBoardComments(item.id, { limit: 20 });
              return [item.id, list] as const;
            } catch {
              return [item.id, [] as BoardCommentItem[]] as const;
            }
          }),
        );

        if (!cancelled) {
          setCommentsByPost(Object.fromEntries(commentEntries));
        }
      })
      .catch(() => {
        if (!cancelled) setPosts([]);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOpenBoardPost = (event: Event) => {
      const postId = (event as CustomEvent<{ postId?: string }>).detail?.postId;
      if (postId && posts.some((item) => item.id === postId)) {
        setSelectedPostId(postId);
      }
    };
    window.addEventListener('ems:open-board-post', handleOpenBoardPost);
    return () => window.removeEventListener('ems:open-board-post', handleOpenBoardPost);
  }, [posts]);

  // Tick every 30s so timed notices disappear live when their pin duration elapses
  useEffect(() => {
    const timer = setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => clearInterval(timer);
  }, []);

  const foodMenus = useFoodMenus(nowMs);

  const activePosts = useMemo(
    () => posts.filter((item) => !isNoticeExpired(item, nowMs)),
    [posts, nowMs],
  );

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activePosts.filter((item) => {
      if (filterTab === 'food') return false;
      if (filterTab === 'notices' && !item.isNotice) return false;
      if (filterTab === 'opinions' && item.isNotice) return false;
      if (!q) return true;
      return (
        item.subject.toLowerCase().includes(q) ||
        item.body.toLowerCase().includes(q) ||
        item.submitter.displayName.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [activePosts, filterTab, searchQuery]);

  const shownMenus = useMemo(() => {
    if (filterTab !== 'all' && filterTab !== 'food') return [];
    const q = searchQuery.trim().toLowerCase();
    const matching = foodMenus.menus.filter((menu) => menuMatches(menu, q));
    return filterTab === 'food' ? matching : matching.slice(0, MAX_MENUS_ON_BOARD);
  }, [foodMenus.menus, filterTab, searchQuery]);

  const noticePosts = useMemo(
    () => filteredPosts.filter((p) => p.isNotice),
    [filteredPosts],
  );

  const opinionPosts = useMemo(
    () => filteredPosts.filter((p) => !p.isNotice),
    [filteredPosts],
  );

  const counts = useMemo(() => {
    const notices = activePosts.filter((p) => p.isNotice).length;
    const opinions = activePosts.length - notices;
    const food = foodMenus.menus.length;
    return { total: activePosts.length + food, food, notices, opinions };
  }, [activePosts, foodMenus.menus]);

  const selectedPost = useMemo(
    () => (selectedPostId ? activePosts.find((p) => p.id === selectedPostId) ?? null : null),
    [activePosts, selectedPostId],
  );

  function openComposer(mode: 'notice' | 'opinion') {
    setComposerMode(mode);
    setComposerOpen(true);
  }

  function openFoodComposer(menu: FoodMenu | null) {
    setEditingFoodMenu(menu);
    setFoodComposerOpen(true);
  }

  function handlePostCreated(created: BoardPostItem) {
    setPosts((prev) => {
      const next = [created, ...prev];
      return next.sort((a, b) => {
        if (a.isNotice !== b.isNotice) return a.isNotice ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
    });
    setCommentsByPost((prev) => ({ ...prev, [created.id]: [] }));
  }

  function handleCommentAdded(postId: string, comment: BoardCommentItem) {
    setCommentsByPost((prev) => ({
      ...prev,
      [postId]: [...(prev[postId] ?? []), comment],
    }));
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId ? { ...p, commentCount: p.commentCount + 1 } : p,
      ),
    );
  }

  function handleCommentUpdated(postId: string, updated: BoardCommentItem) {
    setCommentsByPost((prev) => ({
      ...prev,
      [postId]: (prev[postId] ?? []).map((c) => (c.id === updated.id ? updated : c)),
    }));
  }

  function handleCommentDeleted(postId: string, commentId: string) {
    setCommentsByPost((prev) => ({
      ...prev,
      [postId]: (prev[postId] ?? []).filter((c) => c.id !== commentId),
    }));
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? { ...p, commentCount: Math.max(0, p.commentCount - 1) }
          : p,
      ),
    );
  }

  function handlePostDeleted(postId: string) {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    setSelectedPostId((prev) => (prev === postId ? null : prev));
  }

  async function handleQuickReplySubmit(e: FormEvent, postId: string) {
    e.preventDefault();
    const trimmed = quickReplyText.trim();
    if (!trimmed || isSubmittingQuickReply) return;

    setIsSubmittingQuickReply(true);
    try {
      const created = await createBoardComment(postId, trimmed);
      handleCommentAdded(postId, created);
      setQuickReplyText('');
      setQuickReplyPostId(null);
    } finally {
      setIsSubmittingQuickReply(false);
    }
  }

  function renderAttachedComments(post: BoardPostItem, hash: number, compact = false) {
    const attachedComments = commentsByPost[post.id] ?? [];
    const visibleMiniNotes = attachedComments.slice(compact ? -1 : -2);
    const hiddenCount = Math.max(
      0,
      Math.max(attachedComments.length, post.commentCount) - visibleMiniNotes.length,
    );
    const isQuickReplying = quickReplyPostId === post.id;

    if (visibleMiniNotes.length === 0 && hiddenCount === 0 && !isQuickReplying) {
      return null;
    }

    return (
      <div className="-mt-1.5 flex flex-col gap-2 px-1 pt-0.5 sm:-mt-2 sm:px-2">
        {visibleMiniNotes.length > 0 && (
          <div className={cn('grid gap-2', compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2')}>
            {visibleMiniNotes.map((comment, idx) => {
              const miniColor =
                MINI_STICKY_COLORS[(hash + idx + 1) % MINI_STICKY_COLORS.length];
              const miniTilt = idx % 2 === 0 ? '-1.5deg' : '1.4deg';
              return (
                <button
                  key={comment.id}
                  type="button"
                  onClick={() => setSelectedPostId(post.id)}
                  style={{
                    backgroundColor: miniColor.bg,
                    borderColor: miniColor.border,
                    transform: `rotate(${miniTilt})`,
                  }}
                  className="board-mini-sticky board-tilt-card relative rounded-[4px] border p-2.5 text-left transition-transform duration-150 hover:z-10 hover:scale-[1.02] sm:rounded-[2px]"
                >
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 left-1/2 h-2.5 w-8 -translate-x-1/2 rounded-[1px] bg-black/15"
                  />
                  <p className="line-clamp-2 break-words text-[12.5px] leading-snug text-[#23201b]">
                    {comment.body}
                  </p>
                  <p className="mt-1.5 truncate text-[11px] font-semibold text-[#534d42]">
                    — {comment.author.displayName}
                  </p>
                </button>
              );
            })}
          </div>
        )}

        {hiddenCount > 0 && (
          <button
            type="button"
            onClick={() => setSelectedPostId(post.id)}
            className="self-end rounded-lg border border-[#23302B] bg-[#131A17]/90 px-3 py-1.5 text-[11.5px] font-semibold text-[#A3B3AC] transition-colors hover:border-[#2E8B57]/60 hover:text-[#F0F5F2]"
          >
            +{hiddenCount} more attached {hiddenCount === 1 ? 'note' : 'notes'}
          </button>
        )}

        {isQuickReplying && (
          <form
            onSubmit={(e) => handleQuickReplySubmit(e, post.id)}
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: '#FFF3B0',
              borderColor: '#E8D26A',
            }}
            className="board-mini-sticky relative rounded-[4px] border p-2.5 sm:rounded-[2px]"
          >
            <span
              aria-hidden="true"
              className="absolute -top-1.5 left-1/2 h-2.5 w-10 -translate-x-1/2 rounded-[1px] bg-black/15"
            />
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                autoFocus
                value={quickReplyText}
                onChange={(e) => setQuickReplyText(e.target.value)}
                placeholder="Write a quick sticky note..."
                aria-label="Quick sticky note reply"
                className="h-9 min-w-0 flex-1 rounded-md bg-white/85 px-2.5 text-[13px] text-[#23201b] placeholder-[#6B6456] focus:outline-none sm:h-8 sm:text-[12.5px]"
              />
              <button
                type="button"
                onClick={() => {
                  setQuickReplyPostId(null);
                  setQuickReplyText('');
                }}
                aria-label="Cancel quick reply"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-black/8 text-[#534d42] transition-colors hover:bg-black/15 sm:h-8 sm:w-8"
              >
                <X className="h-3.5 w-3.5" />
              </button>
              <button
                type="submit"
                disabled={isSubmittingQuickReply || !quickReplyText.trim()}
                aria-label="Post quick sticky note"
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1 rounded-md bg-[#2E8B57] px-3 text-[12px] font-semibold text-white hover:bg-[#349960] disabled:opacity-50 sm:h-8 sm:px-2.5"
              >
                {isSubmittingQuickReply ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: EASE }}
      className="space-y-5"
    >
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-[#23302B] pb-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:pb-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D] sm:h-11 sm:w-11">
            <Pin className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h1 className="font-heading text-2xl font-bold tracking-[-0.02em] text-[#F0F5F2] md:text-3xl">
              Public Board
            </h1>
            <p className="mt-0.5 text-xs text-[#A3B3AC]">
              Public notices &amp; team opinion sticky notes — attach small notes to reply.
            </p>
          </div>
        </div>

        <div
          className={cn(
            'grid w-full gap-2 sm:flex sm:w-auto sm:items-center sm:gap-2.5',
            canPostNotice || canAnnounceFood ? 'grid-cols-2' : 'grid-cols-1',
          )}
        >
          {canAnnounceFood && (
            <button
              type="button"
              onClick={() => openFoodComposer(null)}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#F59E0B]/40 bg-[#F59E0B]/15 px-3.5 text-xs font-semibold text-[#F0F5F2] transition-colors hover:bg-[#F59E0B]/25 sm:px-4"
            >
              <Utensils className="h-4 w-4 shrink-0 text-[#FBBF24]" />
              <span className="truncate">Announce Food</span>
            </button>
          )}

          <Link
            href="/remote-workspace"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#23302B] bg-[#131A17] px-3.5 text-xs font-semibold text-[#A3B3AC] transition-colors hover:border-[#2E8B57]/60 hover:text-[#F0F5F2] sm:px-4"
          >
            <RemoteWorkIcon className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
            <span className="truncate">Remote Workspace</span>
          </Link>

          <button
            type="button"
            onClick={() => openComposer('opinion')}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#23302B] bg-[#1A2420] px-3.5 text-xs font-semibold text-[#F0F5F2] transition-colors hover:border-[#2E8B57]/60 hover:bg-[#1F5C3A]/30 sm:px-4"
          >
            <StickyNote className="h-4 w-4 shrink-0 text-[#FBBF24]" />
            <span className="truncate">Stick an Opinion</span>
          </button>

          {canPostNotice && (
            <button
              type="button"
              onClick={() => openComposer('notice')}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-[#2E8B57] px-3.5 text-xs font-semibold text-[#F0F5F2] shadow-sm transition-colors hover:bg-[#349960] sm:px-4"
            >
              <Pin className="h-4 w-4 shrink-0" />
              <span className="truncate">Pin a Notice</span>
            </button>
          )}
        </div>
      </header>

      {/* Toolbar: Filters & Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="grid w-full grid-cols-[repeat(4,auto)] items-center gap-1 rounded-xl border border-[#23302B] bg-[#131A17] p-1 sm:inline-flex sm:w-auto">
          <button
            type="button"
            onClick={() => setFilterTab('all')}
            className={cn(
              'flex items-center justify-center rounded-lg px-1.5 py-2 text-xs font-medium transition-colors sm:px-3 sm:py-1.5',
              filterTab === 'all'
                ? 'bg-[#2E8B57] text-[#F0F5F2]'
                : 'text-[#A3B3AC] hover:text-[#F0F5F2]',
            )}
          >
            <span className="truncate">{isLoading ? 'All' : `All (${counts.total})`}</span>
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('food')}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-xs font-medium transition-colors sm:px-3 sm:py-1.5',
              filterTab === 'food'
                ? 'bg-[#2E8B57] text-[#F0F5F2]'
                : 'text-[#A3B3AC] hover:text-[#F0F5F2]',
            )}
          >
            <Utensils className="hidden h-3.5 w-3.5 shrink-0 sm:inline" />
            <span className="truncate">{isLoading ? 'Food' : `Food (${counts.food})`}</span>
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('notices')}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-xs font-medium transition-colors sm:px-3 sm:py-1.5',
              filterTab === 'notices'
                ? 'bg-[#2E8B57] text-[#F0F5F2]'
                : 'text-[#A3B3AC] hover:text-[#F0F5F2]',
            )}
          >
            <FileText className="hidden h-3.5 w-3.5 shrink-0 sm:inline" />
            <span className="truncate">{isLoading ? 'Notices' : `Notices (${counts.notices})`}</span>
          </button>
          <button
            type="button"
            onClick={() => setFilterTab('opinions')}
            className={cn(
              'inline-flex items-center justify-center gap-1.5 rounded-lg px-1.5 py-2 text-xs font-medium transition-colors sm:px-3 sm:py-1.5',
              filterTab === 'opinions'
                ? 'bg-[#2E8B57] text-[#F0F5F2]'
                : 'text-[#A3B3AC] hover:text-[#F0F5F2]',
            )}
          >
            <StickyNote className="hidden h-3.5 w-3.5 shrink-0 sm:inline" />
            <span className="truncate">{isLoading ? 'Opinions' : `Opinions (${counts.opinions})`}</span>
          </button>
        </div>

        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6E8078]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search notices or sticky notes..."
            aria-label="Search board"
            className="h-10 w-full rounded-xl border border-[#23302B] bg-[#131A17] pl-9 pr-3 text-xs text-[#F0F5F2] placeholder-[#6E8078] focus:border-[#4CAF7D] focus:outline-none sm:h-9"
          />
        </div>
      </div>

      {/* Real-Life Framed Corkboard Canvas */}
      <section className="board-cork-frame">
        <div className="board-cork-surface min-h-[420px] p-3 sm:min-h-[540px] sm:p-6 md:p-8">
          {isLoading ? (
            <div className="grid gap-5 sm:grid-cols-2 sm:gap-7 xl:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((idx) => (
                <div
                  key={idx}
                  className="h-52 animate-pulse rounded-lg bg-white/10 sm:h-56"
                />
              ))}
            </div>
          ) : filteredPosts.length === 0 && shownMenus.length === 0 ? (
            <div className="flex min-h-[360px] flex-col items-center justify-center text-center sm:min-h-[420px]">
              <div className="board-notice-paper board-tilt-card relative max-w-sm rotate-[-1deg] rounded-lg border border-[#E5DEC9] px-5 py-7 sm:px-7 sm:py-8">
                <span
                  aria-hidden="true"
                  className="absolute left-1/2 top-2.5 h-4 w-4 -translate-x-1/2 rounded-full bg-[#DC2626] shadow-md"
                />
                <h2 className="paper-ink mt-2 font-heading text-base font-bold">
                  The Board is Clear!
                </h2>
                <p className="paper-ink-muted mt-1.5 text-xs leading-relaxed">
                  {filterTab === 'food' && counts.food === 0
                    ? 'No food menu is announced yet. It appears here as soon as it is.'
                    : counts.total === 0
                      ? 'Be the first to pin a notice or stick an opinion note for everyone at BisTech.'
                      : 'No pinned notices or sticky notes match your current filter.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-8 sm:space-y-12">
              {/* SECTION 1: BIG PINNED NOTICES, THEN THE FOOD MENUS IN THE SAME GRID */}
              {noticePosts.length + shownMenus.length > 0 && (
                <div className="grid items-start gap-6 sm:gap-8 lg:grid-cols-2">
                  {noticePosts.map((post) => {
                    const hash = hashString(post.id);
                    const tiltDeg = ((hash % 3) - 1) * 0.45;
                    const pinColor = PUSHPIN_COLORS[hash % PUSHPIN_COLORS.length];
                    const isQuickReplying = quickReplyPostId === post.id;
                    const totalComments = Math.max(
                      commentsByPost[post.id]?.length ?? 0,
                      post.commentCount,
                    );
                    const isExpandable =
                      post.body.length > 180 || post.body.split('\n').length > 4;

                    return (
                      <article
                        key={post.id}
                        className="board-tilt-card group relative flex flex-col"
                        style={{ transform: `rotate(${tiltDeg}deg)` }}
                      >
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedPostId(post.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedPostId(post.id);
                            }
                          }}
                          className="board-notice-paper relative min-h-[185px] cursor-pointer overflow-hidden rounded-[8px] border border-[#E5DEC9] px-4 pb-4 pt-9 transition-transform duration-200 active:scale-[0.99] sm:min-h-[235px] sm:rounded-[6px] sm:px-7 sm:pb-6 sm:pt-10 sm:hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
                        >
                          {/* 3D Pushpin */}
                          <span
                            aria-hidden="true"
                            className="absolute left-1/2 top-2.5 z-10 flex h-5 w-5 -translate-x-1/2 items-center justify-center rounded-full shadow-[0_5px_8px_rgba(0,0,0,0.42)] sm:top-3"
                            style={{
                              background: `radial-gradient(circle at 35% 30%, ${pinColor.highlight}, ${pinColor.cap} 65%, ${pinColor.ring})`,
                            }}
                          />

                          {/* Notice Header Row — clean wrap-safe mobile layout */}
                          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 border-b border-[#E5DEC9] pb-2.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#DC2626]/20 bg-[#DC2626]/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#B91C1C]">
                                <span
                                  aria-hidden="true"
                                  className="h-1.5 w-1.5 rounded-full bg-[#DC2626]"
                                />
                                Official Notice
                              </span>
                              {post.pinExpiresAt && (
                                <span
                                  title={`Auto-removes ${formatShortDate(post.pinExpiresAt)}`}
                                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-[#B45309]/25 bg-[#FEF3C7]/85 px-2 py-0.5 text-[11px] font-medium text-[#92400E]"
                                >
                                  <Clock className="h-3 w-3 shrink-0" />
                                  {formatNoticeTimeRemaining(post.pinExpiresAt, nowMs)}
                                </span>
                              )}
                            </div>
                            <span className="paper-ink-muted inline-flex items-center whitespace-nowrap rounded-full bg-[#EFE9D8]/85 px-2.5 py-0.5 text-[11.5px] font-medium sm:text-xs">
                              {BOARD_CATEGORY_LABELS[post.category]} · {formatShortDate(post.createdAt)}
                            </span>
                          </div>

                          {/* Notice Headline & Body */}
                          <h3 className="paper-ink mt-3.5 break-words font-heading text-[17px] font-bold leading-snug sm:mt-4 sm:text-xl">
                            {post.subject}
                          </h3>
                          <p className="paper-ink mt-2.5 line-clamp-5 break-words whitespace-pre-wrap text-[13.5px] leading-relaxed sm:mt-3 sm:line-clamp-6 sm:text-sm">
                            {post.body}
                          </p>

                          {isExpandable && (
                            <span className="mt-2 inline-flex items-center gap-0.5 text-[12px] font-semibold text-[#1F5C3A]">
                              Read full notice
                              <ChevronRight className="h-3.5 w-3.5" />
                            </span>
                          )}

                          {/* Notice Footer — wrap-safe, touch-friendly */}
                          <div className="paper-ink-muted mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-dashed border-[#D6CEB8] pt-3 text-xs sm:mt-6">
                            <div className="flex min-w-0 items-center gap-2">
                              <span
                                aria-hidden="true"
                                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1F5C3A]/12 text-[11px] font-semibold text-[#1F5C3A]"
                              >
                                {getInitials(post.submitter.displayName)}
                              </span>
                              <span className="truncate font-medium">
                                Pinned by{' '}
                                <strong className="paper-ink">{post.submitter.displayName}</strong>
                              </span>
                            </div>

                            <div className="flex shrink-0 items-center gap-1.5">
                              {totalComments > 0 && (
                                <span
                                  aria-label={`${totalComments} attached ${totalComments === 1 ? 'note' : 'notes'}`}
                                  className="paper-ink-muted inline-flex h-[34px] items-center gap-1 rounded-lg bg-black/[0.04] px-2 text-[12px] font-medium"
                                >
                                  <MessageCircle className="h-3.5 w-3.5" />
                                  <span>{totalComments}</span>
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setQuickReplyPostId(isQuickReplying ? null : post.id);
                                  setQuickReplyText('');
                                }}
                                className="inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-lg bg-[#1F5C3A]/10 px-3 text-[12px] font-semibold text-[#1F5C3A] transition-colors hover:bg-[#1F5C3A]/18"
                              >
                                <MessageSquarePlus className="h-3.5 w-3.5" />
                                Stick reply
                              </button>
                            </div>
                          </div>
                        </div>

                        {renderAttachedComments(post, hash, false)}
                      </article>
                    );
                  })}

                  {foodMenus.today &&
                    shownMenus.map((menu) => (
                      <PinnedFoodMenu
                        key={menu.id}
                        menu={menu}
                        today={foodMenus.today!}
                        onEdit={canAnnounceFood ? openFoodComposer : undefined}
                        onRemove={canAnnounceFood || canModerateAll ? foodMenus.remove : undefined}
                      />
                    ))}
                </div>
              )}

              {/* SECTION 2: SMALL SQUARE-ISH OPINION STICKY NOTES */}
              {opinionPosts.length > 0 && (
                <div className="grid items-start gap-x-4 gap-y-6 sm:grid-cols-2 sm:gap-x-5 sm:gap-y-8 md:grid-cols-3 xl:grid-cols-4">
                  {opinionPosts.map((post) => {
                    const hash = hashString(post.id);
                    const tiltDeg = ((hash % 5) - 2) * 0.75;
                    const stickyPalette =
                      OPINION_STICKY_PALETTES[hash % OPINION_STICKY_PALETTES.length];
                    const isQuickReplying = quickReplyPostId === post.id;

                    return (
                      <article
                        key={post.id}
                        className="board-tilt-card group relative flex flex-col"
                        style={{ transform: `rotate(${tiltDeg}deg)` }}
                      >
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => setSelectedPostId(post.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedPostId(post.id);
                            }
                          }}
                          style={{
                            backgroundColor: stickyPalette.bg,
                            borderColor: stickyPalette.border,
                          }}
                          className="board-sticky-note relative flex cursor-pointer flex-col justify-between rounded-[4px] border p-4 pt-5 transition-transform duration-200 sm:rounded-[2px] sm:hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
                        >
                          {/* Translucent Adhesive Tape Strip */}
                          <span
                            aria-hidden="true"
                            className="absolute -top-2 left-1/2 h-4 w-14 -translate-x-1/2 rounded-[2px]"
                            style={{ backgroundColor: stickyPalette.tape }}
                          />

                          <div>
                            <div className="flex items-center justify-between gap-1.5">
                              <span
                                className="rounded px-1.5 py-0.5 text-[11px] font-bold uppercase tracking-wider"
                                style={{
                                  backgroundColor: stickyPalette.badgeBg,
                                  color: stickyPalette.badgeText,
                                }}
                              >
                                {post.kind === 'issue' ? 'Issue' : 'Opinion'}
                              </span>
                              <span className="sticky-ink-muted text-[11.5px] font-medium">
                                {formatShortDate(post.createdAt)}
                              </span>
                            </div>

                            <h3 className="sticky-ink mt-2.5 line-clamp-2 break-words font-heading text-sm font-bold leading-snug">
                              {post.subject}
                            </h3>
                            <p className="sticky-ink mt-1.5 line-clamp-4 break-words whitespace-pre-wrap text-xs leading-relaxed">
                              {post.body}
                            </p>
                          </div>

                          <div className="sticky-ink-muted mt-3 flex items-center justify-between gap-1.5 border-t border-black/10 pt-2 text-[11.5px]">
                            <span className="truncate font-medium">
                              — <strong className="sticky-ink">{post.submitter.displayName}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setQuickReplyPostId(isQuickReplying ? null : post.id);
                                setQuickReplyText('');
                              }}
                              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-md bg-black/8 px-2 text-[11.5px] font-semibold text-[#23201b] transition-colors hover:bg-black/15 sm:h-7 sm:px-1.5"
                            >
                              <MessageSquarePlus className="h-3 w-3" />
                              Reply
                            </button>
                          </div>
                        </div>

                        {renderAttachedComments(post, hash, true)}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Create Notice / Opinion Composer Modal */}
      {mountComposer && (
        <CreateBoardPostModal
          open={composerOpen}
          initialMode={composerMode}
          canPostNotice={canPostNotice}
          onClose={() => setComposerOpen(false)}
          onPostCreated={handlePostCreated}
        />
      )}

      {canAnnounceFood && mountFoodComposer && (
        <FoodMenuComposer
          open={foodComposerOpen}
          menus={foodMenus.menus}
          today={foodMenus.today}
          editingMenu={editingFoodMenu}
          onClose={() => setFoodComposerOpen(false)}
          onSaved={foodMenus.refresh}
          onConflict={foodMenus.refresh}
        />
      )}

      {/* Focused Detail Drawer with All Attached Mini Sticky Notes */}
      {mountPostDetail && (
        <BoardPostDetailModal
          post={selectedPost}
          comments={selectedPost ? (commentsByPost[selectedPost.id] ?? []) : []}
          currentUserId={user?.userId}
          canModerateAll={canModerateAll}
          canDeleteCommentsAny={canDeleteCommentsAny}
          onClose={() => {
            setSelectedPostId(null);
            if (typeof window !== 'undefined' && window.location.search.includes('postId=')) {
              const url = new URL(window.location.href);
              url.searchParams.delete('postId');
              window.history.replaceState(null, '', url.pathname + url.search);
            }
          }}
          onCommentAdded={handleCommentAdded}
          onCommentUpdated={handleCommentUpdated}
          onCommentDeleted={handleCommentDeleted}
          onPostDeleted={handlePostDeleted}
        />
      )}
    </motion.div>
  );
}
