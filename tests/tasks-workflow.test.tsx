import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { TasksDashboard } from '@/features/tasks/components/tasks-dashboard';
import { authHandlers, resetMockSessionState } from '@/mocks/handlers';
import { AuthProvider } from '@/providers/auth-provider';
import { QueryProvider } from '@/providers/query-provider';
// The page loads these on demand. Loading them here keeps the tests independent of machine speed.
import '@/features/tasks/components/confirm-delete-task-modal';
import '@/features/tasks/components/create-task-modal';
import '@/features/tasks/components/task-detail-drawer';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
  usePathname: () => '/tasks',
}));

const server = setupServer(...authHandlers);

beforeAll(() => server.listen({ onUnhandledRequest: 'bypass' }));
beforeEach(() => resetMockSessionState());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const TASK_1_ID = '11111111-1111-4111-8111-111111111111';
const ASG_1_ID = '22222222-2222-4222-8222-222222222222';
const TASK_2_ID = '33333333-3333-4333-8333-333333333333';
const ASG_2_ID = '44444444-4444-4444-8444-444444444444';
const DEPT_ID = '55555555-5555-4555-8555-555555555555';
const EMP_ID = '66666666-6666-4666-8666-666666666666';
const EMP_2_ID = '77777777-7777-4777-8777-777777777771';

