'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  Archive,
  Building2,
  Calendar,
  CheckCircle2,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  Layers,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import { BangladeshDateInput } from '@/components/ui/bangladesh-date-input';
import { fetchDepartments } from '@/features/employees/api';
import type { DepartmentOption, EmployeeItem } from '@/features/employees/types';
import { formatApiErrorMessage } from '@/lib/api/errors';
import { can } from '@/lib/auth/permissions';
import { useDeferredMount } from '@/lib/ui/use-deferred-mount';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import {
  assignTaskEmployee,
  deleteOldTasks,
  fetchCompanyAndSummaryOverview,
  fetchDepartmentTaskBoard,
  fetchMyTasks,
  fetchTaskAssignees,
  fetchTaskById,
  fetchTasks,
  fetchTeamTaskBoard,
  updateTaskAssignmentStatus,
} from '../api';
import type {
  CompanyOverviewMetrics,
  DeleteOldTasksFilter,
  SubTaskItem,
  SubTaskProgress,
  TaskAssignmentStatus,
  TaskCommentItem,
  TaskItem,
  TaskOlderThanRange,
  TaskPriority,
} from '../types';
import { SubTaskProgressBar } from './sub-task-progress-bar';
import { ASSIGNMENT_STATUS_STYLES, TASK_PRIORITY_STYLES } from './task-badge-styles';

const CreateTaskModal = dynamic(
  () => import('./create-task-modal').then((mod) => mod.CreateTaskModal),
  { ssr: false },
);
const TaskDetailDrawer = dynamic(
  () => import('./task-detail-drawer').then((mod) => mod.TaskDetailDrawer),
  { ssr: false },
);
const ConfirmDeleteTaskModal = dynamic(
  () => import('./confirm-delete-task-modal').then((mod) => mod.ConfirmDeleteTaskModal),
  { ssr: false },
);

const EASE = [0.22, 1, 0.36, 1] as const;

function getLifecycleProgress(
  status: TaskAssignmentStatus,
  progress: { done: number; total: number },
): {
  percentage: number;
  label: string;
  barClass: string;
  pillClass: string;
} {
  if (status === 'cancelled') {
    return {
      percentage: 0,
      label: 'Cancelled',
      barClass: 'from-[#6E8078] to-[#6E8078]',
      pillClass: 'bg-[#EF4444]/15 text-[#FCA5A5]',
    };
  }
  if (progress.total > 1) {
    const pct = Math.max(0, Math.min(100, Math.round((progress.done / progress.total) * 100)));
    return {
      percentage: pct,
      label: `Assignees ${progress.done}/${progress.total}`,
      barClass:
        pct === 100
          ? 'from-[#2E8B57] via-[#4CAF7D] to-[#6EE7B7] shadow-[0_0_12px_-1px_rgba(76,175,125,0.65)]'
          : 'from-[#0EA5E9] via-[#38BDF8] to-[#4CAF7D] shadow-[0_0_12px_-1px_rgba(56,189,248,0.55)]',
      pillClass:
        pct === 100
          ? 'bg-[#1F5C3A]/50 text-[#4CAF7D]'
          : 'bg-[#38BDF8]/15 text-[#38BDF8]',
    };
  }
  switch (status) {
    case 'done':
      return {
        percentage: 100,
        label: 'Completed',
        barClass:
          'from-[#2E8B57] via-[#4CAF7D] to-[#6EE7B7] shadow-[0_0_12px_-1px_rgba(76,175,125,0.65)]',
        pillClass: 'bg-[#1F5C3A]/50 text-[#4CAF7D]',
      };
    case 'in_review':
      return {
        percentage: 80,
        label: 'In Review',
        barClass:
          'from-[#2E8B57] via-[#3CA36E] to-[#5EEAD4] shadow-[0_0_12px_-1px_rgba(76,175,125,0.55)]',
        pillClass: 'bg-[#1F5C3A]/50 text-[#4CAF7D]',
      };
    case 'changes_requested':
      return {
        percentage: 60,
        label: 'Changes Requested',
        barClass:
          'from-[#D97706] via-[#F59E0B] to-[#FCD34D] shadow-[0_0_12px_-1px_rgba(245,158,11,0.55)]',
        pillClass: 'bg-[#F59E0B]/15 text-[#F59E0B]',
      };
    case 'in_progress':
      return {
        percentage: 45,
        label: 'In Progress',
        barClass:
          'from-[#0284C7] via-[#38BDF8] to-[#4CAF7D] shadow-[0_0_12px_-1px_rgba(56,189,248,0.55)]',
        pillClass: 'bg-[#38BDF8]/15 text-[#38BDF8]',
      };
    case 'todo':
    default:
      return {
        percentage: 0,
        label: 'Not Started',
        barClass: 'from-[#4CAF7D] to-[#4CAF7D]',
        pillClass: 'bg-[#1A2420] text-[#A3B3AC]',
      };
  }
}

function isDateOverdue(dueDate: string | null | undefined, status: TaskAssignmentStatus): boolean {
  if (!dueDate || status === 'done' || status === 'cancelled') return false;
  const parsed = new Date(`${dueDate}T23:59:59`);
  if (Number.isNaN(parsed.getTime())) return false;
  return parsed.getTime() < Date.now();
}

type DeleteOldRangeOption = TaskOlderThanRange | 'custom';

const DELETE_OLD_RANGE_OPTIONS: Array<{
  id: DeleteOldRangeOption;
  label: string;
}> = [
  { id: '1w', label: '1 Week' },
  { id: '2w', label: '2 Weeks' },
  { id: '1m', label: '1 Month' },
  { id: '2m', label: '2 Months' },
  { id: 'custom', label: 'Custom Range' },
];

function getCutoffForRange(range: TaskOlderThanRange): Date {
  const cutoff = new Date();
  switch (range) {
    case '1w':
      cutoff.setUTCDate(cutoff.getUTCDate() - 7);
      break;
    case '2w':
      cutoff.setUTCDate(cutoff.getUTCDate() - 14);
      break;
    case '1m':
      cutoff.setUTCMonth(cutoff.getUTCMonth() - 1);
      break;
    case '2m':
      cutoff.setUTCMonth(cutoff.getUTCMonth() - 2);
      break;
  }
  return cutoff;
}

function matchesDeleteOldFilter(
  createdAtIso: string,
  preset: DeleteOldRangeOption,
  customFrom: string,
  customTo: string,
): boolean {
  const created = new Date(createdAtIso);
  if (Number.isNaN(created.getTime())) return false;

  if (preset !== 'custom') {
    return created < getCutoffForRange(preset);
  }

  if (!customFrom && !customTo) return false;
  if (customFrom && customTo && customFrom > customTo) return false;
  if (customFrom && created < new Date(`${customFrom}T00:00:00.000Z`)) return false;
  if (customTo && created > new Date(`${customTo}T23:59:59.999Z`)) return false;
  return true;
}

