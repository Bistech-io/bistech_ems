import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { MobileAppHeader } from '@/components/layout/mobile-app-header';
import { RecentNotificationsCard } from '@/features/dashboard/components/recent-notifications-card';
import { NotificationPreferencesCard } from '@/features/notifications/components/notification-preferences-card';
import { NotificationsCenterPage } from '@/features/notifications/components/notifications-center-page';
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
    expect(resolveNotificationHref('attendance.missed_checkout')).toBe('/attendance');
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
            unreadCount: ['n-1', 'n-2'].filter((id) => !readCalls.includes(id)).length,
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

    const inboxDialog = await screen.findByRole('dialog', { name: /notifications inbox/i });
    expect(inboxDialog).toBeInTheDocument();
    expect(inboxDialog.closest('header')).toBeNull();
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

describe('Phase 4 Notifications (P3)', () => {
  it('resolves organization and sub-task deep-link routes safely', () => {
    expect(resolveNotificationHref('task.sub_task_added', { taskId: 'task-9' })).toBe(
      '/tasks?taskId=task-9',
    );
    expect(resolveNotificationHref('task.sub_tasks_completed', { taskId: 'task-9' })).toBe(
      '/tasks?taskId=task-9',
    );
    expect(resolveNotificationHref('organization.settings_updated')).toBe('/attendance');
    expect(resolveNotificationHref('organization.holiday_upcoming')).toBe('/attendance');
  });

  it('shows drawer footer links to full history and notification preferences', async () => {
    const user = userEvent.setup();

    render(
      <ThemeProvider>
        <QueryProvider>
          <AuthProvider initialSession={EMPLOYEE_SESSION}>
            <MobileAppHeader />
          </AuthProvider>
        </QueryProvider>
      </ThemeProvider>,
    );

    await user.click(await screen.findByRole('button', { name: /notifications/i }));

    const historyLink = await screen.findByRole('link', { name: /view full history/i });
    const prefsLink = await screen.findByRole('link', { name: /preferences/i });

    expect(historyLink).toHaveAttribute('href', '/notifications');
    expect(prefsLink).toHaveAttribute('href', '/account/profile#notifications');
  });

  it('filters notification history by category and supports pagination in NotificationsCenterPage', async () => {
    const user = userEvent.setup();
    const seenRequests: Array<{ category: string | null; page: string | null }> = [];

    server.use(
      http.get('/api/v1/notifications', ({ request }) => {
        const url = new URL(request.url);
        const category = url.searchParams.get('category');
        const page = Number(url.searchParams.get('page') ?? 1) || 1;
        seenRequests.push({ category, page: String(page) });

        if (category === 'organization') {
          return HttpResponse.json({
            success: true,
            message: 'Notifications retrieved',
            data: [
              {
                id: 'org-1',
                type: 'organization.holiday_upcoming',
                title: 'Upcoming holiday: Victory Day',
                body: 'Office closed on Dec 16',
                payload: { href: '/attendance' },
                readAt: null,
                createdAt: '2026-12-10T09:00:00.000Z',
              },
            ],
            meta: {
              page: 1,
              limit: 20,
              total: 1,
              totalPages: 1,
              unreadCount: 2,
            },
          });
        }

        return HttpResponse.json({
          success: true,
          message: 'Notifications retrieved',
          data: [
            page === 2
              ? {
                id: 'task-page-2',
                type: 'task.sub_tasks_completed',
                title: 'All sub-tasks completed: API Migration',
                body: '5/5 sub-tasks complete',
                payload: { taskId: 'task-page-2' },
                readAt: null,
                createdAt: '2026-12-10T08:30:00.000Z',
              }
              : {
                id: 'task-page-1',
                type: 'task.sub_task_added',
                title: 'New sub-task added: Write smoke test',
                body: 'Assigned by lead',
                payload: { taskId: 'task-page-1' },
                readAt: null,
                createdAt: '2026-12-10T09:30:00.000Z',
              },
          ],
          meta: {
            page,
            limit: 20,
            total: 25,
            totalPages: 2,
            unreadCount: 2,
          },
        });
      }),
    );

    render(
      <QueryProvider>
        <AuthProvider initialSession={EMPLOYEE_SESSION}>
          <NotificationsCenterPage />
        </AuthProvider>
      </QueryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('New sub-task added: Write smoke test')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^next$/i }));
    await waitFor(() => {
      expect(screen.getByText('All sub-tasks completed: API Migration')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /^organization$/i }));
    await waitFor(() => {
      expect(screen.getByText('Upcoming holiday: Victory Day')).toBeInTheDocument();
    });

    expect(seenRequests).toEqual(
      expect.arrayContaining([
        { category: null, page: '1' },
        { category: null, page: '2' },
        { category: 'organization', page: '1' },
      ]),
    );
  });

  it('loads and saves category mutes and digest preferences in NotificationPreferencesCard', async () => {
    const user = userEvent.setup();
    let savedPayload: Record<string, unknown> | null = null;

    server.use(
      http.get('/api/v1/notifications/preferences', () =>
        HttpResponse.json({
          success: true,
          message: 'Notification preferences retrieved',
          data: {
            mutedCategories: ['board'],
            emailEnabled: true,
            digestMode: 'immediate',
            availableCategories: ['tasks', 'subtasks', 'teams', 'board', 'attendance', 'organization'],
          },
          meta: null,
        }),
      ),
      http.patch('/api/v1/notifications/preferences', async ({ request }) => {
        savedPayload = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          success: true,
          message: 'Notification preferences updated',
          data: {
            mutedCategories: savedPayload.mutedCategories ?? [],
            emailEnabled: savedPayload.emailEnabled ?? true,
            digestMode: savedPayload.digestMode ?? 'immediate',
            availableCategories: ['tasks', 'subtasks', 'teams', 'board', 'attendance', 'organization'],
          },
          meta: null,
        });
      }),
    );

    render(<NotificationPreferencesCard />);

    const boardCheckbox = await screen.findByRole('checkbox', {
      name: /enable public board notifications/i,
    });
    const teamsCheckbox = screen.getByRole('checkbox', {
      name: /enable teams notifications/i,
    });

    await waitFor(() => {
      expect(boardCheckbox).not.toBeChecked();
      expect(teamsCheckbox).toBeChecked();
    });

    // Unmute board, mute teams, switch digest to daily, and save
    await user.click(boardCheckbox);
    await user.click(teamsCheckbox);
    await user.click(screen.getByRole('button', { name: /daily digest summary/i }));
    await user.click(screen.getByRole('button', { name: /save notification preferences/i }));

    await waitFor(() => {
      expect(screen.getByText('Notification preferences saved.')).toBeInTheDocument();
    });

    expect(savedPayload).toEqual({
      mutedCategories: ['teams'],
      emailEnabled: true,
      digestMode: 'daily',
    });
  });

  it('keeps bell badge and drawer list auto-synced after drawer close and across dashboard card clicks', async () => {
    const user = userEvent.setup();
    let hasNewNotification = false;
    let markedDashRead = false;

    server.use(
      http.get('/api/v1/notifications/unread-count', () => {
        const unreadCount = (hasNewNotification ? 1 : 0) + (markedDashRead ? 0 : 1);
        return HttpResponse.json({
          success: true,
          message: 'ok',
          data: { unreadCount },
          meta: null,
        });
      }),
      http.get('/api/v1/notifications', () => {
        const items = [
          ...(hasNewNotification
            ? [
                {
                  id: 'fresh-1',
                  type: 'task.assigned',
                  title: 'Fresh task just arrived',
                  body: 'Assigned now',
                  payload: { taskId: 'fresh-task-1' },
                  readAt: null,
                  createdAt: '2026-12-10T10:15:00.000Z',
                },
              ]
            : []),
          {
            id: 'dash-1',
            type: 'task.commented',
            title: 'New comment on Sprint Plan',
            body: 'Check this out',
            payload: { taskId: 'task-dash-1' },
            readAt: markedDashRead ? '2026-12-10T10:20:00.000Z' : null,
            createdAt: '2026-12-10T10:00:00.000Z',
          },
        ];
        const unreadCount = items.filter((i) => !i.readAt).length;
        return HttpResponse.json({
          success: true,
          message: 'ok',
          data: items,
          meta: {
            page: 1,
            limit: 20,
            total: items.length,
            totalPages: 1,
            unreadCount,
          },
        });
      }),
      http.patch('/api/v1/notifications/:id/read', ({ params }) => {
        if (String(params.id) === 'dash-1') markedDashRead = true;
        return HttpResponse.json({
          success: true,
          message: 'Marked read',
          data: { id: String(params.id), readAt: '2026-12-10T10:20:00.000Z' },
          meta: null,
        });
      }),
    );

    render(
      <ThemeProvider>
        <QueryProvider>
          <AuthProvider initialSession={EMPLOYEE_SESSION}>
            <MobileAppHeader />
            <RecentNotificationsCard
              notifications={[
                {
                  id: 'dash-1',
                  type: 'task.commented',
                  title: 'New comment on Sprint Plan',
                  body: 'Check this out',
                  payload: { taskId: 'task-dash-1' },
                  readAt: null,
                  createdAt: '2026-12-10T10:00:00.000Z',
                },
              ]}
            />
          </AuthProvider>
        </QueryProvider>
      </ThemeProvider>,
    );

    // 1. Initial badge shows 1
    expect(await screen.findByTestId('notification-unread-badge')).toHaveTextContent('1');

    // 2. Open bell drawer once, then close it
    await user.click(screen.getByRole('button', { name: /notifications/i }));
    const firstDrawer = await screen.findByRole('dialog', { name: /notifications inbox/i });
    expect(await within(firstDrawer).findByText('New comment on Sprint Plan')).toBeInTheDocument();
    await user.click(within(firstDrawer).getByRole('button', { name: /close notifications/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /notifications inbox/i })).not.toBeInTheDocument();
    });

    // 3. New notification arrives on server while drawer is closed; tab regains focus/visibility
    hasNewNotification = true;
    window.dispatchEvent(new Event('visibilitychange'));

    await waitFor(() => {
      expect(screen.getByTestId('notification-unread-badge')).toHaveTextContent('2');
    });

    // 4. Re-opening bell immediately fetches and shows the fresh notification
    await user.click(screen.getByRole('button', { name: /notifications/i }));
    const secondDrawer = await screen.findByRole('dialog', { name: /notifications inbox/i });
    expect(await within(secondDrawer).findByText('Fresh task just arrived')).toBeInTheDocument();
    await user.click(within(secondDrawer).getByRole('button', { name: /close notifications/i }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /notifications inbox/i })).not.toBeInTheDocument();
    });

    // 5. Clicking the dashboard notification decrements badge back to 1 immediately
    await user.click(screen.getByRole('link', { name: /new comment on sprint plan/i }));
    await waitFor(() => {
      expect(screen.getByTestId('notification-unread-badge')).toHaveTextContent('1');
    });
  });

  it('caps large unread counts at 99+ in a side-expanding dot pill and jiggles the bell on every ping', async () => {
    let pingHits = 0;
    server.use(
      http.get('/api/v1/notifications/unread-count', () => {
        pingHits += 1;
        return HttpResponse.json({
          success: true,
          message: 'ok',
          data: { unreadCount: 142 },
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
    expect(badge).toHaveTextContent('99+');
    expect(badge).toHaveClass('notification-unread-badge', 'h-[12px]', 'rounded-full');

    const bellButton = screen.getByRole('button', { name: /notifications/i });
    expect(bellButton).toHaveAttribute('data-ping-count', '0');
    expect(bellButton).toHaveAttribute('data-jiggling', 'false');

    // Simulate a periodic/focus ping where unreadCount stays unchanged (142 -> 142)
    window.dispatchEvent(new Event('visibilitychange'));

    await waitFor(() => {
      expect(pingHits).toBeGreaterThanOrEqual(2);
      expect(bellButton).toHaveAttribute('data-ping-count', '1');
      expect(bellButton).toHaveAttribute('data-jiggling', 'true');
    });

    // Jiggle resets cleanly so subsequent pings also trigger a visible jiggle
    await waitFor(
      () => {
        expect(bellButton).toHaveAttribute('data-jiggling', 'false');
      },
      { timeout: 1500 },
    );

    window.dispatchEvent(new Event('visibilitychange'));
    await waitFor(() => {
      expect(bellButton).toHaveAttribute('data-ping-count', '2');
      expect(bellButton).toHaveAttribute('data-jiggling', 'true');
    });
  });

  it('opens notification drawer from the right with left-side breathing room and closes on swipe right', async () => {
    const user = userEvent.setup();

    render(
      <ThemeProvider>
        <QueryProvider>
          <AuthProvider initialSession={EMPLOYEE_SESSION}>
            <MobileAppHeader />
          </AuthProvider>
        </QueryProvider>
      </ThemeProvider>,
    );

    await user.click(await screen.findByRole('button', { name: /notifications/i }));

    const drawer = await screen.findByRole('dialog', { name: /notifications inbox/i });
    expect(drawer).toHaveClass('w-[calc(100%-3rem)]', 'rounded-l-[1.75rem]');
    expect(drawer.parentElement).toHaveClass('justify-end');

    // Vertical scroll touch gesture must NOT close the drawer
    fireEvent.touchStart(drawer, { touches: [{ clientX: 160, clientY: 200 }] });
    fireEvent.touchMove(drawer, { touches: [{ clientX: 165, clientY: 360 }] });
    fireEvent.touchEnd(drawer, { changedTouches: [{ clientX: 165, clientY: 360 }] });
    expect(screen.getByRole('dialog', { name: /notifications inbox/i })).toBeInTheDocument();

    // Horizontal swipe-right touch gesture (> 84px) closes the drawer
    fireEvent.touchStart(drawer, { touches: [{ clientX: 90, clientY: 200 }] });
    fireEvent.touchMove(drawer, { touches: [{ clientX: 220, clientY: 208 }] });
    fireEvent.touchEnd(drawer, { changedTouches: [{ clientX: 220, clientY: 208 }] });

    await waitFor(
      () => {
        expect(screen.queryByRole('dialog', { name: /notifications inbox/i })).not.toBeInTheDocument();
      },
      { timeout: 2500 },
    );
  });
});
