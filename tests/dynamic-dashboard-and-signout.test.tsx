import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { DashboardSessionBar } from '@/components/layout/dashboard-session-bar';
import { EmployeeDashboard } from '@/features/dashboard/components/employee-dashboard';
import { authHandlers, resetMockSessionState } from '@/mocks/handlers';
import { AuthProvider } from '@/providers/auth-provider';
import { QueryProvider } from '@/providers/query-provider';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/dashboard',
}));

const server = setupServer(...authHandlers);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  resetMockSessionState();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

describe('Dynamic Dashboard per Role', () => {
  it('renders dynamic workspace and persona for super_admin', async () => {
    render(
      <QueryProvider>
        <AuthProvider defaultRole="super_admin">
          <EmployeeDashboard />
        </AuthProvider>
      </QueryProvider>,
    );

    expect(screen.getByText(/super admin workspace/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /super admin dashboard/i })).toBeInTheDocument();
    expect(screen.getByText(/bistech admin/i)).toBeInTheDocument();
    expect(screen.getByText(/super administrator/i)).toBeInTheDocument();
  });

  it('renders dynamic workspace and persona for hr_manager', async () => {
    render(
      <QueryProvider>
        <AuthProvider defaultRole="hr_manager">
          <EmployeeDashboard />
        </AuthProvider>
      </QueryProvider>,
    );

    expect(screen.getByText(/hr manager workspace/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /hr manager dashboard/i })).toBeInTheDocument();
    expect(screen.getByText(/nadia rahman/i)).toBeInTheDocument();
    expect(screen.getAllByText(/hr manager/i).length).toBeGreaterThan(0);
  });

  it('renders dynamic workspace and persona for dept_head', async () => {
    render(
      <QueryProvider>
        <AuthProvider defaultRole="dept_head">
          <EmployeeDashboard />
        </AuthProvider>
      </QueryProvider>,
    );

    expect(screen.getByText(/department head workspace/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /department head dashboard/i })).toBeInTheDocument();
    expect(screen.getByText(/farhan ahmed/i)).toBeInTheDocument();
    expect(screen.getByText(/lead engineer & department head/i)).toBeInTheDocument();
  });

  it('renders dynamic workspace and persona for employee', async () => {
    render(
      <QueryProvider>
        <AuthProvider defaultRole="employee">
          <EmployeeDashboard />
        </AuthProvider>
      </QueryProvider>,
    );

    expect(screen.getByText(/employee workspace/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /^dashboard$/i })).toBeInTheDocument();
    expect(screen.getByText(/mehedi alam/i)).toBeInTheDocument();
    expect(screen.getByText(/senior frontend engineer/i)).toBeInTheDocument();
  });

  it('activates Department Head Workspace when session roles list employee before dept_head', async () => {
    render(
      <QueryProvider>
        <AuthProvider
          initialSession={{
            user: {
              id: 'u-dh',
              username: 'demo_dept_head',
              email: 'dh@bistech.io',
              name: 'Demo Department Head',
              accountStatus: 'active',
            },
            employeeId: 'emp-dh',
            roles: ['employee', 'dept_head'],
            permissions: {
              'dashboard.read': 'managed',
            },
            csrfToken: 'csrf-token-dh',
          }}
        >
          <EmployeeDashboard />
        </AuthProvider>
      </QueryProvider>,
    );

    expect(screen.getByText(/department head workspace/i)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: /department head dashboard/i }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/^dept head$/i).length).toBeGreaterThanOrEqual(1);
  });

  it('renders dynamic company dashboard for a custom "admin" role with governance permissions', async () => {
    server.use(
      http.get('/api/v1/dashboard/summary', () => {
        return HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            primaryRole: 'super_admin',
            availableViews: ['company', 'hr'],
            company: {
              timezone: 'Asia/Dhaka',
              workStart: '10:00',
              graceMinutes: 15,
              workEnd: '18:30',
              workforce: {
                activeEmployees: 18,
                inactiveEmployees: 1,
                joinersThisMonth: 2,
                departmentSummary: [
                  { departmentId: 'd1', departmentName: 'Engineering', activeCount: 10 },
                ],
              },
              todayAttendance: {
                workDate: '2026-11-26',
                isWorkingDay: true,
                presentCount: 14,
                lateCount: 2,
                notCheckedInCount: 2,
                absentCount: 0,
                attendanceRatePercent: 89,
              },
              monthlyAttendance: {
                presentDays: 14,
                lateDays: 2,
                absentDays: 0,
                expectedWorkingDays: 16,
                attendanceRatePercent: 95,
              },
              tasks: {
                countsByStatus: {
                  todo: 4,
                  inProgress: 3,
                  inReview: 2,
                  changesRequested: 0,
                  done: 9,
                },
                openCount: 9,
                overdueCount: 1,
                dueSoonCount: 2,
                completionRatePercent: 50,
              },
              openFeedbackCount: 2,
              recentJoiners: [],
              recentAuditLogs: [],
              governance: {
                activeTeamsCount: 3,
                totalDepartments: 4,
                departmentsWithHead: 3,
                pendingReviewsCount: 2,
              },
              feedbackBreakdown: {
                openTotal: 2,
                issues: 1,
                suggestions: 1,
              },
            },
            hr: null,
            me: null,
          },
          meta: null,
        });
      }),
    );

    render(
      <QueryProvider>
        <AuthProvider
          initialSession={{
            user: {
              id: 'u-custom-admin',
              username: 'custom_admin',
              email: 'admin.custom@bistech.io',
              name: 'Custom Admin User',
              accountStatus: 'active',
            },
            employeeId: null,
            roles: ['admin'],
            permissions: {
              'role.manage': 'org',
              'user.read': 'org',
              'org.settings.manage': 'org',
              'dashboard.read': 'org',
            },
            csrfToken: 'csrf-custom-admin',
          }}
        >
          <EmployeeDashboard />
        </AuthProvider>
      </QueryProvider>,
    );

    expect(screen.getByText(/admin workspace/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: /admin dashboard/i })).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Active Workforce')).toBeInTheDocument();
      expect(screen.getByText('18')).toBeInTheDocument();
      expect(screen.getByText('Admin Quick Access')).toBeInTheDocument();
    });
  });

  it('renders fallback Custom Role Workspace cards when custom role has no org dashboard or employee profile', async () => {
    server.use(
      http.get('/api/v1/dashboard/summary', () => {
        return HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            primaryRole: 'employee',
            availableViews: [],
            company: null,
            hr: null,
            me: null,
          },
          meta: null,
        });
      }),
    );

    render(
      <QueryProvider>
        <AuthProvider
          initialSession={{
            user: {
              id: 'u-custom-narrow',
              username: 'narrow_admin',
              email: 'narrow@bistech.io',
              name: 'Narrow Custom Role',
              accountStatus: 'active',
            },
            employeeId: null,
            roles: ['admin'],
            permissions: {
              'feedback.read': 'own',
              'feedback.submit': 'own',
            },
            csrfToken: 'csrf-narrow',
          }}
        >
          <EmployeeDashboard />
        </AuthProvider>
      </QueryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Authorized Workspaces' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Granted Permissions' })).toBeInTheDocument();
      expect(screen.getByText('feedback.read')).toBeInTheDocument();
    });
  });

  it('immediately updates employee Today Status and refetches summary when popup check-in fires', async () => {
    let summaryFetches = 0;
    let checkedIn = false;

    server.use(
      http.get('/api/v1/dashboard/summary', () => {
        summaryFetches += 1;
        return HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            primaryRole: 'employee',
            availableViews: ['me'],
            company: null,
            hr: null,
            me: {
              employee: {
                id: 'emp-1',
                employeeCode: 'BST-1001',
                fullName: 'Saad Ferozee',
                workEmail: 'saad@bistech.io',
                department: 'Engineering',
                designation: 'Software Engineer',
                teams: ['Core'],
                timezone: 'Asia/Dhaka',
                workStart: '10:00',
                graceMinutes: 15,
                workEnd: '18:30',
              },
              todayAttendance: {
                workDate: '2026-12-02',
                status: checkedIn ? 'present' : 'not_checked_in',
                checkInAt: checkedIn ? '2026-12-02T03:45:00.000Z' : null,
                lateMinutes: 0,
                source: checkedIn ? 'web' : null,
              },
              monthlyAttendance: {
                presentDays: checkedIn ? 1 : 0,
                lateDays: 0,
                absentDays: 0,
                expectedWorkingDays: 22,
                attendanceRatePercent: 100,
              },
              tasks: {
                countsByStatus: {
                  todo: 0,
                  inProgress: 0,
                  inReview: 0,
                  changesRequested: 0,
                  done: 0,
                },
                openCount: 0,
                overdueCount: 0,
                dueSoonCount: 0,
                completionRatePercent: 0,
                items: [],
              },
              openFeedbackCount: 0,
              recentNotifications: [],
            },
          },
          meta: null,
        });
      }),
    );

    render(
      <QueryProvider>
        <AuthProvider
          initialSession={{
            user: {
              id: 'u-emp-sync',
              username: 'saad_emp',
              email: 'saad@bistech.io',
              name: 'Saad Ferozee',
              accountStatus: 'active',
            },
            employeeId: 'emp-1',
            roles: ['employee'],
            permissions: {
              'attendance.self': 'own',
            },
            csrfToken: 'csrf-sync',
          }}
        >
          <EmployeeDashboard />
        </AuthProvider>
      </QueryProvider>,
    );

    await waitFor(() => {
      expect(summaryFetches).toBe(1);
      expect(screen.getByText(/not checked in/i)).toBeInTheDocument();
    });

    // Simulate AttendanceQuickPopup completing check-in without any page refresh or click
    checkedIn = true;
    act(() => {
      window.dispatchEvent(
        new CustomEvent('ems:attendance-checked-in', {
          detail: {
            mode: 'check-in',
            record: {
              status: 'present',
              checkInAt: '2026-12-02T03:45:00.000Z',
              lateMinutes: 0,
              source: 'web',
            },
          },
        }),
      );
    });

    await waitFor(() => {
      expect(screen.queryByText(/not checked in/i)).not.toBeInTheDocument();
      expect(screen.getByText(/^present$/i)).toBeInTheDocument();
      expect(summaryFetches).toBeGreaterThanOrEqual(2);
    });
  });
});