type TaskViewTab =
  | 'current'
  | 'me'
  | 'team_dept'
  | 'dept_assign'
  | 'dept_team'
  | 'admin_full'
  | 'old_data';

export function TasksDashboard() {
  const { user, session, activeRole } = useAuth();
  const currentUserId = session?.user.id ?? user?.userId ?? '';
  const currentEmployeeId = session?.employeeId ?? null;
  const currentUserName = session?.user.name ?? user?.name ?? 'Team Member';

  const isStrictSuperAdmin =
    activeRole === 'super_admin' || Boolean(user?.roles?.includes('super_admin'));
  const isSuperAdmin =
    isStrictSuperAdmin || can(user, 'task.read', 'org') || can(user, 'task.manage', 'org');
  const isHrManager = activeRole === 'hr_manager';
  const isDeptHead =
    activeRole === 'dept_head' ||
    (!isSuperAdmin && (can(user, 'task.manage', 'department') || can(user, 'task.assign', 'department')));

  const canAssignOthers = true;
  const canManageAll =
    isSuperAdmin || isDeptHead || can(user, 'task.manage', 'department');

  const [activeTab, setActiveTab] = useState<TaskViewTab>('current');
  const tabTrackRef = useRef<HTMLDivElement | null>(null);
  const tabButtonRefs = useRef<Partial<Record<TaskViewTab, HTMLButtonElement | null>>>({});
  const [tabScrollEdges, setTabScrollEdges] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });

  const syncTabScrollEdges = useCallback(() => {
    const el = tabTrackRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    const left = el.scrollLeft > 6;
    const right = maxScroll > 6 && el.scrollLeft < maxScroll - 6;
    setTabScrollEdges((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right },
    );
  }, []);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => syncTabScrollEdges());
    window.addEventListener('resize', syncTabScrollEdges);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncTabScrollEdges);
    };
  }, [syncTabScrollEdges, isSuperAdmin, isHrManager, isDeptHead, isStrictSuperAdmin]);

  const handleSelectTab = useCallback((tabId: TaskViewTab) => {
    setActiveTab(tabId);
    const btn = tabButtonRefs.current[tabId];
    if (btn && typeof btn.scrollIntoView === 'function') {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, []);

  const nudgeTabScroll = useCallback((direction: 'left' | 'right') => {
    const el = tabTrackRef.current;
    if (!el) return;
    const delta = Math.max(160, Math.round(el.clientWidth * 0.65));
    if (typeof el.scrollBy === 'function') {
      el.scrollBy({ left: direction === 'left' ? -delta : delta, behavior: 'smooth' });
    } else {
      el.scrollLeft += direction === 'left' ? -delta : delta;
    }
  }, []);
  const [allTasks, setAllTasks] = useState<TaskItem[]>([]);
  const [oldArchiveTasks, setOldArchiveTasks] = useState<TaskItem[]>([]);
  const [loadedArchiveKey, setLoadedArchiveKey] = useState<string | null>(null);
  const [oldRangePreset, setOldRangePreset] = useState<DeleteOldRangeOption>('1w');
  const [customFromDate, setCustomFromDate] = useState('');
  const [customToDate, setCustomToDate] = useState('');
  const [myTasks, setMyTasks] = useState<TaskItem[]>([]);
  const [departmentBoardTasks, setDepartmentBoardTasks] = useState<TaskItem[]>([]);
  const [teamBoardTasks, setTeamBoardTasks] = useState<TaskItem[]>([]);
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [companyOverview, setCompanyOverview] = useState<CompanyOverviewMetrics | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [updatingInlineTaskId, setUpdatingInlineTaskId] = useState<string | null>(null);
  const [purgeOldModalOpen, setPurgeOldModalOpen] = useState(false);
  const [isPurgingOld, setIsPurgingOld] = useState(false);

  const customRangeError =
    oldRangePreset === 'custom' &&
    customFromDate &&
    customToDate &&
    customFromDate > customToDate
      ? 'From Date must be on or before To Date.'
      : null;

  const activeDeleteOldFilter = useMemo<DeleteOldTasksFilter | null>(() => {
    if (oldRangePreset !== 'custom') {
      return { olderThan: oldRangePreset };
    }
    if ((!customFromDate && !customToDate) || customRangeError) {
      return null;
    }
    return {
      ...(customFromDate ? { createdFrom: customFromDate } : {}),
      ...(customToDate ? { createdTo: customToDate } : {}),
    };
  }, [oldRangePreset, customFromDate, customToDate, customRangeError]);

  const activeRangeSummaryLabel = useMemo(() => {
    if (oldRangePreset === 'custom') {
      if (customFromDate && customToDate) return `${customFromDate} to ${customToDate}`;
      if (customFromDate) return `From ${customFromDate}`;
      if (customToDate) return `Up to ${customToDate}`;
      return 'Custom Date Range';
    }
    const found = DELETE_OLD_RANGE_OPTIONS.find((opt) => opt.id === oldRangePreset);
    return `Older than ${found?.label ?? oldRangePreset}`;
  }, [oldRangePreset, customFromDate, customToDate]);

  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | ''>('');
  const [statusFilter, setStatusFilter] = useState<TaskAssignmentStatus | ''>('');
  const [departmentFilter, setDepartmentFilter] = useState('');

  // Status & comments map per task ID so user can update status and post comments/suggestions live
  const [taskStatusMap, setTaskStatusMap] = useState<Record<string, TaskAssignmentStatus>>({});
  const [taskCommentsMap, setTaskCommentsMap] = useState<Record<string, TaskCommentItem[]>>({});
  const [taskAssigneeOverrideMap, setTaskAssigneeOverrideMap] = useState<
    Record<string, EmployeeItem>
  >({});

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const mountCreateModal = useDeferredMount(createModalOpen);
  const mountTaskDrawer = useDeferredMount(selectedTask !== null);
  const mountPurgeModal = useDeferredMount(purgeOldModalOpen);
  const lastDeepLinkedTaskIdRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      fetchTasks({ limit: 100 }).catch(() => [] as TaskItem[]),
      fetchMyTasks(currentEmployeeId).catch(() => [] as TaskItem[]),
      fetchDepartmentTaskBoard().catch(() => [] as TaskItem[]),
      fetchTeamTaskBoard().catch(() => [] as TaskItem[]),
      fetchTaskAssignees().catch(() => [] as EmployeeItem[]),
      fetchDepartments().catch(() => [] as DepartmentOption[]),
      isSuperAdmin || isHrManager
        ? fetchCompanyAndSummaryOverview(isSuperAdmin).catch(() => null)
        : Promise.resolve(null),
    ])
      .then(([tasksList, myList, deptList, teamList, empList, deptOpts, overview]) => {
        if (cancelled) return;
        setAllTasks(tasksList);
        setMyTasks(myList);
        setDepartmentBoardTasks(deptList);
        setTeamBoardTasks(teamList);
        setEmployees(empList);
        setDepartments(deptOpts);
        setCompanyOverview(overview);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentEmployeeId, isSuperAdmin, isHrManager]);

  const openTaskById = useCallback(
    (taskId: string) => {
      const pool = [...allTasks, ...myTasks, ...departmentBoardTasks, ...teamBoardTasks];
      const existing = pool.find((item) => item.id === taskId);
      if (existing) {
        setSelectedTask(existing);
        return;
      }
      void fetchTaskById(taskId)
        .then((fetched) => {
          setSelectedTask(fetched);
        })
        .catch(() => {
          // Ignore deep link if task no longer exists or is inaccessible.
        });
    },
    [allTasks, myTasks, departmentBoardTasks, teamBoardTasks],
  );

  useEffect(() => {
    if (isLoading || typeof window === 'undefined') return;
    const taskId = new URLSearchParams(window.location.search).get('taskId');
    if (!taskId || lastDeepLinkedTaskIdRef.current === taskId) return;
    lastDeepLinkedTaskIdRef.current = taskId;
    openTaskById(taskId);
  }, [isLoading, openTaskById]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOpenTaskEvent = (event: Event) => {
      const taskId = (event as CustomEvent<{ taskId?: string }>).detail?.taskId;
      if (taskId) {
        lastDeepLinkedTaskIdRef.current = taskId;
        openTaskById(taskId);
      }
    };
    window.addEventListener('ems:open-task', handleOpenTaskEvent);
    return () => window.removeEventListener('ems:open-task', handleOpenTaskEvent);
  }, [openTaskById]);

  const archiveFilterKey =
    activeTab === 'old_data' && isStrictSuperAdmin && activeDeleteOldFilter
      ? JSON.stringify(activeDeleteOldFilter)
      : null;
  const isLoadingOldArchive = archiveFilterKey !== null && loadedArchiveKey !== archiveFilterKey;

  useEffect(() => {
    if (!archiveFilterKey || !activeDeleteOldFilter) return;

    let cancelled = false;

    fetchTasks({ limit: 100, ...activeDeleteOldFilter })
      .then((list) => {
        if (!cancelled) setOldArchiveTasks(list);
      })
      .catch(() => {
        if (!cancelled) setOldArchiveTasks([]);
      })
      .finally(() => {
        if (!cancelled) setLoadedArchiveKey(archiveFilterKey);
      });

    return () => {
      cancelled = true;
    };
  }, [archiveFilterKey, activeDeleteOldFilter]);

  const deriveTaskStatus = useCallback(
    (task: TaskItem): TaskAssignmentStatus => {
      const override = taskStatusMap[task.id];
      if (override) return override;

      if (task.status === 'cancelled') return 'cancelled';
      if (task.assignments && task.assignments.length > 0) {
        const own = currentEmployeeId
          ? task.assignments.find((a) => a.employee.id === currentEmployeeId)
          : null;
        if (own) return own.status;
        return task.assignments[0].status;
      }

      if (task.boardStatus) {
        return task.boardStatus;
      }

      if (task.progress.total > 0 && task.progress.done >= task.progress.total) {
        return 'done';
      }
      if (task.progress.done > 0) {
        return 'in_progress';
      }
      return 'todo';
    },
    [taskStatusMap, currentEmployeeId],
  );

  const availableTabs = useMemo(() => {
    const tabs: { id: TaskViewTab; label: string }[] = [
      { id: 'current', label: 'Current Task Dashboard' },
      { id: 'me', label: 'My Tasks' },
      { id: 'team_dept', label: 'My Team & Department' },
      { id: 'dept_assign', label: 'Task Assign' },
    ];

    if (isDeptHead || isSuperAdmin) {
      tabs.push({ id: 'dept_team', label: 'Team Task Dashboard' });
    }

    if (isSuperAdmin) {
      tabs.push({ id: 'admin_full', label: 'Full Task Dashboard' });
    }

    if (isStrictSuperAdmin) {
      tabs.push({ id: 'old_data', label: 'Delete Old Data' });
    }

    return tabs;
  }, [isDeptHead, isSuperAdmin, isStrictSuperAdmin]);

  const oldFilteredTasks = useMemo(() => {
    const byId = new Map<string, TaskItem>();
    for (const t of oldArchiveTasks) {
      if (matchesDeleteOldFilter(t.createdAt, oldRangePreset, customFromDate, customToDate)) {
        byId.set(t.id, t);
      }
    }
    for (const t of allTasks) {
      if (matchesDeleteOldFilter(t.createdAt, oldRangePreset, customFromDate, customToDate)) {
        byId.set(t.id, t);
      }
    }
    return Array.from(byId.values());
  }, [allTasks, oldArchiveTasks, oldRangePreset, customFromDate, customToDate]);

  const sourceTasksForTab = useMemo(() => {
    switch (activeTab) {
      case 'old_data':
        return oldFilteredTasks;
      case 'me':
        return myTasks.filter((t) => {
          if (!currentEmployeeId && !currentUserId) return true;
          if (t.creator?.id === currentUserId) return true;
          if (t.assignments?.some((a) => a.employee.id === currentEmployeeId)) return true;
          return t.assignmentType === 'self';
        });
      case 'team_dept':
        return departmentBoardTasks.filter((t) => t.status === 'active');
      case 'dept_assign':
        return allTasks.filter((t) => {
          const hasOverride = Boolean(taskAssigneeOverrideMap[t.id]);
          const unassigned =
            !hasOverride &&
            (t.assignmentType === 'self' ||
              !t.assignments ||
              t.assignments.length === 0 ||
              deriveTaskStatus(t) === 'todo');
          return unassigned;
        });
      case 'dept_team':
        return teamBoardTasks;
      case 'current':
        // Current Task Dashboard (default for everyone): active/ongoing tasks
        return allTasks.filter((t) => {
          const st = deriveTaskStatus(t);
          return t.status === 'active' && st !== 'cancelled';
        });
      case 'admin_full':
      default:
        return allTasks;
    }
  }, [
    activeTab,
    allTasks,
    oldFilteredTasks,
    myTasks,
    departmentBoardTasks,
    teamBoardTasks,
    currentEmployeeId,
    currentUserId,
    taskAssigneeOverrideMap,
    deriveTaskStatus,
  ]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sourceTasksForTab.filter((task) => {
      if (priorityFilter && task.priority !== priorityFilter) return false;
      const st = deriveTaskStatus(task);
      if (statusFilter && st !== statusFilter) return false;
      if (departmentFilter && task.department?.id !== departmentFilter) return false;

      if (!q) return true;
      const creatorName = task.creator?.displayName ?? '';
      const deptName = task.department?.name ?? '';
      return (
        task.title.toLowerCase().includes(q) ||
        (task.description ?? '').toLowerCase().includes(q) ||
        creatorName.toLowerCase().includes(q) ||
        deptName.toLowerCase().includes(q)
      );
    });
  }, [
    sourceTasksForTab,
    priorityFilter,
    statusFilter,
    departmentFilter,
    searchQuery,
    deriveTaskStatus,
  ]);

  const metrics = useMemo(() => {
    const total = allTasks.length;
    const ongoing = allTasks.filter((t) => {
      const st = deriveTaskStatus(t);
      return t.status === 'active' && (st === 'todo' || st === 'in_progress');
    }).length;
    const inReview = allTasks.filter((t) => deriveTaskStatus(t) === 'in_review').length;
    const completed = allTasks.filter((t) => deriveTaskStatus(t) === 'done').length;

    return { total, ongoing, inReview, completed };
  }, [allTasks, deriveTaskStatus]);

  function handleTaskCreated(created: TaskItem) {
    const enriched: TaskItem = {
      ...created,
      creator: created.creator ?? {
        id: currentUserId || 'current-user',
        displayName: currentUserName,
      },
    };
    setAllTasks((prev) => [enriched, ...prev]);
    setMyTasks((prev) => [enriched, ...prev]);
    setDepartmentBoardTasks((prev) => [enriched, ...prev]);
    setTeamBoardTasks((prev) => [enriched, ...prev]);
  }

  function handleStatusChanged(
    taskId: string,
    nextStatus: TaskAssignmentStatus,
    assignmentId?: string,
  ) {
    setTaskStatusMap((prev) => ({
      ...prev,
      [taskId]: nextStatus,
    }));

    const updateTaskEntry = (t: TaskItem): TaskItem => {
      if (t.id !== taskId) return t;
      const updatedAssignments = t.assignments?.map((asg, index) => {
        if (assignmentId ? asg.id === assignmentId : index === 0) {
          return { ...asg, status: nextStatus };
        }
        return asg;
      });
      const activeAsgs = (updatedAssignments ?? []).filter((a) => a.status !== 'cancelled');
      const total = Math.max(1, activeAsgs.length || t.progress.total);
      const done =
        updatedAssignments && updatedAssignments.length > 0
          ? activeAsgs.filter((a) => a.status === 'done').length
          : nextStatus === 'done'
            ? total
            : 0;
      return {
        ...t,
        boardStatus: nextStatus,
        assignments: updatedAssignments,
        progress: { done, total },
      };
    };

    const updateList = (list: TaskItem[]) => list.map(updateTaskEntry);

    setAllTasks(updateList);
    setMyTasks(updateList);
    setDepartmentBoardTasks(updateList);
    setTeamBoardTasks(updateList);
    setSelectedTask((prev) => (prev && prev.id === taskId ? updateTaskEntry(prev) : prev));
  }

  async function handleInlineStatusChange(task: TaskItem, nextStatus: TaskAssignmentStatus) {
    if (updatingInlineTaskId) return;
    setActionError(null);
    setUpdatingInlineTaskId(task.id);

    try {
      let targetTask = task;
      let targetAssignmentId =
        (currentEmployeeId
          ? targetTask.assignments?.find((a) => a.employee.id === currentEmployeeId)?.id
          : undefined) ?? targetTask.assignments?.[0]?.id;

      if (!targetAssignmentId) {
        targetTask = await fetchTaskById(task.id);
        handleTaskUpdated(targetTask);
        targetAssignmentId =
          (currentEmployeeId
            ? targetTask.assignments?.find((a) => a.employee.id === currentEmployeeId)?.id
            : undefined) ?? targetTask.assignments?.[0]?.id;
      }

      if (!targetAssignmentId) {
        throw new Error('Assign an employee to this task before changing status.');
      }

      const res = await updateTaskAssignmentStatus(task.id, targetAssignmentId, nextStatus);
      handleStatusChanged(task.id, res.status ?? nextStatus, targetAssignmentId);
    } catch (err) {
      setActionError(formatApiErrorMessage(err, 'Failed to save task status.'));
    } finally {
      setUpdatingInlineTaskId(null);
    }
  }

  function handleTaskUpdated(updated: TaskItem) {
    const apply = (list: TaskItem[]) =>
      list.map((t) => (t.id === updated.id ? { ...t, ...updated } : t));
    setAllTasks(apply);
    setMyTasks(apply);
    setDepartmentBoardTasks(apply);
    setTeamBoardTasks(apply);
    setSelectedTask((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
  }

  function handleTaskCancelled(taskId: string, reason: string) {
    setTaskStatusMap((prev) => ({
      ...prev,
      [taskId]: 'cancelled',
    }));

    const apply = (list: TaskItem[]) =>
      list.map((t) =>
        t.id === taskId
          ? {
              ...t,
              status: 'cancelled' as const,
              cancelReason: reason,
              assignments: t.assignments?.map((a) => ({
                ...a,
                status: 'cancelled' as const,
              })),
            }
          : t,
      );

    setAllTasks(apply);
    setMyTasks(apply);
    setDepartmentBoardTasks(apply);
    setTeamBoardTasks(apply);
    setSelectedTask((prev) =>
      prev && prev.id === taskId
        ? { ...prev, status: 'cancelled', cancelReason: reason }
        : prev,
    );
  }

  async function handleTaskAssignedToEmployee(taskId: string, employee: EmployeeItem) {
    setActionError(null);
    const updatedTask = await assignTaskEmployee(taskId, employee.id);

    setTaskAssigneeOverrideMap((prev) => ({
      ...prev,
      [taskId]: employee,
    }));

    handleTaskUpdated(updatedTask);
  }

  function handleCommentAdded(taskId: string, item: TaskCommentItem) {
    setTaskCommentsMap((prev) => ({
      ...prev,
      [taskId]: [...(prev[taskId] ?? []), item],
    }));
  }

  function handleSubTaskProgressChanged(
    taskId: string,
    subTaskProgress: SubTaskProgress,
    subTasks: SubTaskItem[],
  ) {
    const apply = (list: TaskItem[]) =>
      list.map((t) =>
        t.id === taskId ? { ...t, subTaskProgress, subTasks } : t,
      );
    setAllTasks(apply);
    setOldArchiveTasks(apply);
    setMyTasks(apply);
    setDepartmentBoardTasks(apply);
    setTeamBoardTasks(apply);
    setSelectedTask((prev) =>
      prev && prev.id === taskId ? { ...prev, subTaskProgress, subTasks } : prev,
    );
  }

  function handleTaskDeleted(taskId: string) {
    const remove = (list: TaskItem[]) => list.filter((t) => t.id !== taskId);
    setAllTasks(remove);
    setOldArchiveTasks(remove);
    setMyTasks(remove);
    setDepartmentBoardTasks(remove);
    setTeamBoardTasks(remove);
    setSelectedTask((prev) => (prev && prev.id === taskId ? null : prev));
  }

  async function handleConfirmPurgeOldTasks() {
    if (isPurgingOld || !activeDeleteOldFilter || oldFilteredTasks.length === 0) return;
    setIsPurgingOld(true);
    setActionError(null);
    try {
      await deleteOldTasks(activeDeleteOldFilter);
      const deletedIds = new Set(oldFilteredTasks.map((t) => t.id));
      const removeDeleted = (list: TaskItem[]) => list.filter((t) => !deletedIds.has(t.id));
      setAllTasks(removeDeleted);
      setOldArchiveTasks([]);
      setMyTasks(removeDeleted);
      setDepartmentBoardTasks(removeDeleted);
      setTeamBoardTasks(removeDeleted);
      setSelectedTask((prev) => (prev && deletedIds.has(prev.id) ? null : prev));
      setPurgeOldModalOpen(false);
    } catch (err) {
      setPurgeOldModalOpen(false);
      setActionError(formatApiErrorMessage(err, 'Failed to delete matching old tasks.'));
    } finally {
      setIsPurgingOld(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: EASE }}
      className="space-y-6"
    >
      {/* Top Header with Task Creation Button on Top Right */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#23302B] pb-5">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-[-0.02em] text-[#F0F5F2] md:text-3xl">
            {activeTab === 'old_data'
              ? 'Delete Old Data'
              : activeTab === 'admin_full'
                ? 'Full Task Dashboard'
                : activeTab === 'dept_team'
                  ? 'Team Task Dashboard'
                  : activeTab === 'dept_assign'
                    ? 'Task Assign Dashboard'
                    : 'Current Task Dashboard'}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setCreateModalOpen(true)}
          className="inline-flex h-10 items-center gap-2 rounded-2xl bg-[#2E8B57] px-4 text-xs font-semibold text-[#F0F5F2] shadow-[0_6px_20px_-6px_rgba(46,139,87,0.55)] transition-colors hover:bg-[#4CAF7D] hover:text-[#0B0F0E]"
        >
          <Plus className="h-4 w-4" />
          <span>Create Task</span>
        </button>
      </header>

      {/* KPI Strip (2x2 compact grid on mobile, 4 across on xl) */}
      <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A3B3AC]">Total Tasks</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1F5C3A]/40 text-[#4CAF7D]">
              <Layers className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-heading text-2xl font-bold text-[#F0F5F2]">
            {metrics.total}
          </p>
        </div>

        <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A3B3AC]">Ongoing Tasks</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#38BDF8]/15 text-[#38BDF8]">
              <Clock className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-heading text-2xl font-bold text-[#F0F5F2]">
            {companyOverview?.openTasksCount || metrics.ongoing}
          </p>
        </div>

        <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A3B3AC]">Pending Review</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#F59E0B]/15 text-[#F59E0B]">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-heading text-2xl font-bold text-[#F0F5F2]">
            {companyOverview?.pendingReviewsCount || metrics.inReview}
          </p>
        </div>

        <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#A3B3AC]">Completed</span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#1F5C3A]/40 text-[#4CAF7D]">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 font-heading text-2xl font-bold text-[#F0F5F2]">
            {metrics.completed}
          </p>
        </div>
      </section>

      {/* Role-Aware Workspace View Tabs (Horizontally Sliding on Mobile) */}
      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
        <div className="relative w-full min-w-0 overflow-hidden rounded-2xl border border-[#23302B] bg-[#131A17] md:w-auto md:overflow-visible">
          {/* Left fade + scroll nudge cue on mobile */}
          {tabScrollEdges.left && (
            <div className="tasks-tab-fade-left pointer-events-none absolute inset-y-0 left-0 z-20 flex w-9 items-center pl-1 md:hidden">
              <button
                type="button"
                aria-label="Scroll tabs left"
                onClick={() => nudgeTabScroll('left')}
                className="pointer-events-auto flex h-6 w-6 items-center justify-center rounded-full border border-[#23302B] bg-[#1A2420]/90 text-[#A3B3AC] shadow-sm transition-colors hover:text-[#F0F5F2]"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Right fade + scroll nudge cue on mobile */}
          {tabScrollEdges.right && (
            <div className="tasks-tab-fade-right pointer-events-none absolute inset-y-0 right-0 z-20 flex w-9 items-center justify-end pr-1 md:hidden">
              <button
                type="button"
                aria-label="Scroll tabs right"
                onClick={() => nudgeTabScroll('right')}
                className="pointer-events-auto flex h-6 w-6 items-center justify-center rounded-full border border-[#23302B] bg-[#1A2420]/90 text-[#A3B3AC] shadow-sm transition-colors hover:text-[#F0F5F2]"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div
            ref={tabTrackRef}
            onScroll={syncTabScrollEdges}
            role="tablist"
            aria-label="Task dashboard views"
            className="tasks-tab-track flex w-full snap-x snap-proximity items-center gap-1 overflow-x-auto scroll-smooth p-1.5 md:inline-flex md:w-auto md:flex-wrap md:overflow-visible md:p-1"
          >
            {availableTabs.map((tab) => {
              const selected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabButtonRefs.current[tab.id] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => handleSelectTab(tab.id)}
                  className={cn(
                    'relative shrink-0 snap-center whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-medium transition-colors',
                    selected ? 'text-[#F0F5F2]' : 'text-[#A3B3AC] hover:text-[#F0F5F2]',
                  )}
                >
                  {selected && (
                    <motion.span
                      layoutId="tasks-view-tab-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-xl bg-[#2E8B57]/90 shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Filters */}
        <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5 lg:w-auto">
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6E8078]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks..."
              className="h-10 w-full rounded-2xl border border-[#23302B] bg-[#131A17] pr-3.5 pl-10 text-sm text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D]"
            />
          </div>

          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-2.5">
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | '')}
              aria-label="Filter by priority"
              className="h-10 w-full min-w-0 rounded-2xl border border-[#23302B] bg-[#131A17] px-3 text-xs font-medium text-[#F0F5F2] outline-none focus:border-[#4CAF7D] sm:w-auto"
            >
              <option value="">All Priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as TaskAssignmentStatus | '')
              }
              aria-label="Filter by status"
              className="h-10 w-full min-w-0 rounded-2xl border border-[#23302B] bg-[#131A17] px-3 text-xs font-medium text-[#F0F5F2] outline-none focus:border-[#4CAF7D] sm:w-auto"
            >
              <option value="">All Status</option>
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="in_review">In Review</option>
              <option value="changes_requested">Changes Requested</option>
              <option value="done">Done</option>
              <option value="cancelled">Cancelled</option>
            </select>

            {(isSuperAdmin || isHrManager || isDeptHead) && departments.length > 0 && (
              <select
                value={departmentFilter}
                onChange={(e) => setDepartmentFilter(e.target.value)}
                aria-label="Filter by department"
                className="col-span-2 h-10 w-full min-w-0 rounded-2xl border border-[#23302B] bg-[#131A17] px-3 text-xs font-medium text-[#F0F5F2] outline-none focus:border-[#4CAF7D] sm:col-span-1 sm:w-auto"
              >
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {activeTab === 'old_data' && isStrictSuperAdmin && (
        <div className="space-y-3 rounded-2xl border border-[#23302B] bg-[#131A17] px-4 py-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 inline-flex items-center gap-1.5 font-semibold text-[#F0F5F2]">
                <Archive className="h-4 w-4 text-[#4CAF7D]" />
                <span>Filter Range:</span>
              </span>
              {DELETE_OLD_RANGE_OPTIONS.map((opt) => {
                const active = oldRangePreset === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setOldRangePreset(opt.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#2E8B57] text-[#F0F5F2] shadow-sm'
                        : 'border border-[#23302B] bg-[#0B0F0E] text-[#A3B3AC] hover:border-[#2E8B57]/50 hover:text-[#F0F5F2]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {oldFilteredTasks.length > 0 && activeDeleteOldFilter && (
              <button
                type="button"
                onClick={() => setPurgeOldModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#EF4444]/50 bg-[#EF4444]/15 px-3 py-1.5 text-xs font-semibold text-[#FCA5A5] transition-colors hover:bg-[#EF4444] hover:text-white"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete Filtered Tasks ({oldFilteredTasks.length})</span>
              </button>
            )}
          </div>

          {oldRangePreset === 'custom' && (
            <div className="flex flex-wrap items-end gap-3 border-t border-[#23302B] pt-3">
              <div>
                <label
                  htmlFor="old-data-from-date"
                  className="mb-1 block text-[12.5px] font-medium text-[#A3B3AC]"
                >
                  From Date
                </label>
                <BangladeshDateInput
                  id="old-data-from-date"
                  value={customFromDate}
                  onChange={setCustomFromDate}
                  max={customToDate || undefined}
                  className="w-44 rounded-lg border border-[#23302B] bg-[#0B0F0E] px-2.5 py-1.5 text-xs text-[#F0F5F2] focus:border-[#4CAF7D] focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="old-data-to-date"
                  className="mb-1 block text-[12.5px] font-medium text-[#A3B3AC]"
                >
                  To Date
                </label>
                <BangladeshDateInput
                  id="old-data-to-date"
                  value={customToDate}
                  onChange={setCustomToDate}
                  min={customFromDate || undefined}
                  className="w-44 rounded-lg border border-[#23302B] bg-[#0B0F0E] px-2.5 py-1.5 text-xs text-[#F0F5F2] focus:border-[#4CAF7D] focus:outline-none"
                />
              </div>
              {customRangeError && (
                <p className="pb-1 text-xs font-medium text-[#FCA5A5]">{customRangeError}</p>
              )}
            </div>
          )}

          <p className="text-[#A3B3AC]">
            {isLoadingOldArchive
              ? 'Loading matching tasks...'
              : oldRangePreset === 'custom' && !activeDeleteOldFilter && !customRangeError
                ? 'Select a From Date and/or To Date to filter tasks for deletion.'
                : `Showing ${oldFilteredTasks.length} task${oldFilteredTasks.length === 1 ? '' : 's'} matching "${activeRangeSummaryLabel}".`}
          </p>
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-xs text-[#FCA5A5]"
        >
          {actionError}
        </div>
      )}

      {/* Main Tasks Card Grid (Optimized for Desktop & Mobile — All Details Except Description) */}
      <section>
        {isLoading ? (
          <div
            aria-label="Loading tasks"
            aria-busy="true"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={`task-skeleton-${idx}`}
                className="task-skeleton-card flex flex-col justify-between rounded-3xl p-4 sm:p-5"
              >
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="task-skeleton-bone h-5 w-16 rounded-full" />
                      <span className="task-skeleton-bone h-5 w-14 rounded-full" />
                    </div>
                    <span className="task-skeleton-bone h-5 w-20 rounded-full" />
                  </div>

                  <div className="flex items-start gap-2.5">
                    <span className="task-skeleton-bone h-8 w-8 shrink-0 rounded-xl" />
                    <div className="flex-1 space-y-2 pt-0.5">
                      <div className="task-skeleton-bone h-4 w-4/5 rounded-lg" />
                      <div className="task-skeleton-bone h-3.5 w-3/5 rounded-lg" />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    {Array.from({ length: 4 }).map((__, cellIdx) => (
                      <div
                        key={`meta-skel-${idx}-${cellIdx}`}
                        className="task-skeleton-well space-y-1.5 rounded-xl px-2.5 py-2"
                      >
                        <div className="task-skeleton-bone h-2.5 w-14 rounded" />
                        <div className="task-skeleton-bone h-3.5 w-20 rounded" />
                      </div>
                    ))}
                  </div>
                </div>

                <div className="task-skeleton-well mt-4 space-y-2 rounded-2xl px-3.5 py-2.5">
                  <div className="flex items-center justify-between">
                    <div className="task-skeleton-bone h-3 w-20 rounded" />
                    <div className="task-skeleton-bone h-4 w-10 rounded-full" />
                  </div>
                  <div className="task-skeleton-bone h-2.5 w-full rounded-full" />
                </div>
              </div>
            ))}
          </div>
        ) : filteredTasks.length === 0 ? (
          <div className="rounded-3xl border border-[#23302B] bg-[#131A17] py-14 text-center text-sm text-[#6E8078]">
            No tasks found in this view. Click &ldquo;Create Task&rdquo; to add one.
          </div>
        ) : (
          <div
            role="list"
            aria-label="Tasks"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {filteredTasks.map((task) => {
              const status = deriveTaskStatus(task);
              const statusStyle = ASSIGNMENT_STATUS_STYLES[status];
              const priorityStyle = TASK_PRIORITY_STYLES[task.priority];
              const assignedOverride = taskAssigneeOverrideMap[task.id];
              const assigneeCount =
                task.assignments?.filter((a) => a.status !== 'cancelled').length ??
                task.assigneeNames?.length ??
                0;
              const firstAssignee =
                assignedOverride?.fullName ??
                task.assignments?.[0]?.employee.fullName ??
                task.assigneeNames?.[0] ??
                null;
              const overdue = isDateOverdue(task.dueDate, status);
              const hasSubTasks = Boolean(task.subTaskProgress && task.subTaskProgress.total > 0);
              const lifecycle = getLifecycleProgress(status, task.progress);

              return (
                <article
                  key={task.id}
                  role="listitem"
                  onClick={() => setSelectedTask(task)}
                  className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-3xl border border-[#23302B] bg-[#131A17] p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2E8B57]/65 hover:shadow-[0_14px_30px_-14px_rgba(46,139,87,0.35)] sm:p-5"
                >
                  <div className="space-y-3.5">
                    {/* Row 1: Priority + Assignment Type + Review | Status */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12.5px] font-semibold',
                            priorityStyle.badge,
                          )}
                        >
                          <span className={cn('h-1.5 w-1.5 rounded-full', priorityStyle.dot)} />
                          {priorityStyle.label}
                        </span>
                        <span className="rounded-full border border-[#23302B] bg-[#1A2420] px-2 py-0.5 text-[11.5px] font-medium text-[#A3B3AC] capitalize">
                          {task.assignmentType}
                        </span>
                        {task.requiresReview && (
                          <span
                            title="Requires review"
                            className="inline-flex items-center gap-1 rounded-full border border-[#2E8B57]/40 bg-[#1F5C3A]/35 px-2 py-0.5 text-[11.5px] font-medium text-[#4CAF7D]"
                          >
                            <ShieldCheck className="h-3 w-3" />
                            Review
                          </span>
                        )}
                      </div>

                      <div
                        onClick={(e) => {
                          if (activeTab === 'admin_full' && isSuperAdmin) {
                            e.stopPropagation();
                          }
                        }}
                      >
                        {activeTab === 'admin_full' && isSuperAdmin ? (
                          <select
                            value={status}
                            disabled={updatingInlineTaskId === task.id}
                            onChange={(e) =>
                              handleInlineStatusChange(
                                task,
                                e.target.value as TaskAssignmentStatus,
                              )
                            }
                            aria-label={`Change status for ${task.title}`}
                            className={cn(
                              'cursor-pointer rounded-full border px-2.5 py-1 text-[12.5px] font-semibold outline-none',
                              statusStyle.badge,
                            )}
                          >
                            <option value="todo" className="bg-[#131A17] text-[#F0F5F2]">
                              To Do
                            </option>
                            <option value="in_progress" className="bg-[#131A17] text-[#F0F5F2]">
                              In Progress
                            </option>
                            <option value="in_review" className="bg-[#131A17] text-[#F0F5F2]">
                              In Review
                            </option>
                            <option
                              value="changes_requested"
                              className="bg-[#131A17] text-[#F0F5F2]"
                            >
                              Changes Requested
                            </option>
                            <option value="done" className="bg-[#131A17] text-[#F0F5F2]">
                              Done
                            </option>
                          </select>
                        ) : (
                          <span
                            className={cn(
                              'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12.5px] font-semibold whitespace-nowrap',
                              statusStyle.badge,
                            )}
                          >
                            {statusStyle.label}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Row 2: Task Title (No Description — One-Glance Focus) */}
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#23302B] bg-[#1A2420] text-[#4CAF7D] transition-colors group-hover:border-[#2E8B57]/50">
                        <CheckSquare className="h-4 w-4" />
                      </span>
                      <h3 className="line-clamp-2 font-heading text-[15px] font-bold leading-snug text-[#F0F5F2] transition-colors group-hover:text-[#4CAF7D]">
                        {task.title}
                      </h3>
                    </div>

                    {/* Row 3: All Key Metadata in One Look (2x2 Grid) */}
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {/* Assignee (or inline Assign dropdown on Task Assign tab) */}
                      <div
                        className={cn(
                          'min-w-0 rounded-xl border border-[#23302B]/70 bg-[#0B0F0E]/50 px-2.5 py-2',
                          activeTab === 'dept_assign' && canAssignOthers && 'col-span-2 sm:col-span-1',
                        )}
                        onClick={(e) => {
                          if (activeTab === 'dept_assign' && canAssignOthers) {
                            e.stopPropagation();
                          }
                        }}
                      >
                        <div className="flex items-center gap-1 text-[11.5px] font-semibold tracking-wide text-[#6E8078] uppercase">
                          <UserCheck className="h-3 w-3 text-[#4CAF7D]" />
                          <span>{activeTab === 'dept_assign' ? 'Assign To' : 'Assignee'}</span>
                        </div>
                        {activeTab === 'dept_assign' && canAssignOthers ? (
                          <select
                            value={assignedOverride?.id ?? ''}
                            onChange={async (e) => {
                              const emp = employees.find((x) => x.id === e.target.value);
                              if (!emp) return;
                              try {
                                await handleTaskAssignedToEmployee(task.id, emp);
                              } catch (err) {
                                setActionError(formatApiErrorMessage(err, 'Failed to assign task.'));
                              }
                            }}
                            aria-label={`Assign ${task.title}`}
                            className="mt-1.5 h-9 w-full min-w-0 max-w-full truncate rounded-lg border border-[#23302B] bg-[#131A17] px-2 text-[12.5px] font-medium text-[#F0F5F2] outline-none focus:border-[#4CAF7D] sm:mt-1 sm:h-7 sm:px-1.5"
                          >
                            <option value="">Assign employee...</option>
                            {employees
                              .filter((emp) => emp.employmentStatus === 'active')
                              .map((emp) => (
                                <option key={emp.id} value={emp.id}>
                                  {emp.fullName} ({emp.employeeCode})
                                </option>
                              ))}
                          </select>
                        ) : (
                          <div className="mt-0.5 truncate font-medium text-[#F0F5F2]">
                            {firstAssignee ? (
                              `${firstAssignee}${assigneeCount > 1 ? ` +${assigneeCount - 1}` : ''}`
                            ) : (
                              <span className="text-[#6E8078]">Unassigned</span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Assigned By */}
                      <div className="rounded-xl border border-[#23302B]/70 bg-[#0B0F0E]/50 px-2.5 py-2">
                        <div className="flex items-center gap-1 text-[11.5px] font-semibold tracking-wide text-[#6E8078] uppercase">
                          <User className="h-3 w-3 text-[#4CAF7D]" />
                          <span>Assigned By</span>
                        </div>
                        <div className="mt-0.5 truncate font-medium text-[#A3B3AC]">
                          {task.creator?.displayName ?? 'Leadership'}
                        </div>
                      </div>

                      {/* Department / Team Scope */}
                      <div className="rounded-xl border border-[#23302B]/70 bg-[#0B0F0E]/50 px-2.5 py-2">
                        <div className="flex items-center gap-1 text-[11.5px] font-semibold tracking-wide text-[#6E8078] uppercase">
                          {task.team ? (
                            <Users className="h-3 w-3 text-[#4CAF7D]" />
                          ) : (
                            <Building2 className="h-3 w-3 text-[#4CAF7D]" />
                          )}
                          <span>{task.team ? 'Team' : 'Department'}</span>
                        </div>
                        <div className="mt-0.5 truncate font-medium text-[#A3B3AC]">
                          {task.team?.name ?? task.department?.name ?? 'Organization'}
                        </div>
                      </div>

                      {/* Due Date */}
                      <div className="rounded-xl border border-[#23302B]/70 bg-[#0B0F0E]/50 px-2.5 py-2">
                        <div className="flex items-center gap-1 text-[11.5px] font-semibold tracking-wide text-[#6E8078] uppercase">
                          <Calendar
                            className={cn(
                              'h-3 w-3',
                              overdue ? 'text-[#EF4444]' : 'text-[#4CAF7D]',
                            )}
                          />
                          <span>Due Date</span>
                        </div>
                        <div
                          className={cn(
                            'mt-0.5 truncate font-mono text-[12.5px] font-semibold',
                            overdue ? 'text-[#EF4444]' : 'text-[#F0F5F2]',
                          )}
                        >
                          {task.dueDate ?? '—'}
                          {overdue && <span className="ml-1 font-sans text-[11.5px]">(Late)</span>}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Row 4: Eye-Catching Progress Bar (Sub-tasks or Live Task Stage) */}
                  <div className="mt-4">
                    {hasSubTasks && task.subTaskProgress ? (
                      <SubTaskProgressBar progress={task.subTaskProgress} variant="card" />
                    ) : (
                      <div className="rounded-2xl border border-[#23302B]/80 bg-[#0B0F0E]/60 px-3.5 py-2.5">
                        <div className="flex items-center justify-between gap-2 text-[12.5px]">
                          <span className="font-medium text-[#A3B3AC]">
                            {task.progress.total > 1 ? lifecycle.label : 'Task Progress'}
                          </span>
                          <span
                            className={cn(
                              'rounded-full px-2 py-0.5 font-mono text-[12.5px] font-bold',
                              lifecycle.pillClass,
                            )}
                          >
                            {lifecycle.percentage}%
                          </span>
                        </div>
                        <div
                          role="progressbar"
                          aria-label={`${task.title} progress`}
                          aria-valuenow={lifecycle.percentage}
                          aria-valuemin={0}
                          aria-valuemax={100}
                          className="task-progress-track mt-2 h-2.5 w-full overflow-hidden rounded-full"
                        >
                          {lifecycle.percentage > 0 && (
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${lifecycle.percentage}%` }}
                              transition={{ duration: 0.55, ease: EASE }}
                              className={cn(
                                'h-full rounded-full bg-gradient-to-r',
                                lifecycle.barClass,
                                lifecycle.percentage < 100 && 'task-progress-shimmer',
                              )}
                            />
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Top-Right Create Task Modal (POST /api/v1/tasks) */}
      {mountCreateModal && (
        <CreateTaskModal
          key={String(canAssignOthers)}
          open={createModalOpen}
          canAssignOthers={canAssignOthers}
          employees={employees}
          onClose={() => setCreateModalOpen(false)}
          onCreated={handleTaskCreated}
        />
      )}

      {/* Right-Side Slide Drawer on Clicking Any Task */}
      {mountTaskDrawer && (
        <TaskDetailDrawer
          task={selectedTask}
          currentStatus={selectedTask ? deriveTaskStatus(selectedTask) : 'todo'}
          canManageTask={
            canManageAll ||
            Boolean(selectedTask && selectedTask.creator?.id === currentUserId)
          }
          canDeleteTask={isStrictSuperAdmin}
          canAssignEmployees={canAssignOthers}
          currentUserName={currentUserName}
          currentEmployeeId={currentEmployeeId}
          employees={employees}
          comments={selectedTask ? (taskCommentsMap[selectedTask.id] ?? []) : []}
          onClose={() => {
            setSelectedTask(null);
            if (typeof window !== 'undefined' && window.location.search.includes('taskId=')) {
              const url = new URL(window.location.href);
              url.searchParams.delete('taskId');
              window.history.replaceState(null, '', url.pathname + url.search);
            }
          }}
          onStatusChanged={handleStatusChanged}
          onTaskUpdated={handleTaskUpdated}
          onSubTaskProgressChanged={handleSubTaskProgressChanged}
          onTaskCancelled={handleTaskCancelled}
          onTaskDeleted={handleTaskDeleted}
          onTaskAssignedToEmployee={(taskId, employee) => {
            setTaskAssigneeOverrideMap((prev) => ({
              ...prev,
              [taskId]: employee,
            }));
          }}
          onCommentAdded={handleCommentAdded}
        />
      )}

      {/* Purge Filtered Old Tasks Confirmation Modal (Super Admin only) */}
      {mountPurgeModal && (
        <ConfirmDeleteTaskModal
          open={purgeOldModalOpen}
          titleId="purge-old-tasks-modal-title"
          title="Delete Old Tasks"
          description={
            <>
              Are you sure you want to permanently delete all{' '}
              <span className="font-semibold text-[#F0F5F2]">{oldFilteredTasks.length}</span>{' '}
              filtered task{oldFilteredTasks.length === 1 ? '' : 's'} (
              <span className="font-medium text-[#F0F5F2]">{activeRangeSummaryLabel}</span>)? This
              action cannot be undone.
            </>
          }
          confirmationPhrase="yes delete old tasks"
          confirmButtonLabel="Confirm Delete All"
          isDeleting={isPurgingOld}
          onCancel={() => setPurgeOldModalOpen(false)}
          onConfirm={handleConfirmPurgeOldTasks}
        />
      )}
    </motion.div>
  );
}
