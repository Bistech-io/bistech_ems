import { z } from 'zod';
import { successEnvelopeSchema } from '@ems/contracts';
import { fetchEmployees } from '@/features/employees/api';
import type { EmployeeItem } from '@/features/employees/types';
import { apiRequest } from '@/lib/api/client';
import { LIST_STALE_MS, REFERENCE_STALE_MS } from '@/lib/api/stale-times';
import type {
  CompanyOverviewMetrics,
  CreateSubTaskPayload,
  CreateTaskPayload,
  DeleteOldTasksFilter,
  ListTasksParams,
  SubTaskItem,
  SubTaskProgress,
  TaskAssignmentStatus,
  TaskCommentItem,
  TaskItem,
  UpdateSubTaskPayload,
  UpdateTaskPayload,
} from './types';

export const subTaskStatusSchema = z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED']);

export const subTaskProgressSchema = z.object({
  total: z.number(),
  completed: z.number(),
  inProgress: z.number(),
  pending: z.number(),
  completionPercentage: z.number(),
});

const taskCreatorSchema = z
  .object({
    id: z.string(),
    displayName: z.string(),
    email: z.string().optional(),
  })
  .nullable()
  .optional();

export const subTaskItemSchema = z.object({
  id: z.string(),
  taskId: z.string(),
  title: z.string(),
  description: z.string().nullable().optional().default(null),
  status: subTaskStatusSchema,
  creator: taskCreatorSchema,
  completedAt: z.string().nullable().optional().default(null),
  createdAt: z.string().default(() => '2026-11-23T00:00:00.000Z'),
  updatedAt: z.string().default(() => '2026-11-23T00:00:00.000Z'),
});

export const taskAssignmentItemSchema = z.object({
  id: z.string(),
  status: z.enum([
    'todo',
    'in_progress',
    'in_review',
    'changes_requested',
    'done',
    'cancelled',
  ]),
  employee: z.object({
    id: z.string(),
    employeeCode: z.string(),
    fullName: z.string(),
  }),
});

export const taskItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable().optional().default(null),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  dueDate: z.string().nullable().optional().default(null),
  assignmentType: z.enum(['self', 'individual', 'team', 'unassigned']),
  requiresReview: z.boolean().default(false),
  status: z.enum(['active', 'cancelled']).default('active'),
  cancelledAt: z.string().nullable().optional(),
  cancelReason: z.string().nullable().optional(),
  department: z
    .object({
      id: z.string(),
      name: z.string(),
    })
    .nullable()
    .optional(),
  team: z
    .object({
      id: z.string(),
      name: z.string(),
    })
    .nullable()
    .optional(),
  creator: taskCreatorSchema,
  progress: z
    .object({
      done: z.number(),
      total: z.number(),
    })
    .optional()
    .default({ done: 0, total: 1 }),
  subTaskProgress: subTaskProgressSchema.optional(),
  subTasks: z.array(subTaskItemSchema).optional(),
  assignments: z.array(taskAssignmentItemSchema).optional(),
  createdAt: z.string().default(() => '2026-11-23T00:00:00.000Z'),
  updatedAt: z.string().optional(),
});

const tasksListResponseSchema = successEnvelopeSchema(z.array(taskItemSchema));
const taskSingleResponseSchema = successEnvelopeSchema(taskItemSchema);
const cancelTaskResponseSchema = successEnvelopeSchema(
  z.object({
    id: z.string(),
    status: z.string(),
    cancelledAt: z.string().optional(),
    cancelReason: z.string().nullable().optional(),
    cancelledAssignmentsCount: z.number().optional(),
  }),
);
const deleteTaskResponseSchema = successEnvelopeSchema(
  z.object({
    id: z.string(),
    deleted: z.boolean().default(true),
  }),
);
const deleteOldTasksResponseSchema = successEnvelopeSchema(
  z.object({
    deletedCount: z.number(),
  }),
);
const assignmentStatusUpdateResponseSchema = successEnvelopeSchema(
  z.object({
    id: z.string(),
    status: z.enum([
      'todo',
      'in_progress',
      'in_review',
      'changes_requested',
      'done',
      'cancelled',
    ]),
    startedAt: z.string().nullable().optional(),
    completedAt: z.string().nullable().optional(),
    updatedAt: z.string().optional(),
  }),
);
const reviewRequestResponseSchema = successEnvelopeSchema(
  z.object({
    taskId: z.string(),
    targetRole: z.enum(['assignee', 'dept_head']),
    notifiedCount: z.number(),
    assignmentStatus: z
      .enum(['todo', 'in_progress', 'in_review', 'changes_requested', 'done', 'cancelled'])
      .optional(),
  }),
);
const createdCommentResponseSchema = successEnvelopeSchema(
  z.object({
    id: z.string(),
    taskId: z.string(),
    body: z.string(),
    author: z
      .object({
        id: z.string().optional(),
        displayName: z.string().optional(),
        email: z.string().optional(),
      })
      .optional(),
    createdAt: z.string(),
  }),
);