describe('Sign Out resilience', () => {
  let locationMock: { href: string };

  beforeEach(() => {
    locationMock = { href: '' };
    Object.defineProperty(window, 'location', {
      configurable: true,
      writable: true,
      value: locationMock,
    });
  });

  it('signs out successfully and redirects to /login', async () => {
    render(
      <QueryProvider>
        <AuthProvider defaultRole="super_admin">
          <DashboardSessionBar />
        </AuthProvider>
      </QueryProvider>,
    );

    const signOutBtn = screen.getByRole('button', { name: /sign out/i });
    await userEvent.click(signOutBtn);

    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: /^sign out$/i }));

    await waitFor(() => {
      expect(locationMock.href).toBe('/login');
    });
  });

  it('proceeds with sign out even if backend logout fails with 500', async () => {
    server.use(
      http.post('/api/v1/auth/logout', () => {
        return HttpResponse.json(
          {
            success: false,
            error: { code: 'INTERNAL_ERROR', message: 'Database unreachable' },
            requestId: 'test-req',
          },
          { status: 500 },
        );
      }),
    );

    render(
      <QueryProvider>
        <AuthProvider defaultRole="hr_manager">
          <DashboardSessionBar />
        </AuthProvider>
      </QueryProvider>,
    );

    const signOutBtn = screen.getByRole('button', { name: /sign out/i });
    await userEvent.click(signOutBtn);

    const dialog = await screen.findByRole('dialog');
    await userEvent.click(within(dialog).getByRole('button', { name: /^sign out$/i }));

    await waitFor(() => {
      expect(locationMock.href).toBe('/login');
    });
  });
});
