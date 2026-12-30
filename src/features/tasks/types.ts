export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type TaskAssignmentType = 'self' | 'individual' | 'team' | 'unassigned';

export type TaskLifecycleStatus = 'active' | 'cancelled';

export type TaskAssignmentStatus =
  | 'todo'
  | 'in_progress'
  | 'in_review'
  | 'changes_requested'
  | 'done'
  | 'cancelled';

export type SubTaskStatus = 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';

export interface SubTaskProgress {
  total: number;
  completed: number;
  inProgress: number;
  pending: number;
  completionPercentage: number;
}

export interface SubTaskItem {
  id: string;
  taskId: string;
  title: string;
  description: string | null;
  status: SubTaskStatus;
  creator?: {
    id: string;
    displayName: string;
    email?: string;
  } | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateSubTaskPayload {
  title: string;
  description?: string | null;
  status?: SubTaskStatus;
}

export interface UpdateSubTaskPayload {
  title?: string;
  description?: string | null;
  status?: SubTaskStatus;
}

export interface TaskAssignmentItem {
  id: string;
  status: TaskAssignmentStatus;
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
  };
}

export interface TaskCommentItem {
  id: string;
  authorName: string;
  authorRole?: string;
  kind: 'comment' | 'suggestion' | 'review_request';
  body: string;
  createdAt: string;
}

export interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  dueDate: string | null;
  assignmentType: TaskAssignmentType;
  requiresReview: boolean;
  status: TaskLifecycleStatus;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  department?: {
    id: string;
    name: string;
  } | null;
  team?: {
    id: string;
    name: string;
  } | null;
  creator?: {
    id: string;
    displayName: string;
    email?: string;
  } | null;
  progress: {
    done: number;
    total: number;
  };
  subTaskProgress?: SubTaskProgress;
  subTasks?: SubTaskItem[];
  boardStatus?: TaskAssignmentStatus;
  assigneeNames?: string[];
  assignments?: TaskAssignmentItem[];
  createdAt: string;
  updatedAt?: string;
}

export interface CreateTaskPayload {
  title: string;
  description?: string;
  priority: TaskPriority;
  dueDate?: string;
  assignmentType: TaskAssignmentType;
  assigneeId?: string;
  assigneeIds?: string[];
  teamId?: string;
  requiresReview?: boolean;
  subTasks?: CreateSubTaskPayload[];
}

export interface UpdateTaskPayload {
  title?: string;
  description?: string | null;
  priority?: TaskPriority;
  dueDate?: string | null;
  requiresReview?: boolean;
}

export type TaskOlderThanRange = '1w' | '2w' | '1m' | '2m';

export interface DeleteOldTasksFilter {
  olderThan?: TaskOlderThanRange;
  createdFrom?: string;
  createdTo?: string;
}

export interface ListTasksParams {
  status?: TaskLifecycleStatus;
  priority?: TaskPriority;
  assigneeId?: string;
  teamId?: string;
  departmentId?: string;
  createdBy?: string;
  dueFrom?: string;
  dueTo?: string;
  overdue?: 'true' | 'false';
  ageBucket?: 'recent' | 'older' | 'all';
  olderThan?: TaskOlderThanRange;
  createdFrom?: string;
  createdTo?: string;
  sort?: 'dueDate' | 'priority' | 'createdAt';
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface CompanyOverviewMetrics {
  activeEmployees: number;
  attendanceRatePercent: number;
  openTasksCount: number;
  overdueTasksCount: number;
  completionRatePercent: number;
  totalDepartments: number;
  departmentsWithHead: number;
  pendingReviewsCount: number;
}