const taskAssigneeOptionSchema = z
  .object({
    id: z.string(),
    employeeCode: z.string(),
    firstName: z.string(),
    lastName: z.string(),
    fullName: z.string().optional(),
    employmentStatus: z.enum(['active', 'inactive', 'suspended']).default('active'),
    department: z.object({
      id: z.string(),
      name: z.string(),
    }),
    designation: z.object({
      id: z.string(),
      title: z.string(),
    }),
  })
  .transform(
    (val): EmployeeItem => ({
      id: val.id,
      employeeCode: val.employeeCode,
      firstName: val.firstName,
      lastName: val.lastName,
      fullName: val.fullName ?? `${val.firstName} ${val.lastName}`.trim(),
      workEmail: '',
      phone: null,
      department: val.department,
      designation: val.designation,
      employmentType: 'full_time',
      employmentStatus: val.employmentStatus,
      joiningDate: '',
      user: {
        id: val.id,
        username: val.employeeCode,
        displayName: val.fullName ?? `${val.firstName} ${val.lastName}`.trim(),
        email: '',
        accountStatus: 'active',
        roles: [],
      },
    }),
  );

const taskAssigneesResponseSchema = successEnvelopeSchema(z.array(taskAssigneeOptionSchema));

export async function fetchTaskAssignees(): Promise<EmployeeItem[]> {
  try {
    const res = await apiRequest('/tasks/assignees', {
      method: 'GET',
      staleTimeMs: REFERENCE_STALE_MS,
      schema: taskAssigneesResponseSchema,
    });
    return res.data;
  } catch {
    return fetchEmployees({ status: 'active' });
  }
}

export async function fetchTasks(params?: ListTasksParams): Promise<TaskItem[]> {
  const search = new URLSearchParams();
  if (params?.status) search.set('status', params.status);
  if (params?.priority) search.set('priority', params.priority);
  if (params?.assigneeId) search.set('assigneeId', params.assigneeId);
  if (params?.teamId) search.set('teamId', params.teamId);
  if (params?.departmentId) search.set('departmentId', params.departmentId);
  if (params?.createdBy) search.set('createdBy', params.createdBy);
  if (params?.dueFrom) search.set('dueFrom', params.dueFrom);
  if (params?.dueTo) search.set('dueTo', params.dueTo);
  if (params?.overdue) search.set('overdue', params.overdue);
  if (params?.ageBucket && params.ageBucket !== 'all') search.set('ageBucket', params.ageBucket);
  if (params?.olderThan) search.set('olderThan', params.olderThan);
  if (params?.createdFrom) search.set('createdFrom', params.createdFrom);
  if (params?.createdTo) search.set('createdTo', params.createdTo);
  if (params?.sort) search.set('sort', params.sort);
  if (params?.order) search.set('order', params.order);
  search.set('page', String(params?.page ?? 1));
  search.set('limit', String(params?.limit ?? 100));

  const qs = search.toString();
  const res = await apiRequest(`/tasks${qs ? `?${qs}` : ''}`, {
    method: 'GET',
    staleTimeMs: LIST_STALE_MS,
    schema: tasksListResponseSchema,
  });
  return res.data;
}

const myTaskAssignmentRowSchema = z.object({
  assignmentId: z.string(),
  status: z.enum([
    'todo',
    'in_progress',
    'in_review',
    'changes_requested',
    'done',
    'cancelled',
  ]),
  task: z.object({
    id: z.string(),
    title: z.string(),
    description: z.string().nullable().optional().default(null),
    priority: z.enum(['low', 'medium', 'high', 'urgent']),
    dueDate: z.string().nullable().optional().default(null),
    assignmentType: z.enum(['self', 'individual', 'team', 'unassigned']),
    requiresReview: z.boolean().default(false),
    department: z
      .object({ id: z.string(), name: z.string() })
      .nullable()
      .optional(),
    team: z
      .object({ id: z.string(), name: z.string() })
      .nullable()
      .optional(),
    creator: taskCreatorSchema,
  }),
});

