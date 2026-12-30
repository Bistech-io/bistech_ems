export type BoardKind = 'issue' | 'suggestion';

export type BoardCategory =
  | 'general'
  | 'attendance'
  | 'tasks'
  | 'system'
  | 'workplace'
  | 'food'
  | 'other';

export type BoardStatus = 'open' | 'in_review' | 'resolved' | 'closed';

export interface BoardAuthor {
  id: string;
  displayName: string;
  email: string;
}

export interface BoardPostItem {
  id: string;
  organizationId: string;
  isNotice: boolean;
  kind: BoardKind;
  category: BoardCategory;
  subject: string;
  body: string;
  status: BoardStatus;
  resolutionNote: string | null;
  pinExpiresAt: string | null;
  commentCount: number;
  submitter: BoardAuthor;
  handler: { id: string; displayName: string } | null;
  handledAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** First comments, oldest first, when requested with `commentsLimit`. */
  comments?: BoardCommentItem[];
}

export interface BoardCommentItem {
  id: string;
  feedbackId: string;
  body: string;
  author: BoardAuthor;
  createdAt: string;
  updatedAt: string;
}

export interface CreateBoardPostPayload {
  isNotice: boolean;
  kind: BoardKind;
  category: BoardCategory;
  subject: string;
  body: string;
  pinExpiresAt?: string | null;
}

export type NoticePinDurationPreset =
  | 'never'
  | '24h'
  | '3d'
  | '7d'
  | '14d'
  | '30d'
  | 'custom';

export const NOTICE_PIN_DURATION_OPTIONS: ReadonlyArray<{
  value: NoticePinDurationPreset;
  label: string;
  hours?: number;
}> = [
  { value: 'never', label: 'No expiry' },
  { value: '24h', label: '24 hours', hours: 24 },
  { value: '3d', label: '3 days', hours: 24 * 3 },
  { value: '7d', label: '7 days', hours: 24 * 7 },
  { value: '14d', label: '14 days', hours: 24 * 14 },
  { value: '30d', label: '30 days', hours: 24 * 30 },
  { value: 'custom', label: 'Custom' },
];

export function isNoticeExpired(post: Pick<BoardPostItem, 'isNotice' | 'pinExpiresAt'>, nowMs = Date.now()): boolean {
  if (!post.isNotice || !post.pinExpiresAt) return false;
  const expiryMs = new Date(post.pinExpiresAt).getTime();
  return !Number.isNaN(expiryMs) && expiryMs <= nowMs;
}

export function isFoodAnnouncement(post: Pick<BoardPostItem, 'isNotice' | 'category'>): boolean {
  return post.isNotice && post.category === 'food';
}

/** Food expires when its serving date ends. Returns null when the date is missing or invalid. */
export function getFoodExpiryIso(servingDate: string): string | null {
  const end = new Date(`${servingDate}T00:00:00`);
  if (Number.isNaN(end.getTime())) return null;
  end.setDate(end.getDate() + 1);
  return end.toISOString();
}

/** Serving date of a food announcement, as DD/MM/YYYY. */
export function formatFoodDate(post: Pick<BoardPostItem, 'pinExpiresAt' | 'createdAt'>): string {
  // Noon of the serving date, so readers in nearby time zones see the same day.
  const servedAt = post.pinExpiresAt
    ? new Date(new Date(post.pinExpiresAt).getTime() - 12 * 3_600_000)
    : new Date(post.createdAt);
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(servedAt);
}

export function formatNoticeTimeRemaining(iso: string, nowMs = Date.now()): string | null {
  const expiryMs = new Date(iso).getTime();
  if (Number.isNaN(expiryMs)) return null;
  const diffMs = expiryMs - nowMs;
  if (diffMs <= 0) return 'Expiring soon';

  const totalMinutes = Math.ceil(diffMs / 60_000);
  if (totalMinutes < 60) {
    return `Expires in ${totalMinutes}m`;
  }
  const totalHours = Math.ceil(diffMs / 3_600_000);
  if (totalHours < 24) {
    return `Expires in ${totalHours}h`;
  }
  const totalDays = Math.ceil(diffMs / 86_400_000);
  return `Expires in ${totalDays}d`;
}

export const BOARD_CATEGORY_LABELS: Record<BoardCategory, string> = {
  general: 'General',
  workplace: 'Workplace',
  food: 'Food',
  tasks: 'Tasks',
  attendance: 'Attendance',
  system: 'System',
  other: 'Other',
};

export interface StickyPalette {
  bg: string;
  border: string;
  tape: string;
  badgeBg: string;
  badgeText: string;
}

export const OPINION_STICKY_PALETTES: StickyPalette[] = [
  {
    bg: '#FEF3A8',
    border: '#E9D66B',
    tape: 'rgba(217, 119, 6, 0.25)',
    badgeBg: 'rgba(180, 83, 9, 0.14)',
    badgeText: '#92400E',
  },
  {
    bg: '#CFFAE0',
    border: '#98E8B9',
    tape: 'rgba(21, 128, 61, 0.22)',
    badgeBg: 'rgba(21, 128, 61, 0.14)',
    badgeText: '#166534',
  },
  {
    bg: '#D6EEFF',
    border: '#9AD2FA',
    tape: 'rgba(3, 105, 161, 0.22)',
    badgeBg: 'rgba(3, 105, 161, 0.14)',
    badgeText: '#075985',
  },
  {
    bg: '#FFE0E9',
    border: '#F7B5C8',
    tape: 'rgba(190, 24, 93, 0.2)',
    badgeBg: 'rgba(190, 24, 93, 0.13)',
    badgeText: '#9D174D',
  },
  {
    bg: '#EAE3FF',
    border: '#C8B8FA',
    tape: 'rgba(109, 40, 217, 0.2)',
    badgeBg: 'rgba(109, 40, 217, 0.13)',
    badgeText: '#5B21B6',
  },
];

export const MINI_STICKY_COLORS = [
  { bg: '#FFF0A6', border: '#E8D26A' },
  { bg: '#FFDCE7', border: '#F5B0C5' },
  { bg: '#D4F8E3', border: '#9AE4BA' },
  { bg: '#D8EEFF', border: '#9ECFF5' },
  { bg: '#ECE4FF', border: '#C9B7F7' },
];

export const PUSHPIN_COLORS = [
  { cap: '#DC2626', highlight: '#FCA5A5', ring: '#991B1B' }, // Classic Crimson
  { cap: '#2E8B57', highlight: '#86EFAC', ring: '#14532D' }, // BisTech Sea Green
  { cap: '#D97706', highlight: '#FDE68A', ring: '#92400E' }, // Warm Amber
  { cap: '#2563EB', highlight: '#93C5FD', ring: '#1E3A8A' }, // Cobalt Blue
];

export function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}