function setupTaskApiHandlers(options?: { failStatusWithConflict?: boolean }) {
  const calls = {
    statusUpdates: [] as Array<{ taskId: string; assignmentId: string; status: string }>,
    assigns: [] as Array<{ taskId: string; assigneeId: string }>,
    reviews: [] as Array<{ taskId: string; targetRole: string; note?: string }>,
    comments: [] as Array<{ taskId: string; body: string }>,
    creates: [] as Array<Record<string, unknown>>,
  };

  let tasks = [
    {
      id: TASK_1_ID,
      title: 'Fix payment webhook',
      description: 'Ensure idempotency works.' as string | null,
      priority: 'high',
      dueDate: '2026-12-10' as string | null,
      assignmentType: 'self',
      requiresReview: true,
      status: 'active',
      department: { id: DEPT_ID, name: 'Engineering' },
      team: null,
      creator: { id: 'user-emp', displayName: 'Mehedi Alam' },
      progress: { done: 0, total: 1 },
      assignments: [
        {
          id: ASG_1_ID,
          status: 'in_progress',
          employee: { id: EMP_ID, employeeCode: 'BST-10003', fullName: 'Mehedi Alam' },
        },
      ],
      createdAt: '2026-12-01T08:00:00.000Z',
    },
    {
      id: TASK_2_ID,
      title: 'Audit onboarding flow',
      description: 'Review checklists.',
      priority: 'medium',
      dueDate: '2026-12-12',
      assignmentType: 'self',
      requiresReview: false,
      status: 'active',
      department: { id: DEPT_ID, name: 'Engineering' },
      team: null,
      creator: { id: 'user-admin', displayName: 'System Administrator' },
      progress: { done: 0, total: 1 },
      assignments: [
        {
          id: ASG_2_ID,
          status: 'todo',
          employee: { id: 'emp-other', employeeCode: 'BST-10004', fullName: 'Nadia Rahman' },
        },
      ],
      createdAt: '2026-12-01T07:00:00.000Z',
    },
  ];

  server.use(
    http.get('/api/v1/tasks', () =>
      HttpResponse.json({ success: true, message: 'OK', data: tasks, meta: null }),
    ),
    http.get('/api/v1/tasks/me', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: [
          {
            assignmentId: ASG_1_ID,
            status: tasks[0].assignments[0].status,
            task: {
              id: TASK_1_ID,
              title: tasks[0].title,
              description: tasks[0].description,
              priority: tasks[0].priority,
              dueDate: tasks[0].dueDate,
              assignmentType: tasks[0].assignmentType,
              requiresReview: tasks[0].requiresReview,
              department: tasks[0].department,
              team: null,
            },
          },
        ],
        meta: null,
      }),
    ),
    http.get('/api/v1/tasks/board/department', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: [
          {
            id: TASK_1_ID,
            title: tasks[0].title,
            priority: tasks[0].priority,
            status: 'in_progress',
            dueDate: tasks[0].dueDate,
            assignees: ['Mehedi Alam'],
          },
        ],
        meta: null,
      }),
    ),
    http.get('/api/v1/tasks/board/team', () =>
      HttpResponse.json({ success: true, message: 'OK', data: [], meta: null }),
    ),
    http.get('/api/v1/tasks/assignees', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: [
          {
            id: EMP_ID,
            employeeCode: 'BST-10003',
            firstName: 'Mehedi',
            lastName: 'Alam',
            fullName: 'Mehedi Alam',
            employmentStatus: 'active',
            department: { id: DEPT_ID, name: 'Engineering' },
            designation: { id: 'desig-1', title: 'Software Engineer' },
          },
          {
            id: EMP_2_ID,
            employeeCode: 'BST-10004',
            firstName: 'Nadia',
            lastName: 'Rahman',
            fullName: 'Nadia Rahman',
            employmentStatus: 'active',
            department: { id: DEPT_ID, name: 'Engineering' },
            designation: { id: 'desig-2', title: 'HR Manager' },
          },
        ],
        meta: null,
      }),
    ),
    http.get('/api/v1/employees', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: [
          {
            id: EMP_ID,
            employeeCode: 'BST-10003',
            firstName: 'Mehedi',
            lastName: 'Alam',
            fullName: 'Mehedi Alam',
            workEmail: 'mehedi@bistech.io',
            phone: null,
            employmentType: 'full_time',
            employmentStatus: 'active',
            joiningDate: '2026-01-01',
            department: { id: DEPT_ID, name: 'Engineering' },
            designation: { id: 'desig-1', title: 'Software Engineer' },
            user: {
              id: 'user-emp',
              username: 'mehedi',
              displayName: 'Mehedi Alam',
              email: 'mehedi@bistech.io',
              accountStatus: 'active',
              roles: ['employee'],
            },
          },
          {
            id: EMP_2_ID,
            employeeCode: 'BST-10004',
            firstName: 'Nadia',
            lastName: 'Rahman',
            fullName: 'Nadia Rahman',
            workEmail: 'nadia@bistech.io',
            phone: null,
            employmentType: 'full_time',
            employmentStatus: 'active',
            joiningDate: '2026-01-01',
            department: { id: DEPT_ID, name: 'Engineering' },
            designation: { id: 'desig-2', title: 'HR Manager' },
            user: {
              id: 'user-hr',
              username: 'nadia',
              displayName: 'Nadia Rahman',
              email: 'nadia@bistech.io',
              accountStatus: 'active',
              roles: ['hr_manager'],
            },
          },
        ],
        meta: null,
      }),
    ),
    http.get('/api/v1/departments', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: [{ id: DEPT_ID, name: 'Engineering' }],
        meta: null,
      }),
    ),
    http.get('/api/v1/dashboard/company', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: {
          workforce: { activeEmployees: 1 },
          todayAttendance: { attendanceRatePercent: 100 },
          tasks: { openCount: 2, overdueCount: 0, completionRatePercent: 0 },
          governance: { totalDepartments: 1, departmentsWithHead: 1, pendingReviewsCount: 0 },
        },
        meta: null,
      }),
    ),
    http.get('/api/v1/dashboard/summary', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: { primaryRole: 'super_admin' },
        meta: null,
      }),
    ),
    http.get('/api/v1/tasks/:id/sub-tasks', () =>
      HttpResponse.json({
        success: true,
        message: 'OK',
        data: {
          items: [],
          progress: {
            total: 0,
            completed: 0,
            inProgress: 0,
            pending: 0,
            completionPercentage: 0,
          },
        },
        meta: null,
      }),
    ),
    http.get('/api/v1/tasks/:id', ({ params }) => {
      const found = tasks.find((t) => t.id === params.id) ?? tasks[0];
      return HttpResponse.json({ success: true, message: 'OK', data: found, meta: null });
    }),
    http.get('/api/v1/tasks/:id/comments', () =>
      HttpResponse.json({ success: true, message: 'OK', data: [], meta: null }),
    ),
    http.patch('/api/v1/tasks/:taskId/assignments/:assignmentId/status', async ({ params, request }) => {
      const body = (await request.json()) as { status: string };
      calls.statusUpdates.push({
        taskId: String(params.taskId),
        assignmentId: String(params.assignmentId),
        status: body.status,
      });

      if (options?.failStatusWithConflict && body.status === 'done') {
        return HttpResponse.json(
          {
            success: false,
            error: {
              code: 'INVALID_TASK_TRANSITION',
              message: 'This task requires review before completion.',
            },
            requestId: 'req-409',
          },
          { status: 409 },
        );
      }

      tasks = tasks.map((t) =>
        t.id === params.taskId
          ? {
              ...t,
              assignments: t.assignments.map((a) =>
                a.id === params.assignmentId ? { ...a, status: body.status } : a,
              ),
              progress: { done: body.status === 'done' ? 1 : 0, total: 1 },
            }
          : t,
      );

      return HttpResponse.json({
        success: true,
        message: 'Assignment status updated',
        data: {
          id: String(params.assignmentId),
          status: body.status,
          startedAt: '2026-12-01T08:00:00.000Z',
          completedAt: body.status === 'done' ? '2026-12-01T09:00:00.000Z' : null,
          updatedAt: '2026-12-01T09:00:00.000Z',
        },
        meta: null,
      });
    }),
    http.post('/api/v1/tasks/:taskId/assign', async ({ params, request }) => {
      const body = (await request.json()) as { assigneeId: string };
      calls.assigns.push({ taskId: String(params.taskId), assigneeId: body.assigneeId });
      const found = tasks.find((t) => t.id === params.taskId) ?? tasks[1];
      const updated = {
        ...found,
        assignmentType: 'individual',
        assignments: [
          {
            id: ASG_1_ID,
            status: 'todo',
            employee: { id: body.assigneeId, employeeCode: 'BST-10003', fullName: 'Mehedi Alam' },
          },
        ],
      };
      tasks = tasks.map((t) => (t.id === params.taskId ? updated : t));
      return HttpResponse.json({ success: true, message: 'Assigned', data: updated, meta: null });
    }),
    http.post('/api/v1/tasks/:taskId/review', async ({ params, request }) => {
      const body = (await request.json()) as { targetRole: 'assignee' | 'dept_head'; note?: string };
      calls.reviews.push({
        taskId: String(params.taskId),
        targetRole: body.targetRole,
        note: body.note,
      });
      return HttpResponse.json({
        success: true,
        message: 'Review request sent',
        data: {
          taskId: String(params.taskId),
          targetRole: body.targetRole,
          notifiedCount: 1,
          assignmentStatus: body.targetRole === 'dept_head' ? 'in_review' : undefined,
        },
        meta: null,
      });
    }),
    http.post('/api/v1/tasks/:taskId/comments', async ({ params, request }) => {
      const body = (await request.json()) as { body: string };
      calls.comments.push({ taskId: String(params.taskId), body: body.body });
      return HttpResponse.json(
        {
          success: true,
          message: 'Comment posted',
          data: {
            id: 'cmt-99',
            taskId: String(params.taskId),
            body: body.body,
            author: { id: 'user-admin', displayName: 'Admin User' },
            createdAt: '2026-12-01T09:10:00.000Z',
          },
          meta: null,
        },
        { status: 201 },
      );
    }),
    http.post('/api/v1/tasks', async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      calls.creates.push(body);
      if (body.title === 'Trigger server validation') {
        return HttpResponse.json(
          {
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Validation failed',
              details: [{ field: 'dueDate', message: 'dueDate cannot be in the past' }],
            },
            requestId: 'req-400',
          },
          { status: 400 },
        );
      }
      const bodyAssigneeIds = Array.isArray(body.assigneeIds)
        ? (body.assigneeIds as string[])
        : body.assigneeId
          ? [String(body.assigneeId)]
          : [];
      const createdTask = {
        id: '77777777-7777-4777-8777-777777777777',
        title: String(body.title),
        description: (body.description as string | undefined) ?? null,
        priority: String(body.priority ?? 'medium'),
        dueDate: (body.dueDate as string | undefined) ?? null,
        assignmentType: String(body.assignmentType ?? 'self'),
        requiresReview: Boolean(body.requiresReview),
        status: 'active',
        department: { id: DEPT_ID, name: 'Engineering' },
        team: null,
        creator: { id: 'user-admin', displayName: 'Admin User' },
        progress: { done: 0, total: Math.max(1, bodyAssigneeIds.length) },
        assignments: bodyAssigneeIds.map((id, idx) => ({
          id: `${ASG_1_ID.slice(0, 35)}${idx}`,
          status: 'todo',
          employee:
            id === EMP_2_ID
              ? { id: EMP_2_ID, employeeCode: 'BST-10004', fullName: 'Nadia Rahman' }
              : { id: EMP_ID, employeeCode: 'BST-10003', fullName: 'Mehedi Alam' },
        })),
        createdAt: '2026-12-01T11:25:00.000Z',
      };
      tasks = [createdTask, ...tasks];
      return HttpResponse.json(
        { success: true, message: 'Task created successfully', data: createdTask, meta: null },
        { status: 201 },
      );
    }),
  );

  return calls;
}

