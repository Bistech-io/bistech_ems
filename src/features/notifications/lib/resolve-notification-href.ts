import type { NotificationPayload } from '../types';

/**
 * Resolves a safe internal application route for a notification.
 * Prefers explicit internal `payload.href` (starting with `/`) and falls back by event type.
 */
export function resolveNotificationHref(
  type: string,
  payload?: NotificationPayload | null,
): string {
  const explicitHref = typeof payload?.href === 'string' ? payload.href.trim() : '';
  const safeExplicitHref =
    explicitHref.startsWith('/') && !explicitHref.startsWith('//') ? explicitHref : '';

  if (type === 'attendance.late_pattern') {
    const employeeId = typeof payload?.employeeId === 'string' ? payload.employeeId.trim() : '';
    if (
      employeeId &&
      (!safeExplicitHref || safeExplicitHref === '/attendance/employees')
    ) {
      const qs = new URLSearchParams({ employeeId });
      const workDate = typeof payload?.workDate === 'string' ? payload.workDate.trim() : '';
      if (workDate) qs.set('workDate', workDate);
      return `/attendance/employees?${qs.toString()}`;
    }
    return safeExplicitHref || '/attendance/employees';
  }

  if (safeExplicitHref) {
    return safeExplicitHref;
  }

  if (type.startsWith('task.')) {
    const taskId = typeof payload?.taskId === 'string' ? payload.taskId.trim() : '';
    return taskId ? `/tasks?taskId=${encodeURIComponent(taskId)}` : '/tasks';
  }

  if (type.startsWith('team.')) {
    return '/team';
  }

  if (type.startsWith('board.') || type.startsWith('feedback.')) {
    const feedbackId = typeof payload?.feedbackId === 'string' ? payload.feedbackId.trim() : '';
    return feedbackId ? `/board?postId=${encodeURIComponent(feedbackId)}` : '/board';
  }

  if (type === 'attendance.late_pattern') {
    const employeeId = typeof payload?.employeeId === 'string' ? payload.employeeId.trim() : '';
    return employeeId
      ? `/attendance/employees?employeeId=${encodeURIComponent(employeeId)}`
      : '/attendance/employees';
  }

  if (type.startsWith('attendance.') || type.startsWith('organization.')) {
    return '/attendance';
  }

  if (
    type.startsWith('employee.') ||
    type.startsWith('auth.') ||
    type === 'user.account_status_changed'
  ) {
    return '/account/profile';
  }

  if (type === 'department.head_assigned') {
    return '/team';
  }

  if (type.startsWith('rbac.') || type === 'department.head_removed') {
    return '/dashboard';
  }

  return '/dashboard';
}

export function formatRelativeNotificationTime(isoDate: string, now: Date = new Date()): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return '';

  const diffSeconds = Math.max(0, Math.floor((now.getTime() - parsed.getTime()) / 1000));
  if (diffSeconds < 60) return 'Just now';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;

  return parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function dispatchNotificationDeepLink(notification: {
  type: string;
  payload?: NotificationPayload | null;
}): void {
  if (typeof window === 'undefined') return;
  const { type, payload } = notification;
  if (type.startsWith('task.') && typeof payload?.taskId === 'string') {
    window.dispatchEvent(
      new CustomEvent('ems:open-task', { detail: { taskId: payload.taskId } }),
    );
  } else if (
    (type.startsWith('board.') || type.startsWith('feedback.')) &&
    typeof payload?.feedbackId === 'string'
  ) {
    window.dispatchEvent(
      new CustomEvent('ems:open-board-post', { detail: { postId: payload.feedbackId } }),
    );
  } else if (type === 'attendance.late_pattern' && typeof payload?.employeeId === 'string') {
    window.dispatchEvent(
      new CustomEvent('ems:open-employee-attendance', {
        detail: {
          employeeId: payload.employeeId,
          workDate: typeof payload.workDate === 'string' ? payload.workDate : undefined,
        },
      }),
    );
  }
}
