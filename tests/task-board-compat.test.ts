import { describe, expect, it } from 'vitest';
import { authMeDataSchema, ERROR_CODE_HTTP_STATUS } from '@ems/contracts';
import { graphSchema } from '@/features/task-board/api';

describe('task board API compatibility', () => {
  it('accepts a session that holds the task board permissions', () => {
    const result = authMeDataSchema.safeParse({
      user: {
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Test Employee',
        username: 'test.employee',
        email: 'test.employee@example.com',
        accountStatus: 'active',
      },
      employeeId: '22222222-2222-4222-8222-222222222222',
      roles: ['employee'],
      permissions: { 'task.board.org': 'org', 'project.create': 'department' },
      csrfToken: 'test-token',
    });
    expect(result.error?.issues ?? []).toEqual([]);
  });

  it('accepts a ticket without an assignee', () => {
    const result = graphSchema.safeParse({
      projects: [],
      links: [],
      tickets: [
        {
          id: 'task-1',
          ref: null,
          title: 'Ticket without an assignee',
          priority: 'medium',
          status: 'todo',
          percentDone: 0,
          dueDate: null,
          projectId: null,
          phaseId: null,
          department: { id: 'd1', name: 'Engineering' },
          assignees: [],
          canEdit: true,
          position: null,
        },
      ],
    });
    expect(result.error?.issues ?? []).toEqual([]);
  });

  it.each(['DEPENDENCY_LOOP', 'PROJECT_CHANGED', 'PROJECT_NOT_FINISHED'] as const)(
    'knows the %s conflict',
    (code) => {
      expect(ERROR_CODE_HTTP_STATUS[code]).toBe(409);
    },
  );
});