const myTasksResponseSchema = successEnvelopeSchema(z.array(myTaskAssignmentRowSchema));

const reducedBoardCardSchema = z.object({
  id: z.string(),
  title: z.string(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional().default('medium'),
  status: z.enum(['todo', 'in_progress', 'in_review', 'done']),
  dueDate: z.string().nullable().optional().default(null),
  creator: taskCreatorSchema,
  assignees: z.array(z.string()).default([]),
});

const reducedBoardResponseSchema = successEnvelopeSchema(z.array(reducedBoardCardSchema));

const commentItemDtoSchema = z.object({
  id: z.string(),
  kind: z.enum(['comment', 'suggestion', 'review_request']).optional().default('comment'),
  body: z.string(),
  createdAt: z.string(),
  author: z
    .object({
      displayName: z.string().optional(),
      name: z.string().optional(),
    })
    .optional(),
  authorName: z.string().optional(),
});

const commentsListResponseSchema = successEnvelopeSchema(z.array(commentItemDtoSchema));

export async function fetchMyTasks(employeeId?: string | null): Promise<TaskItem[]> {
  try {
    const res = await apiRequest('/tasks/me?limit=100', {
      method: 'GET',
      staleTimeMs: LIST_STALE_MS,
      schema: myTasksResponseSchema,
    });
    return res.data.map((row) => ({
      id: row.task.id,
      title: row.task.title,
      description: row.task.description,
      priority: row.task.priority,
      dueDate: row.task.dueDate,
      assignmentType: row.task.assignmentType,
      requiresReview: row.task.requiresReview,
      status: 'active',
      department: row.task.department,
      team: row.task.team,
      creator: row.task.creator ?? null,
      progress: { done: row.status === 'done' ? 1 : 0, total: 1 },
      assignments: [
        {
          id: row.assignmentId,
          status: row.status,
          employee: {
            id: employeeId ?? 'me',
            employeeCode: '',
            fullName: 'Me',
          },
        },
      ],
      createdAt: row.task.dueDate ?? '2026-11-23T00:00:00.000Z',
    }));
  } catch {
    return fetchTasks(employeeId ? { assigneeId: employeeId } : undefined);
  }
}

export async function fetchDepartmentTaskBoard(
  departmentId?: string | null,
): Promise<TaskItem[]> {
  try {
    const qs = departmentId ? `?departmentId=${encodeURIComponent(departmentId)}` : '';
    const res = await apiRequest(`/tasks/board/department${qs}`, {
      method: 'GET',
      staleTimeMs: LIST_STALE_MS,
      schema: reducedBoardResponseSchema,
    });
    return res.data.map((card) => ({
      id: card.id,
      title: card.title,
      description: null,
      priority: card.priority,
      dueDate: card.dueDate,
      assignmentType: 'individual',
      requiresReview: false,
      status: 'active',
      creator: card.creator ?? null,
      progress: { done: card.status === 'done' ? 1 : 0, total: Math.max(1, card.assignees.length) },
      boardStatus: card.status,
      assigneeNames: card.assignees,
      createdAt: card.dueDate ?? '2026-11-23T00:00:00.000Z',
    }));
  } catch {
    return fetchTasks(departmentId ? { departmentId } : undefined);
  }
}

export async function fetchTeamTaskBoard(teamId?: string | null): Promise<TaskItem[]> {
  try {
    const qs = teamId ? `?teamId=${encodeURIComponent(teamId)}` : '';
    const res = await apiRequest(`/tasks/board/team${qs}`, {
      method: 'GET',
      staleTimeMs: LIST_STALE_MS,
      schema: reducedBoardResponseSchema,
    });
    return res.data.map((card) => ({
      id: card.id,
      title: card.title,
      description: null,
      priority: card.priority,
      dueDate: card.dueDate,
      assignmentType: 'team',
      requiresReview: false,
      status: 'active',
      creator: card.creator ?? null,
      progress: { done: card.status === 'done' ? 1 : 0, total: Math.max(1, card.assignees.length) },
      boardStatus: card.status,
      assigneeNames: card.assignees,
      createdAt: card.dueDate ?? '2026-11-23T00:00:00.000Z',
    }));
  } catch {
    return fetchTasks(teamId ? { teamId } : undefined);
  }
}

export async function fetchTaskComments(taskId: string): Promise<TaskCommentItem[]> {
  try {
    const res = await apiRequest(`/tasks/${taskId}/comments?limit=50`, {
      method: 'GET',
      schema: commentsListResponseSchema,
    });
    return res.data.map((item) => ({
      id: item.id,
      authorName: item.authorName ?? item.author?.displayName ?? item.author?.name ?? 'Team Member',
      kind: item.kind,
      body: item.body,
      createdAt: item.createdAt.slice(0, 10),
    }));
  } catch {
    return [];
  }
}

export async function fetchTaskById(taskId: string): Promise<TaskItem> {
  const res = await apiRequest(`/tasks/${taskId}`, {
    method: 'GET',
    schema: taskSingleResponseSchema,
  });
  return res.data;
}

export async function createTask(
  payload: CreateTaskPayload,
  idempotencyKey?: string,
): Promise<TaskItem> {
  const res = await apiRequest('/tasks', {
    method: 'POST',
    body: payload,
    headers: idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined,
    schema: taskSingleResponseSchema,
  });
  return res.data;
}

export async function updateTask(
  taskId: string,
  payload: UpdateTaskPayload,
): Promise<TaskItem> {
  const res = await apiRequest(`/tasks/${taskId}`, {
    method: 'PATCH',
    body: payload,
    schema: taskSingleResponseSchema,
  });
  return res.data;
}

export async function cancelTask(
  taskId: string,
  reason: string,
): Promise<{ id: string; status: string }> {
  const res = await apiRequest(`/tasks/${taskId}/cancel`, {
    method: 'POST',
    body: { reason },
    schema: cancelTaskResponseSchema,
  });
  return res.data;
}

export async function deleteTask(
  taskId: string,
): Promise<{ id: string; deleted: boolean }> {
  const res = await apiRequest(`/tasks/${taskId}`, {
    method: 'DELETE',
    schema: deleteTaskResponseSchema,
  });
  return res.data;
}

export async function deleteOldTasks(
  filter?: DeleteOldTasksFilter,
): Promise<{ deletedCount: number }> {
  const search = new URLSearchParams();
  if (filter?.olderThan) search.set('olderThan', filter.olderThan);
  if (filter?.createdFrom) search.set('createdFrom', filter.createdFrom);
  if (filter?.createdTo) search.set('createdTo', filter.createdTo);
  const qs = search.toString();

  const res = await apiRequest(`/tasks/old${qs ? `?${qs}` : ''}`, {
    method: 'DELETE',
    schema: deleteOldTasksResponseSchema,
  });
  return res.data;
}

export async function assignTaskEmployee(
  taskId: string,
  assigneeId: string,
): Promise<TaskItem> {
  const res = await apiRequest(`/tasks/${taskId}/assign`, {
    method: 'POST',
    body: { assigneeId },
    schema: taskSingleResponseSchema,
  });
  return res.data;
}

export async function updateTaskAssignmentStatus(
  taskId: string,
  assignmentId: string,
  status: TaskAssignmentStatus,
  note?: string,
) {
  const res = await apiRequest(`/tasks/${taskId}/assignments/${assignmentId}/status`, {
    method: 'PATCH',
    body: { status, ...(note ? { note } : {}) },
    schema: assignmentStatusUpdateResponseSchema,
  });
  return res.data;
}

export async function submitTaskReviewRequest(
  taskId: string,
  payload: {
    targetRole: 'assignee' | 'dept_head';
    targetEmployeeId?: string;
    note?: string;
  },
) {
  const res = await apiRequest(`/tasks/${taskId}/review`, {
    method: 'POST',
    body: payload,
    schema: reviewRequestResponseSchema,
  });
  return res.data;
}

const subTasksListResponseSchema = successEnvelopeSchema(
  z.object({
    items: z.array(subTaskItemSchema),
    progress: subTaskProgressSchema,
  }),
);
const subTaskMutationResponseSchema = successEnvelopeSchema(
  subTaskItemSchema.extend({
    progress: subTaskProgressSchema,
  }),
);
const subTaskDeleteResponseSchema = successEnvelopeSchema(
  z.object({
    id: z.string(),
    taskId: z.string(),
    progress: subTaskProgressSchema,
  }),
);

export async function fetchTaskSubTasks(
  taskId: string,
): Promise<{ items: SubTaskItem[]; progress: SubTaskProgress }> {
  const res = await apiRequest(`/tasks/${taskId}/sub-tasks`, {
    method: 'GET',
    schema: subTasksListResponseSchema,
  });
  return res.data;
}

export async function createTaskSubTask(
  taskId: string,
  payload: CreateSubTaskPayload,
): Promise<SubTaskItem & { progress: SubTaskProgress }> {
  const res = await apiRequest(`/tasks/${taskId}/sub-tasks`, {
    method: 'POST',
    body: payload,
    schema: subTaskMutationResponseSchema,
  });
  return res.data;
}

export async function updateTaskSubTask(
  taskId: string,
  subTaskId: string,
  payload: UpdateSubTaskPayload,
): Promise<SubTaskItem & { progress: SubTaskProgress }> {
  const res = await apiRequest(`/tasks/${taskId}/sub-tasks/${subTaskId}`, {
    method: 'PATCH',
    body: payload,
    schema: subTaskMutationResponseSchema,
  });
  return res.data;
}

export async function deleteTaskSubTask(
  taskId: string,
  subTaskId: string,
): Promise<{ id: string; taskId: string; progress: SubTaskProgress }> {
  const res = await apiRequest(`/tasks/${taskId}/sub-tasks/${subTaskId}`, {
    method: 'DELETE',
    schema: subTaskDeleteResponseSchema,
  });
  return res.data;
}

export async function postTaskComment(
  taskId: string,
  payload: {
    kind: 'comment' | 'suggestion';
    body: string;
  },
) {
  const res = await apiRequest(`/tasks/${taskId}/comments`, {
    method: 'POST',
    body: payload,
    schema: createdCommentResponseSchema,
  });
  return res.data;
}

const companyDashboardMetricsSchema = z.object({
  workforce: z
    .object({
      activeEmployees: z.number().default(0),
    })
    .optional(),
  todayAttendance: z
    .object({
      attendanceRatePercent: z.number().default(0),
    })
    .optional(),
  tasks: z
    .object({
      openCount: z.number().default(0),
      overdueCount: z.number().default(0),
      completionRatePercent: z.number().default(0),
    })
    .optional(),
  governance: z
    .object({
      totalDepartments: z.number().default(0),
      departmentsWithHead: z.number().default(0),
      pendingReviewsCount: z.number().default(0),
    })
    .optional(),
});

const companyDashboardResponseSchema = successEnvelopeSchema(companyDashboardMetricsSchema);

const summaryDashboardResponseSchema = successEnvelopeSchema(
  z.object({
    primaryRole: z.string().optional(),
    company: companyDashboardMetricsSchema.nullable().optional(),
    hr: companyDashboardMetricsSchema.nullable().optional(),
  }),
);

export async function fetchCompanyAndSummaryOverview(
  isSuperAdmin: boolean,
): Promise<CompanyOverviewMetrics | null> {
  if (isSuperAdmin) {
    try {
      const companyRes = await apiRequest('/dashboard/company', {
        method: 'GET',
        schema: companyDashboardResponseSchema,
      });
      const d = companyRes.data;
      return {
        activeEmployees: d.workforce?.activeEmployees ?? 0,
        attendanceRatePercent: d.todayAttendance?.attendanceRatePercent ?? 0,
        openTasksCount: d.tasks?.openCount ?? 0,
        overdueTasksCount: d.tasks?.overdueCount ?? 0,
        completionRatePercent: d.tasks?.completionRatePercent ?? 0,
        totalDepartments: d.governance?.totalDepartments ?? 0,
        departmentsWithHead: d.governance?.departmentsWithHead ?? 0,
        pendingReviewsCount: d.governance?.pendingReviewsCount ?? 0,
      };
    } catch {
      // Fallback to /dashboard/summary below
    }
  }

  try {
    const summaryRes = await apiRequest('/dashboard/summary', {
      method: 'GET',
      schema: summaryDashboardResponseSchema,
    });
    const d = summaryRes.data.company ?? summaryRes.data.hr;
    if (!d) return null;
    return {
      activeEmployees: d.workforce?.activeEmployees ?? 0,
      attendanceRatePercent: d.todayAttendance?.attendanceRatePercent ?? 0,
      openTasksCount: d.tasks?.openCount ?? 0,
      overdueTasksCount: d.tasks?.overdueCount ?? 0,
      completionRatePercent: d.tasks?.completionRatePercent ?? 0,
      totalDepartments: d.governance?.totalDepartments ?? 0,
      departmentsWithHead: d.governance?.departmentsWithHead ?? 0,
      pendingReviewsCount: d.governance?.pendingReviewsCount ?? 0,
    };
  } catch {
    return null;
  }
}