describe('Tasks workflow & backend persistence', () => {
  it('keeps the confirmation and a half-written comment after a status change', async () => {
    const user = userEvent.setup();
    setupTaskApiHandlers();

    render(
      <QueryProvider>
        <AuthProvider
          initialSession={{
            user: {
              id: 'user-admin',
              username: 'admin',
              email: 'admin@bistech.io',
              name: 'Admin User',
              accountStatus: 'active',
            },
            employeeId: null,
            roles: ['super_admin'],
            permissions: {
              'task.read': 'org',
              'task.manage': 'org',
              'task.assign': 'org',
              'task.review': 'org',
              'task.comment': 'org',
            },
            csrfToken: 'csrf-1',
          }}
        >
          <TasksDashboard />
        </AuthProvider>
      </QueryProvider>,
    );

    await waitFor(() => {
      const taskList = screen.getByRole('list', { name: /tasks/i });
      expect(within(taskList).getByText('Fix payment webhook')).toBeInTheDocument();
      expect(within(taskList).getByText('In Progress')).toBeInTheDocument();
    });

    await user.click(screen.getByText('Fix payment webhook'));

    const drawer = await screen.findByRole('dialog', {
      name: /Task details: Fix payment webhook/i,
    });
    const comment = within(drawer).getByPlaceholderText(/write a comment/i);
    await user.type(comment, 'Half');
    await user.click(within(drawer).getByRole('button', { name: 'In Review' }));
    await within(drawer).findByText('Task status updated to In Review.');

    // The drawer syncs with the updated task shortly after the message appears
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(within(drawer).getByText('Task status updated to In Review.')).toBeInTheDocument();
    expect(comment).toHaveValue('Half');
  });

  it('renders persisted non-todo statuses from GET /tasks and persists drawer + review + comment actions', async () => {
    const user = userEvent.setup();
    const calls = setupTaskApiHandlers();

    render(
      <QueryProvider>
        <AuthProvider
          initialSession={{
            user: {
              id: 'user-admin',
              username: 'admin',
              email: 'admin@bistech.io',
              name: 'Admin User',
              accountStatus: 'active',
            },
            employeeId: null,
            roles: ['super_admin'],
            permissions: {
              'task.read': 'org',
              'task.manage': 'org',
              'task.assign': 'org',
              'task.review': 'org',
              'task.comment': 'org',
            },
            csrfToken: 'csrf-1',
          }}
        >
          <TasksDashboard />
        </AuthProvider>
      </QueryProvider>,
    );

    await waitFor(() => {
      const taskList = screen.getByRole('list', { name: /tasks/i });
      expect(within(taskList).getByText('Fix payment webhook')).toBeInTheDocument();
      expect(within(taskList).getByText('In Progress')).toBeInTheDocument();
    });

    await user.click(screen.getByText('Fix payment webhook'));

    const drawer = await screen.findByRole('dialog', {
      name: /Task details: Fix payment webhook/i,
    });
    await user.click(within(drawer).getByRole('button', { name: 'In Review' }));

    await waitFor(() => {
      expect(calls.statusUpdates).toEqual([
        { taskId: TASK_1_ID, assignmentId: ASG_1_ID, status: 'in_review' },
      ]);
      expect(
        within(drawer).getByText('Task status updated to In Review.'),
      ).toBeInTheDocument();
    });

    await user.type(within(drawer).getByPlaceholderText(/write a comment/i), 'Deployed fix.');
    await user.click(within(drawer).getByRole('button', { name: /^Post$/i }));

    await waitFor(() => {
      expect(calls.comments).toEqual([{ taskId: TASK_1_ID, body: 'Deployed fix.' }]);
      expect(within(drawer).getByText('Deployed fix.')).toBeInTheDocument();
    });
  });

  it('persists inline status dropdown changes on Full Task Dashboard and employee assignment on Task Assign', async () => {
    const user = userEvent.setup();
    const calls = setupTaskApiHandlers();
    const adminSession = {
      user: {
        id: 'user-admin',
        username: 'admin',
        email: 'admin@bistech.io',
        name: 'Admin User',
        accountStatus: 'active' as const,
      },
      employeeId: null,
      roles: ['super_admin'],
      permissions: {
        'task.read': 'org' as const,
        'task.manage': 'org' as const,
        'task.assign': 'org' as const,
        'task.review': 'org' as const,
      },
      csrfToken: 'csrf-2',
    };

    server.use(
      http.get('/api/v1/auth/me', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            user: adminSession.user,
            employeeId: adminSession.employeeId,
            roles: adminSession.roles,
            permissions: adminSession.permissions,
          },
          meta: null,
        }),
      ),
    );

    render(
      <QueryProvider>
        <AuthProvider initialSession={adminSession}>
          <TasksDashboard />
        </AuthProvider>
      </QueryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Audit onboarding flow')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Full Task Dashboard' }));

    const statusSelect = await screen.findByLabelText('Change status for Audit onboarding flow');
    await user.selectOptions(statusSelect, 'done');

    await waitFor(() => {
      expect(calls.statusUpdates).toContainEqual({
        taskId: TASK_2_ID,
        assignmentId: ASG_2_ID,
        status: 'done',
      });
    });

    await user.click(screen.getByRole('tab', { name: 'Task Assign' }));
    const assignSelect = await screen.findByLabelText('Assign Fix payment webhook');
    await user.selectOptions(assignSelect, EMP_ID);

    await waitFor(() => {
      expect(calls.assigns).toContainEqual({
        taskId: TASK_1_ID,
        assigneeId: EMP_ID,
      });
    });
  });

  it('surfaces backend error and reverts status instead of faking success when transition is rejected', async () => {
    const user = userEvent.setup();
    setupTaskApiHandlers({ failStatusWithConflict: true });

    render(
      <QueryProvider>
        <AuthProvider
          initialSession={{
            user: {
              id: 'user-emp',
              username: 'mehedi',
              email: 'mehedi@bistech.io',
              name: 'Mehedi Alam',
              accountStatus: 'active',
            },
            employeeId: EMP_ID,
            roles: ['employee'],
            permissions: {
              'task.read': 'team',
              'task.work': 'own',
            },
            csrfToken: 'csrf-3',
          }}
        >
          <TasksDashboard />
        </AuthProvider>
      </QueryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Fix payment webhook')).toBeInTheDocument();
    });

    await user.click(screen.getByText('Fix payment webhook'));
    const drawer = await screen.findByRole('dialog', {
      name: /Task details: Fix payment webhook/i,
    });

    await user.click(within(drawer).getByRole('button', { name: 'Done' }));

    await waitFor(() => {
      expect(within(drawer).getByRole('alert')).toHaveTextContent(
        /requires review before completion/i,
      );
      expect(
        within(drawer).queryByText(/Task status updated to Done/i),
      ).not.toBeInTheDocument();
    });
  });

  it('shows field-level validation details on past due dates and creates assigned task cleanly', async () => {
    const user = userEvent.setup();
    const calls = setupTaskApiHandlers();

    render(
      <QueryProvider>
        <AuthProvider
          initialSession={{
            user: {
              id: 'user-admin',
              username: 'admin',
              email: 'admin@bistech.io',
              name: 'Admin User',
              accountStatus: 'active',
            },
            employeeId: null,
            roles: ['super_admin'],
            permissions: {
              'task.read': 'org',
              'task.manage': 'org',
              'task.assign': 'org',
              'task.review': 'org',
            },
            csrfToken: 'csrf-4',
          }}
        >
          <TasksDashboard />
        </AuthProvider>
      </QueryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Fix payment webhook')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /create task/i }));
    const modal = await screen.findByRole('dialog', { name: /create task/i });

    await user.type(within(modal).getByLabelText(/task name/i), 'Trigger server validation');
    await user.click(within(modal).getByRole('checkbox', { name: /Mehedi Alam/i }));
    await user.click(within(modal).getByRole('checkbox', { name: /Nadia Rahman/i }));
    await user.click(within(modal).getByRole('button', { name: /^create task$/i }));

    await waitFor(() => {
      expect(within(modal).getByRole('alert')).toHaveTextContent(
        /dueDate: dueDate cannot be in the past/i,
      );
    });

    const titleInput = within(modal).getByLabelText(/task name/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Valid multi-assigned task');
    await user.click(within(modal).getByRole('button', { name: /^create task$/i }));

    await waitFor(() => {
      expect(calls.creates).toHaveLength(2);
      expect(calls.creates[1]).toMatchObject({
        title: 'Valid multi-assigned task',
        assignmentType: 'individual',
        assigneeIds: [EMP_ID, EMP_2_ID],
      });
      expect(screen.getByText('Valid multi-assigned task')).toBeInTheDocument();
      expect(screen.getByText(/Mehedi Alam \+1/)).toBeInTheDocument();
    });
  });

  it('falls back to assigneeId + /assign when backend returns 400 for unrecognized assigneeIds', async () => {
    const user = userEvent.setup();
    const calls = setupTaskApiHandlers();

    server.use(
      http.post('/api/v1/tasks', async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        calls.creates.push(body);
        if (Array.isArray(body.assigneeIds)) {
          return HttpResponse.json(
            {
              success: false,
              error: {
                code: 'VALIDATION_ERROR',
                message: 'Validation failed',
                details: [{ field: '', message: 'Unrecognized key: "assigneeIds"' }],
              },
              requestId: 'req-strict-400',
            },
            { status: 400 },
          );
        }
        const createdTask = {
          id: '77777777-7777-4777-8777-777777777778',
          title: String(body.title),
          description: null,
          priority: String(body.priority ?? 'medium'),
          dueDate: null,
          assignmentType: 'individual',
          requiresReview: true,
          status: 'active',
          department: { id: DEPT_ID, name: 'Engineering' },
          team: null,
          creator: { id: 'user-admin', displayName: 'Admin User' },
          progress: { done: 0, total: 1 },
          assignments: [
            {
              id: ASG_1_ID,
              status: 'todo',
              employee: { id: EMP_ID, employeeCode: 'BST-10003', fullName: 'Mehedi Alam' },
            },
          ],
          createdAt: '2026-12-01T12:05:00.000Z',
        };
        return HttpResponse.json(
          { success: true, message: 'Created', data: createdTask, meta: null },
          { status: 201 },
        );
      }),
      http.post('/api/v1/tasks/:taskId/assign', async ({ params, request }) => {
        const body = (await request.json()) as { assigneeId: string };
        calls.assigns.push({ taskId: String(params.taskId), assigneeId: body.assigneeId });
        return HttpResponse.json({
          success: true,
          message: 'Assigned',
          data: {
            id: String(params.taskId),
            title: 'Fallback multi-assign task',
            description: null,
            priority: 'medium',
            dueDate: null,
            assignmentType: 'individual',
            requiresReview: true,
            status: 'active',
            department: { id: DEPT_ID, name: 'Engineering' },
            team: null,
            creator: { id: 'user-admin', displayName: 'Admin User' },
            progress: { done: 0, total: 2 },
            assignments: [
              {
                id: ASG_1_ID,
                status: 'todo',
                employee: { id: EMP_ID, employeeCode: 'BST-10003', fullName: 'Mehedi Alam' },
              },
              {
                id: ASG_2_ID,
                status: 'todo',
                employee: { id: EMP_2_ID, employeeCode: 'BST-10004', fullName: 'Nadia Rahman' },
              },
            ],
            createdAt: '2026-12-01T12:05:00.000Z',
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
              id: 'user-admin',
              username: 'admin',
              email: 'admin@bistech.io',
              name: 'Admin User',
              accountStatus: 'active',
            },
            employeeId: null,
            roles: ['super_admin'],
            permissions: {
              'task.read': 'org',
              'task.manage': 'org',
              'task.assign': 'org',
              'task.review': 'org',
            },
            csrfToken: 'csrf-5',
          }}
        >
          <TasksDashboard />
        </AuthProvider>
      </QueryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Fix payment webhook')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /create task/i }));
    const modal = await screen.findByRole('dialog', { name: /create task/i });

    await user.type(within(modal).getByLabelText(/task name/i), 'Fallback multi-assign task');
    await user.click(within(modal).getByRole('checkbox', { name: /Mehedi Alam/i }));
    await user.click(within(modal).getByRole('checkbox', { name: /Nadia Rahman/i }));
    await user.click(within(modal).getByRole('button', { name: /^create task$/i }));

    await waitFor(() => {
      expect(calls.creates).toHaveLength(2);
      expect(calls.creates[1]).toMatchObject({
        title: 'Fallback multi-assign task',
        assigneeId: EMP_ID,
      });
      expect(calls.assigns).toContainEqual({
        taskId: '77777777-7777-4777-8777-777777777778',
        assigneeId: EMP_2_ID,
      });
      expect(screen.getByText('Fallback multi-assign task')).toBeInTheDocument();
    });
  });

  it('gives standard employee and custom roles Create Task multi-assign and Task Assign tab via /tasks/assignees', async () => {
    const user = userEvent.setup();
    const calls = setupTaskApiHandlers();

    server.use(
      http.get('/api/v1/tasks/assignees', () =>
        HttpResponse.json({
          success: true,
          message: 'Task assignees retrieved',
          data: [
            {
              id: EMP_ID,
              employeeCode: 'BST-10003',
              firstName: 'Mehedi',
              lastName: 'Alam',
              fullName: 'Mehedi Alam',
              employmentStatus: 'active',
              department: { id: DEPT_ID, name: 'Engineering' },
              designation: { id: 'des-1', title: 'Software Engineer' },
            },
            {
              id: EMP_2_ID,
              employeeCode: 'BST-10004',
              firstName: 'Nadia',
              lastName: 'Rahman',
              fullName: 'Nadia Rahman',
              employmentStatus: 'active',
              department: { id: 'dept-ops', name: 'Operations' },
              designation: { id: 'des-2', title: 'Operations Specialist' },
            },
          ],
          meta: null,
        }),
      ),
    );

    render(
      <QueryProvider>
        <AuthProvider
          initialSession={{
            user: {
              id: 'user-custom',
              username: 'coordinator',
              email: 'coord@bistech.io',
              name: 'Custom Coordinator',
              accountStatus: 'active',
            },
            employeeId: EMP_ID,
            roles: ['operations_coordinator'],
            permissions: {
              'task.create.self': 'own',
              'task.read': 'own',
            },
            csrfToken: 'csrf-6',
          }}
        >
          <TasksDashboard />
        </AuthProvider>
      </QueryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Fix payment webhook')).toBeInTheDocument();
    });

    // Task Assign tab is visible to non-admin / custom roles
    await user.click(screen.getByRole('tab', { name: 'Task Assign' }));
    const assignSelect = await screen.findByLabelText('Assign Fix payment webhook');
    await user.selectOptions(assignSelect, EMP_2_ID);

    await waitFor(() => {
      expect(calls.assigns).toContainEqual({
        taskId: TASK_1_ID,
        assigneeId: EMP_2_ID,
      });
    });

    // Create Task modal also includes Assign Employee multi-select for custom / employee roles
    await user.click(screen.getByRole('button', { name: /create task/i }));
    const modal = await screen.findByRole('dialog', { name: /create task/i });
    expect(within(modal).getByRole('button', { name: /assign employee/i })).toBeInTheDocument();

    await user.type(within(modal).getByLabelText(/task name/i), 'All-role cross-dept task');
    await user.click(within(modal).getByRole('checkbox', { name: /Mehedi Alam/i }));
    await user.click(within(modal).getByRole('checkbox', { name: /Nadia Rahman/i }));
    await user.click(within(modal).getByRole('button', { name: /^create task$/i }));

    await waitFor(() => {
      expect(calls.creates).toHaveLength(1);
      expect(calls.creates[0]).toMatchObject({
        title: 'All-role cross-dept task',
        assignmentType: 'individual',
        assigneeIds: [EMP_ID, EMP_2_ID],
      });
    });
  });

  it('creates tasks with initial sub-tasks and updates live progress bars on add/complete in drawer and table', async () => {
    const user = userEvent.setup();
    const calls = setupTaskApiHandlers();

    const subTaskStore = [
      {
        id: 'sub-1',
        taskId: '77777777-7777-4777-8777-777777777779',
        title: 'Design API contract',
        description: null as string | null,
        status: 'PENDING' as 'PENDING' | 'IN_PROGRESS' | 'COMPLETED',
        creator: { id: 'user-emp', displayName: 'Mehedi Alam' },
        completedAt: null as string | null,
        createdAt: '2026-12-01T13:00:00.000Z',
        updatedAt: '2026-12-01T13:00:00.000Z',
      },
      {
        id: 'sub-2',
        taskId: '77777777-7777-4777-8777-777777777779',
        title: 'Implement service',
        description: null as string | null,
        status: 'PENDING' as 'PENDING' | 'IN_PROGRESS' | 'COMPLETED',
        creator: { id: 'user-emp', displayName: 'Mehedi Alam' },
        completedAt: null as string | null,
        createdAt: '2026-12-01T13:01:00.000Z',
        updatedAt: '2026-12-01T13:01:00.000Z',
      },
    ];

    const calcProgress = () => {
      const total = subTaskStore.length;
      const completed = subTaskStore.filter((s) => s.status === 'COMPLETED').length;
      const inProgress = subTaskStore.filter((s) => s.status === 'IN_PROGRESS').length;
      const pending = subTaskStore.filter((s) => s.status === 'PENDING').length;
      return {
        total,
        completed,
        inProgress,
        pending,
        completionPercentage: total === 0 ? 0 : Math.round((completed / total) * 100),
      };
    };

    const newTaskId = '77777777-7777-4777-8777-777777777779';

    server.use(
      http.get('/api/v1/tasks/assignees', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: [
            {
              id: EMP_ID,
              employeeCode: 'BST-10003',
              firstName: 'Mehedi',
              lastName: 'Alam',
              fullName: 'Mehedi Alam',
              employmentStatus: 'active',
              department: { id: DEPT_ID, name: 'Engineering' },
              designation: { id: 'des-1', title: 'Engineer' },
            },
          ],
          meta: null,
        }),
      ),
      http.post('/api/v1/tasks', async ({ request }) => {
        const body = (await request.json()) as Record<string, unknown>;
        calls.creates.push(body);
        return HttpResponse.json(
          {
            success: true,
            message: 'Task created successfully',
            data: {
              id: newTaskId,
              title: String(body.title),
              description: null,
              priority: String(body.priority ?? 'medium'),
              dueDate: null,
              assignmentType: 'individual',
              requiresReview: false,
              status: 'active',
              department: { id: DEPT_ID, name: 'Engineering' },
              team: null,
              creator: { id: 'user-emp', displayName: 'Mehedi Alam' },
              progress: { done: 0, total: 1 },
              subTaskProgress: calcProgress(),
              subTasks: subTaskStore,
              assignments: [
                {
                  id: ASG_1_ID,
                  status: 'todo',
                  employee: { id: EMP_ID, employeeCode: 'BST-10003', fullName: 'Mehedi Alam' },
                },
              ],
              createdAt: '2026-12-01T13:00:00.000Z',
            },
            meta: null,
          },
          { status: 201 },
        );
      }),
      http.get(`/api/v1/tasks/${newTaskId}`, () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            id: newTaskId,
            title: 'Ship sub-task tracker',
            description: null,
            priority: 'medium',
            dueDate: null,
            assignmentType: 'individual',
            requiresReview: false,
            status: 'active',
            department: { id: DEPT_ID, name: 'Engineering' },
            team: null,
            creator: { id: 'user-emp', displayName: 'Mehedi Alam' },
            progress: { done: 0, total: 1 },
            subTaskProgress: calcProgress(),
            subTasks: subTaskStore,
            assignments: [
              {
                id: ASG_1_ID,
                status: 'todo',
                employee: { id: EMP_ID, employeeCode: 'BST-10003', fullName: 'Mehedi Alam' },
              },
            ],
            createdAt: '2026-12-01T13:00:00.000Z',
          },
          meta: null,
        }),
      ),
      http.get(`/api/v1/tasks/${newTaskId}/sub-tasks`, () =>
        HttpResponse.json({
          success: true,
          message: 'Sub-tasks retrieved',
          data: {
            items: subTaskStore,
            progress: calcProgress(),
          },
          meta: null,
        }),
      ),
      http.post(`/api/v1/tasks/${newTaskId}/sub-tasks`, async ({ request }) => {
        const body = (await request.json()) as { title: string };
        const added = {
          id: `sub-${subTaskStore.length + 1}`,
          taskId: newTaskId,
          title: body.title,
          description: null,
          status: 'PENDING' as const,
          creator: { id: 'user-emp', displayName: 'Mehedi Alam' },
          completedAt: null,
          createdAt: '2026-12-01T13:02:00.000Z',
          updatedAt: '2026-12-01T13:02:00.000Z',
        };
        subTaskStore.push(added);
        return HttpResponse.json(
          {
            success: true,
            message: 'Sub-task created successfully',
            data: {
              ...added,
              progress: calcProgress(),
            },
            meta: null,
          },
          { status: 201 },
        );
      }),
      http.patch(`/api/v1/tasks/${newTaskId}/sub-tasks/:subTaskId`, async ({ params, request }) => {
        const body = (await request.json()) as { status?: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' };
        const target = subTaskStore.find((s) => s.id === params.subTaskId)!;
        if (body.status) {
          target.status = body.status;
          target.completedAt = body.status === 'COMPLETED' ? '2026-12-01T13:03:00.000Z' : null;
        }
        return HttpResponse.json({
          success: true,
          message: 'Sub-task updated successfully',
          data: {
            ...target,
            progress: calcProgress(),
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
              id: 'user-emp',
              username: 'mehedi',
              email: 'mehedi@bistech.io',
              name: 'Mehedi Alam',
              accountStatus: 'active',
            },
            employeeId: EMP_ID,
            roles: ['employee'],
            permissions: {
              'task.create.self': 'own',
              'task.assign': 'org',
              'task.read': 'team',
            },
            csrfToken: 'csrf-7',
          }}
        >
          <TasksDashboard />
        </AuthProvider>
      </QueryProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Fix payment webhook')).toBeInTheDocument();
    });

    // Create task with 2 initial sub-tasks
    await user.click(screen.getByRole('button', { name: /create task/i }));
    const modal = await screen.findByRole('dialog', { name: /create task/i });
    await user.type(within(modal).getByLabelText(/task name/i), 'Ship sub-task tracker');
    await user.click(within(modal).getByRole('checkbox', { name: /Mehedi Alam/i }));

    const subInput = within(modal).getByLabelText(/new initial sub-task title/i);
    await user.type(subInput, 'Design API contract');
    await user.click(within(modal).getByRole('button', { name: /^add$/i }));
    await user.type(subInput, 'Implement service');
    await user.click(within(modal).getByRole('button', { name: /^add$/i }));

    await user.click(within(modal).getByRole('button', { name: /^create task$/i }));

    await waitFor(() => {
      expect(calls.creates).toHaveLength(1);
      expect(calls.creates[0]).toMatchObject({
        title: 'Ship sub-task tracker',
        subTasks: [
          { title: 'Design API contract', status: 'PENDING' },
          { title: 'Implement service', status: 'PENDING' },
        ],
      });
      expect(screen.getByText('0/2 (0%)')).toBeInTheDocument();
    });

    // Open task drawer and verify top progress bar + add & complete sub-tasks
    await user.click(screen.getByText('Ship sub-task tracker'));
    const drawer = await screen.findByRole('dialog', {
      name: /Task details: Ship sub-task tracker/i,
    });

    expect(within(drawer).getByText(/Sub-Task Progress \(0 \/ 2 completed\)/i)).toBeInTheDocument();

    // Assignee adds a 3rd sub-task
    await user.type(within(drawer).getByLabelText(/new sub-task title/i), 'Verify progress bar');
    await user.click(within(drawer).getByRole('button', { name: /add sub-task/i }));

    await waitFor(() => {
      expect(within(drawer).getByText(/Sub-Task Progress \(0 \/ 3 completed\)/i)).toBeInTheDocument();
    });

    // Complete 2 of 3 sub-tasks -> 67% in both drawer top bar and table row
    await user.click(within(drawer).getByRole('checkbox', { name: /Toggle sub-task Design API contract/i }));
    await user.click(within(drawer).getByRole('checkbox', { name: /Toggle sub-task Implement service/i }));

    await waitFor(() => {
      expect(within(drawer).getByText(/Sub-Task Progress \(2 \/ 3 completed\)/i)).toBeInTheDocument();
      expect(within(drawer).getByText('67%')).toBeInTheDocument();
      expect(screen.getByText('2/3 (67%)')).toBeInTheDocument();
    });
  });

  it('supports instant Super Admin task delete with confirmation modal and Delete Old Data range filter', async () => {
    const user = userEvent.setup();
    setupTaskApiHandlers();

    const nowDate = new Date();
    const tenDaysAgo = new Date(nowDate);
    tenDaysAgo.setUTCDate(tenDaysAgo.getUTCDate() - 10);
    const oldDate = new Date(nowDate);
    oldDate.setUTCMonth(oldDate.getUTCMonth() - 3);

    const oldFromBoundary = new Date(oldDate);
    oldFromBoundary.setUTCDate(oldFromBoundary.getUTCDate() - 2);
    const oldToBoundary = new Date(oldDate);
    oldToBoundary.setUTCDate(oldToBoundary.getUTCDate() + 2);

    const toBdDateInput = (d: Date) => {
      const dd = String(d.getUTCDate()).padStart(2, '0');
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      const yyyy = String(d.getUTCFullYear());
      return `${dd}${mm}${yyyy}`;
    };
    const toIsoDate = (d: Date) => d.toISOString().slice(0, 10);

    const oldTaskId = '99999999-9999-4999-8999-999999999998';
    const tenDaysTaskId = '88888888-8888-4888-8888-888888888887';
    const recentTaskId = TASK_2_ID;

    const deletedIds: string[] = [];
    let purgedOldQuery: string | null = null;

    const mockTasks = [
      {
        id: recentTaskId,
        title: 'Audit onboarding flow',
        description: 'Created today.',
        priority: 'medium',
        dueDate: '2026-12-12',
        assignmentType: 'self',
        requiresReview: false,
        status: 'active',
        department: { id: DEPT_ID, name: 'Engineering' },
        team: null,
        creator: { id: 'user-admin', displayName: 'Admin User' },
        progress: { done: 0, total: 1 },
        assignments: [
          {
            id: ASG_2_ID,
            status: 'todo',
            employee: { id: EMP_ID, employeeCode: 'BST-10003', fullName: 'Mehedi Alam' },
          },
        ],
        createdAt: nowDate.toISOString(),
      },
      {
        id: tenDaysTaskId,
        title: 'Follow up weekly sprint',
        description: 'Created 10 days ago.',
        priority: 'medium',
        dueDate: '2026-12-05',
        assignmentType: 'self',
        requiresReview: false,
        status: 'active',
        department: { id: DEPT_ID, name: 'Engineering' },
        team: null,
        creator: { id: 'user-admin', displayName: 'Admin User' },
        progress: { done: 0, total: 1 },
        assignments: [
          {
            id: 'asg-10d',
            status: 'todo',
            employee: { id: EMP_ID, employeeCode: 'BST-10003', fullName: 'Mehedi Alam' },
          },
        ],
        createdAt: tenDaysAgo.toISOString(),
      },
      {
        id: oldTaskId,
        title: 'Legacy Q3 archive task',
        description: 'Created 3 months ago.',
        priority: 'low',
        dueDate: '2026-09-01',
        assignmentType: 'self',
        requiresReview: false,
        status: 'active',
        department: { id: DEPT_ID, name: 'Engineering' },
        team: null,
        creator: { id: 'user-admin', displayName: 'Admin User' },
        progress: { done: 1, total: 1 },
        assignments: [
          {
            id: 'asg-old',
            status: 'done',
            employee: { id: EMP_ID, employeeCode: 'BST-10003', fullName: 'Mehedi Alam' },
          },
        ],
        createdAt: oldDate.toISOString(),
      },
    ];

    const adminSession = {
      user: {
        id: 'user-admin',
        username: 'admin',
        email: 'admin@bistech.io',
        name: 'Admin User',
        accountStatus: 'active' as const,
      },
      employeeId: null,
      roles: ['super_admin'],
      permissions: {
        'task.read': 'org' as const,
        'task.manage': 'org' as const,
        'task.assign': 'org' as const,
        'task.review': 'org' as const,
      },
      csrfToken: 'csrf-8',
    };

    server.use(
      http.get('/api/v1/auth/me', () =>
        HttpResponse.json({
          success: true,
          message: 'OK',
          data: {
            user: adminSession.user,
            employeeId: adminSession.employeeId,
            roles: adminSession.roles,
            permissions: adminSession.permissions,
          },
          meta: null,
        }),
      ),
      http.get('/api/v1/tasks', ({ request }) => {
        const url = new URL(request.url);
        const olderThan = url.searchParams.get('olderThan');
        const createdFrom = url.searchParams.get('createdFrom');
        const createdTo = url.searchParams.get('createdTo');
        const activeList = mockTasks.filter((t) => !deletedIds.includes(t.id));

        const filtered = activeList.filter((t) => {
          const created = new Date(t.createdAt);
          if (olderThan === '1w') {
            const c = new Date();
            c.setUTCDate(c.getUTCDate() - 7);
            return created < c;
          }
          if (olderThan === '2w') {
            const c = new Date();
            c.setUTCDate(c.getUTCDate() - 14);
            return created < c;
          }
          if (olderThan === '1m') {
            const c = new Date();
            c.setUTCMonth(c.getUTCMonth() - 1);
            return created < c;
          }
          if (olderThan === '2m') {
            const c = new Date();
            c.setUTCMonth(c.getUTCMonth() - 2);
            return created < c;
          }
          if (createdFrom && created < new Date(`${createdFrom}T00:00:00.000Z`)) return false;
          if (createdTo && created > new Date(`${createdTo}T23:59:59.999Z`)) return false;
          return true;
        });

        return HttpResponse.json({
          success: true,
          message: 'OK',
          data: filtered,
          meta: null,
        });
      }),
      http.delete('/api/v1/tasks/old', ({ request }) => {
        const url = new URL(request.url);
        purgedOldQuery = url.search;
        const createdFrom = url.searchParams.get('createdFrom');
        const createdTo = url.searchParams.get('createdTo');
        const toDelete = mockTasks.filter((t) => {
          if (deletedIds.includes(t.id)) return false;
          const created = new Date(t.createdAt);
          if (createdFrom && created < new Date(`${createdFrom}T00:00:00.000Z`)) return false;
          if (createdTo && created > new Date(`${createdTo}T23:59:59.999Z`)) return false;
          return true;
        });
        deletedIds.push(...toDelete.map((t) => t.id));
        return HttpResponse.json({
          success: true,
          message: 'Old tasks deleted successfully',
          data: { deletedCount: toDelete.length },
          meta: null,
        });
      }),
      http.delete('/api/v1/tasks/:id', ({ params }) => {
        deletedIds.push(String(params.id));
        return HttpResponse.json({
          success: true,
          message: 'Task deleted successfully',
          data: { id: String(params.id), deleted: true },
          meta: null,
        });
      }),
    );

    render(
      <QueryProvider>
        <AuthProvider initialSession={adminSession}>
          <TasksDashboard />
        </AuthProvider>
      </QueryProvider>,
    );

    // Current Task Dashboard shows ALL active tasks cleanly without hiding older tasks
    await waitFor(() => {
      expect(screen.getByText('Audit onboarding flow')).toBeInTheDocument();
    });
    expect(screen.getByText('Follow up weekly sprint')).toBeInTheDocument();
    expect(screen.getByText('Legacy Q3 archive task')).toBeInTheDocument();

    // Delete recent task cleanly via drawer Delete Task button + confirmation modal
    await user.click(screen.getByText('Audit onboarding flow'));
    const drawer = await screen.findByRole('dialog', {
      name: /Task details: Audit onboarding flow/i,
    });
    expect(within(drawer).getByRole('button', { name: /cancel task/i })).toBeInTheDocument();
    await user.click(within(drawer).getByRole('button', { name: /^delete task$/i }));

    const confirmModal = await screen.findByRole('dialog', { name: /delete task/i });
    const confirmDeleteBtn = within(confirmModal).getByRole('button', { name: /confirm delete/i });
    expect(confirmDeleteBtn).toBeDisabled();
    await user.type(
      within(confirmModal).getByLabelText(/type yes delete this task to confirm/i),
      'yes delete this task',
    );
    expect(confirmDeleteBtn).toBeEnabled();
    await user.click(confirmDeleteBtn);

    await waitFor(() => {
      expect(deletedIds).toContain(recentTaskId);
      expect(screen.queryByText('Audit onboarding flow')).not.toBeInTheDocument();
    });

    // Switch to Delete Old Data tab: defaults to 1 Week (shows both 10-day and 3-month tasks)
    await user.click(screen.getByRole('tab', { name: 'Delete Old Data' }));
    expect(await screen.findByText('Follow up weekly sprint')).toBeInTheDocument();
    expect(screen.getByText('Legacy Q3 archive task')).toBeInTheDocument();

    // Switching preset to 2 Weeks filters out the 10-day task and keeps the 3-month task
    await user.click(screen.getByRole('button', { name: '2 Weeks' }));
    await waitFor(() => {
      expect(screen.queryByText('Follow up weekly sprint')).not.toBeInTheDocument();
      expect(screen.getByText('Legacy Q3 archive task')).toBeInTheDocument();
    });

    // Switch to Custom Range, fill From Date and To Date covering only the 3-month task
    await user.click(screen.getByRole('button', { name: 'Custom Range' }));
    await user.type(screen.getByLabelText('From Date'), toBdDateInput(oldFromBoundary));
    await user.type(screen.getByLabelText('To Date'), toBdDateInput(oldToBoundary));

    const purgeFilteredBtn = await screen.findByRole('button', {
      name: /delete filtered tasks \(1\)/i,
    });
    await user.click(purgeFilteredBtn);

    const purgeModal = await screen.findByRole('dialog', { name: /delete old tasks/i });
    const confirmPurgeBtn = within(purgeModal).getByRole('button', { name: /confirm delete all/i });
    expect(confirmPurgeBtn).toBeDisabled();
    await user.type(
      within(purgeModal).getByLabelText(/type yes delete old tasks to confirm/i),
      'yes delete old tasks',
    );
    expect(confirmPurgeBtn).toBeEnabled();
    await user.click(confirmPurgeBtn);

    await waitFor(() => {
      expect(purgedOldQuery).toBe(
        `?createdFrom=${toIsoDate(oldFromBoundary)}&createdTo=${toIsoDate(oldToBoundary)}`,
      );
      expect(screen.queryByText('Legacy Q3 archive task')).not.toBeInTheDocument();
    });
  });
});
