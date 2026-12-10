import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MobileAppHeader } from '@/components/layout/mobile-app-header';
import { RecentNotificationsCard } from '@/features/dashboard/components/recent-notifications-card';
import { NOTIFICATION_POLL_INTERVAL_MS } from '@/features/notifications/hooks';
import { resolveNotificationHref } from '@/features/notifications/lib/resolve-notification-href';
import { authHandlers, resetMockSessionState } from '@/mocks/handlers';
import { buildAuthMePayload } from '@/mocks/scenarios';
import { AuthProvider } from '@/providers/auth-provider';
import { QueryProvider } from '@/providers/query-provider';
import { ThemeProvider } from '@/providers/theme-provider';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
  }),
  usePathname: () => '/dashboard',
}));

const extraHandlers = [
  http.get('/api/v1/employees/me/profile', () =>
    HttpResponse.json({
      success: true,
      message: 'Profile retrieved',
      data: {
        designation: { id: 'desig-1', title: 'Senior Engineer' },
      },
      meta: null,
    }),
  ),
];

const server = setupServer(...extraHandlers, ...authHandlers);

const EMPLOYEE_SESSION = buildAuthMePayload(
  'employee',
  'Mehedi Alam',
  ['employee'],
  'mock-csrf-notif',
);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
beforeEach(() => resetMockSessionState());
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

describe('Phase 1 Notifications (P0)', () => {
  it('configures 30-second polling cadence and resolves deep-link routes safely', () => {
    expect(NOTIFICATION_POLL_INTERVAL_MS).toBe(30_000);
    expect(resolveNotificationHref('task.assigned', { taskId: 'abc-123' })).toBe(
      '/tasks?taskId=abc-123',
    );
    expect(resolveNotificationHref('task.cancelled', { href: '//evil.example.com' })).toBe(
      '/tasks',
    );
    expect(resolveNotificationHref('team.member.removed')).toBe('/team');
    expect(resolveNotificationHref('board.notice.pinned', { feedbackId: 'post-42' })).toBe(
      '/board?postId=post-42',
    );
    expect(resolveNotificationHref('attendance.late')).toBe('/attendance');
    expect(resolveNotificationHref('attendance.late_pattern')).toBe('/attendance/employees');
    expect(resolveNotificationHref('employee.welcome')).toBe('/account/profile');
    expect(resolveNotificationHref('auth.password_changed')).toBe('/account/profile');
    expect(resolveNotificationHref('user.account_status_changed')).toBe('/account/profile');
    expect(resolveNotificationHref('rbac.user_roles_updated')).toBe('/dashboard');
    expect(resolveNotificationHref('department.head_assigned')).toBe('/team');
    expect(resolveNotificationHref('department.head_removed')).toBe('/dashboard');
  });

  it('shows unread badge on topbar bell, opens inbox drawer, filters unread, marks read, and marks all read', async () => {
    const user = userEvent.setup();
    const readCalls: string[] = [];

    server.use(
      http.get('/api/v1/notifications/unread-count', () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: { unreadCount: Math.max(0, 2 - readCalls.length) },
          meta: null,
        }),
      ),
      http.get('/api/v1/notifications', ({ request }) => {
        const url = new URL(request.url);
        const unreadOnly = url.searchParams.get('unreadOnly') === 'true';
        const items = [
          {
            id: 'n-1',
            type: 'task.assigned',
            title: 'New task assigned: Security Audit',
            body: 'Priority: high',
            payload: { taskId: 'task-101', href: '/tasks?taskId=task-101' },
            readAt: readCalls.includes('n-1') ? '2026-12-10T10:00:00.000Z' : null,
            createdAt: '2026-12-10T09:50:00.000Z',
          },
          {
            id: 'n-2',
            type: 'team.member.removed',
            title: 'Removed from team: Ops Squad',
            body: 'Your membership in this team has ended',
            payload: { teamId: 'team-9', href: '/team' },
            readAt: readCalls.includes('n-2') ? '2026-12-10T10:00:00.000Z' : null,
            createdAt: '2026-12-10T09:40:00.000Z',
          },
          {
            id: 'n-3',
            type: 'task.reviewed',
            title: 'Submission approved: API Docs',
            body: 'Looks great',
            payload: { taskId: 'task-99', href: '/tasks?taskId=task-99' },
            readAt: '2026-12-09T12:00:00.000Z',
            createdAt: '2026-12-09T11:00:00.000Z',
          },
        ].filter((item) => (!unreadOnly ? true : !item.readAt));

        return HttpResponse.json({
          success: true,
          message: 'Notifications retrieved',
          data: items,
          meta: {
            page: 1,
            limit: 20,
            total: items.length,
            totalPages: 1,
            unreadCount: [ 'n-1', 'n-2' ].filter((id) => !readCalls.includes(id)).length,
          },
        });
      }),
      http.patch('/api/v1/notifications/:id/read', ({ params }) => {
        const id = String(params.id);
        readCalls.push(id);
        return HttpResponse.json({
          success: true,
          message: 'Marked read',
          data: { id, readAt: '2026-12-10T10:00:00.000Z' },
          meta: null,
        });
      }),
      http.post('/api/v1/notifications/read-all', () => {
        readCalls.push('n-1', 'n-2');
        return HttpResponse.json({
          success: true,
          message: 'All marked read',
          data: { updatedCount: 2 },
          meta: null,
        });
      }),
    );

    render(
      <ThemeProvider>
        <QueryProvider>
          <AuthProvider initialSession={EMPLOYEE_SESSION}>
            <MobileAppHeader />
          </AuthProvider>
        </QueryProvider>
      </ThemeProvider>,
    );

    const badge = await screen.findByTestId('notification-unread-badge');
    expect(badge).toHaveTextContent('2');

    await user.click(screen.getByRole('button', { name: /notifications/i }));

    expect(await screen.findByRole('dialog', { name: /notifications inbox/i })).toBeInTheDocument();
    expect(await screen.findByText('New task assigned: Security Audit')).toBeInTheDocument();
    expect(screen.getByText('Removed from team: Ops Squad')).toBeInTheDocument();
    expect(screen.getByText('Submission approved: API Docs')).toBeInTheDocument();

    // Filter to unread only
    await user.click(screen.getByRole('button', { name: /unread \(2\)/i }));
    await waitFor(() => {
      expect(screen.queryByText('Submission approved: API Docs')).not.toBeInTheDocument();
    });

    // Click Mark all read
    await user.click(screen.getByRole('button', { name: /mark all read/i }));
    await waitFor(() => {
      expect(screen.queryByTestId('notification-unread-badge')).not.toBeInTheDocument();
    });
  });

  it('renders RecentNotificationsCard items with deep links and marks read on click', async () => {
    const user = userEvent.setup();
    let markedId: string | null = null;

    server.use(
      http.patch('/api/v1/notifications/:id/read', ({ params }) => {
        markedId = String(params.id);
        return HttpResponse.json({
          success: true,
          message: 'Marked read',
          data: { id: markedId, readAt: '2026-12-10T10:05:00.000Z' },
          meta: null,
        });
      }),
    );

    render(
      <QueryProvider>
        <AuthProvider initialSession={EMPLOYEE_SESSION}>
          <RecentNotificationsCard
            notifications={[
              {
                id: 'dash-notif-1',
                type: 'task.cancelled',
                title: 'Task cancelled: Legacy Cleanup',
                body: 'Moved to Q1',
                payload: { taskId: 'task-555' },
                readAt: null,
                createdAt: '2026-12-10T09:00:00.000Z',
              },
            ]}
          />
        </AuthProvider>
      </QueryProvider>,
    );

    const link = screen.getByRole('link', { name: /task cancelled: legacy cleanup/i });
    expect(link).toHaveAttribute('href', '/tasks?taskId=task-555');

    await user.click(link);
    await waitFor(() => {
      expect(markedId).toBe('dash-notif-1');
    });
  });
});
