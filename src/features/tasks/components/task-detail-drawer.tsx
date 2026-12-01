'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Ban,
  Calendar,
  CheckCircle2,
  ListTodo,
  Loader2,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type { EmployeeItem } from '@/features/employees/types';
import { BangladeshDateInput } from '@/components/ui/bangladesh-date-input';
import { formatApiErrorMessage } from '@/lib/api/errors';
import { useRegisterRightDrawer } from '@/lib/ui/right-drawer';
import { cn } from '@/lib/utils';
import {
  assignTaskEmployee,
  cancelTask,
  createTaskSubTask,
  deleteTask,
  deleteTaskSubTask,
  fetchTaskById,
  fetchTaskComments,
  fetchTaskSubTasks,
  postTaskComment,
  submitTaskReviewRequest,
  updateTask,
  updateTaskAssignmentStatus,
  updateTaskSubTask,
} from '../api';
import type {
  SubTaskItem,
  SubTaskProgress,
  SubTaskStatus,
  TaskAssignmentStatus,
  TaskCommentItem,
  TaskItem,
  TaskPriority,
} from '../types';
import { SubTaskProgressBar } from './sub-task-progress-bar';

const EASE = [0.22, 1, 0.36, 1] as const;

export const ASSIGNMENT_STATUS_STYLES: Record<
  TaskAssignmentStatus,
  { label: string; badge: string }
> = {
  todo: {
    label: 'To Do',
    badge: 'border-[#23302B] bg-[#1A2420] text-[#A3B3AC]',
  },
  in_progress: {
    label: 'In Progress',
    badge: 'border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#38BDF8]',
  },
  in_review: {
    label: 'In Review',
    badge: 'border-[#2E8B57]/40 bg-[#1F5C3A]/45 text-[#4CAF7D]',
  },
  changes_requested: {
    label: 'Changes Requested',
    badge: 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#F59E0B]',
  },
  done: {
    label: 'Done',
    badge: 'border-[#4CAF7D]/40 bg-[#4CAF7D]/15 text-[#4CAF7D]',
  },
  cancelled: {
    label: 'Cancelled',
    badge: 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#EF4444]',
  },
};

export const TASK_PRIORITY_STYLES: Record<
  TaskPriority,
  { label: string; dot: string; badge: string }
> = {
  low: {
    label: 'Low',
    dot: 'bg-[#6E8078]',
    badge: 'border-[#23302B] bg-[#1A2420] text-[#A3B3AC]',
  },
  medium: {
    label: 'Medium',
    dot: 'bg-[#38BDF8]',
    badge: 'border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#38BDF8]',
  },
  high: {
    label: 'High',
    dot: 'bg-[#F59E0B]',
    badge: 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#F59E0B]',
  },
  urgent: {
    label: 'Urgent',
    dot: 'bg-[#EF4444]',
    badge: 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#EF4444]',
  },
};

const EMPTY_SUB_TASK_PROGRESS: SubTaskProgress = {
  total: 0,
  completed: 0,
  inProgress: 0,
  pending: 0,
  completionPercentage: 0,
};

function computeLocalSubTaskProgress(items: SubTaskItem[]): SubTaskProgress {
  const total = items.length;
  const completed = items.filter((item) => item.status === 'COMPLETED').length;
  const inProgress = items.filter((item) => item.status === 'IN_PROGRESS').length;
  const pending = items.filter((item) => item.status === 'PENDING').length;
  return {
    total,
    completed,
    inProgress,
    pending,
    completionPercentage: total === 0 ? 0 : Math.round((completed / total) * 100),
  };
}

interface TaskDetailDrawerProps {
  task: TaskItem | null;
  currentStatus: TaskAssignmentStatus;
  canManageTask: boolean;
  canDeleteTask?: boolean;
  canAssignEmployees: boolean;
  currentUserName: string;
  currentEmployeeId?: string | null;
  employees: EmployeeItem[];
  comments: TaskCommentItem[];
  onClose: () => void;
  onStatusChanged: (
    taskId: string,
    nextStatus: TaskAssignmentStatus,
    assignmentId?: string,
  ) => void;
  onTaskUpdated: (updated: TaskItem) => void;
  onSubTaskProgressChanged?: (
    taskId: string,
    progress: SubTaskProgress,
    subTasks: SubTaskItem[],
  ) => void;
  onTaskCancelled: (taskId: string, reason: string) => void;
  onTaskDeleted?: (taskId: string) => void;
  onTaskAssignedToEmployee: (taskId: string, employee: EmployeeItem) => Promise<void> | void;
  onCommentAdded: (taskId: string, item: TaskCommentItem) => void;
}

export function TaskDetailDrawer({
  task,
  currentStatus,
  canManageTask,
  canDeleteTask = false,
  canAssignEmployees,
  currentUserName,
  currentEmployeeId,
  employees,
  comments,
  onClose,
  onStatusChanged,
  onTaskUpdated,
  onSubTaskProgressChanged,
  onTaskCancelled,
  onTaskDeleted,
  onTaskAssignedToEmployee,
  onCommentAdded,
}: TaskDetailDrawerProps) {
  useRegisterRightDrawer(Boolean(task), 576);

  const [detailedTask, setDetailedTask] = useState<TaskItem | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<TaskAssignmentStatus>('todo');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);

  // Review Request state
  const [reviewTarget, setReviewTarget] = useState<'dept_head' | 'assignee'>('dept_head');
  const [reviewNote, setReviewNote] = useState('');
  const [isSendingReview, setIsSendingReview] = useState(false);
  const [reviewSentNotice, setReviewSentNotice] = useState<string | null>(null);

  // Suggestions & Comments state
  const [entryKind, setEntryKind] = useState<'comment' | 'suggestion'>('comment');
  const [entryBody, setEntryBody] = useState('');
  const [isPostingComment, setIsPostingComment] = useState(false);
  const [fetchedComments, setFetchedComments] = useState<TaskCommentItem[]>([]);

  // Dept Head / Super Admin Assign Employee state
  const [assignEmployeeId, setAssignEmployeeId] = useState('');
  const [isAssigning, setIsAssigning] = useState(false);
  const [assignNotice, setAssignNotice] = useState<string | null>(null);

  // Edit Task fields (Super Admin / Dept Head / Creator)
  const [editMode, setEditMode] = useState(false);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftPriority, setDraftPriority] = useState<TaskPriority>('medium');
  const [draftDueDate, setDraftDueDate] = useState('');
  const [draftRequiresReview, setDraftRequiresReview] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Cancel & Delete Task state
  const [showCancelBox, setShowCancelBox] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Sub-tasks state
  const [subTasks, setSubTasks] = useState<SubTaskItem[]>([]);
  const [subTaskProgress, setSubTaskProgress] =
    useState<SubTaskProgress>(EMPTY_SUB_TASK_PROGRESS);
  const [isLoadingSubTasks, setIsLoadingSubTasks] = useState(false);
  const [newSubTaskTitle, setNewSubTaskTitle] = useState('');
  const [isCreatingSubTask, setIsCreatingSubTask] = useState(false);
  const [updatingSubTaskId, setUpdatingSubTaskId] = useState<string | null>(null);

  useEffect(() => {
    if (!task) {
      const clearTimer = setTimeout(() => {
        setDetailedTask(null);
        setSubTasks([]);
        setSubTaskProgress(EMPTY_SUB_TASK_PROGRESS);
      }, 0);
      return () => clearTimeout(clearTimer);
    }

    const initialSubs = task.subTasks ?? [];
    const initialProgress =
      task.subTaskProgress ?? computeLocalSubTaskProgress(initialSubs);

    const initTimer = setTimeout(() => {
      setDetailedTask(task);
      setSelectedStatus(currentStatus);
      setStatusFeedback(null);
      setReviewSentNotice(null);
      setReviewNote('');
      setEntryBody('');
      setAssignNotice(null);
      setEditMode(false);
      setShowCancelBox(false);
      setCancelReason('');
      setDeleteModalOpen(false);
      setIsDeleting(false);
      setErrorMessage(null);
      setNewSubTaskTitle('');
      setSubTasks(initialSubs);
      setSubTaskProgress(initialProgress);
      setIsLoadingSubTasks(true);
      setDraftTitle(task.title);
      setDraftDescription(task.description ?? '');
      setDraftPriority(task.priority);
      setDraftDueDate(task.dueDate ?? '');
      setDraftRequiresReview(task.requiresReview);
    }, 0);

    let cancelled = false;
    fetchTaskById(task.id)
      .then((full) => {
        if (!cancelled) {
          setDetailedTask(full);
          setDraftTitle(full.title);
          setDraftDescription(full.description ?? '');
          setDraftPriority(full.priority);
          setDraftDueDate(full.dueDate ?? '');
          setDraftRequiresReview(full.requiresReview);
          if (full.subTasks) {
            setSubTasks(full.subTasks);
          }
          if (full.subTaskProgress) {
            setSubTaskProgress(full.subTaskProgress);
          }
          const ownAsg = currentEmployeeId
            ? full.assignments?.find((a) => a.employee.id === currentEmployeeId)
            : undefined;
          const authoritativeStatus =
            full.status === 'cancelled'
              ? 'cancelled'
              : (ownAsg?.status ?? full.assignments?.[0]?.status);
          if (authoritativeStatus) {
            setSelectedStatus(authoritativeStatus);
          }
        }
      })
      .catch(() => {
        // Use summary task object if detail fetch fails
      });

    fetchTaskSubTasks(task.id)
      .then((res) => {
        if (!cancelled) {
          setSubTasks(res.items);
          setSubTaskProgress(res.progress);
        }
      })
      .catch(() => {
        // Keep initial sub-tasks from task payload if endpoint fails
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingSubTasks(false);
        }
      });

    fetchTaskComments(task.id)
      .then((items) => {
        if (!cancelled) {
          setFetchedComments(items);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFetchedComments([]);
        }
      });

    return () => {
      clearTimeout(initTimer);
      cancelled = true;
    };
  }, [task, currentStatus, currentEmployeeId]);

  useEffect(() => {
    if (!task) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [task, onClose]);

  const activeTask = task ? (detailedTask?.id === task.id ? detailedTask : task) : null;
  const mergedComments = [...fetchedComments, ...comments];

  async function handleUpdateStatus(nextStatus: TaskAssignmentStatus) {
    if (!activeTask || isUpdatingStatus) return;

    const prevStatus = selectedStatus;
    setSelectedStatus(nextStatus);
    setIsUpdatingStatus(true);
    setStatusFeedback(null);
    setErrorMessage(null);

    try {
      let resolvedTask = activeTask;
      let targetAssignmentId =
        (currentEmployeeId
          ? resolvedTask.assignments?.find((a) => a.employee.id === currentEmployeeId)?.id
          : undefined) ?? resolvedTask.assignments?.[0]?.id;

      if (!targetAssignmentId) {
        resolvedTask = await fetchTaskById(activeTask.id);
        setDetailedTask(resolvedTask);
        targetAssignmentId =
          (currentEmployeeId
            ? resolvedTask.assignments?.find((a) => a.employee.id === currentEmployeeId)?.id
            : undefined) ?? resolvedTask.assignments?.[0]?.id;
      }

      if (!targetAssignmentId) {
        throw new Error('Assign this task to an employee before changing assignment status.');
      }

      const updatedResult = await updateTaskAssignmentStatus(
        activeTask.id,
        targetAssignmentId,
        nextStatus,
      );

      const persistedStatus = updatedResult.status ?? nextStatus;
      setSelectedStatus(persistedStatus);
      setDetailedTask((prev) =>
        prev
          ? {
              ...prev,
              assignments: prev.assignments?.map((a) =>
                a.id === targetAssignmentId ? { ...a, status: persistedStatus } : a,
              ),
            }
          : prev,
      );
      onStatusChanged(activeTask.id, persistedStatus, targetAssignmentId);
      setStatusFeedback(
        `Task status updated to ${ASSIGNMENT_STATUS_STYLES[persistedStatus].label}.`,
      );
    } catch (err) {
      setSelectedStatus(prevStatus);
      setErrorMessage(
        formatApiErrorMessage(err, 'Failed to update task status. Please try again.'),
      );
    } finally {
      setIsUpdatingStatus(false);
    }
  }

  async function handleSendReviewRequest(e: FormEvent) {
    e.preventDefault();
    if (!activeTask || isSendingReview) return;

    setIsSendingReview(true);
    setReviewSentNotice(null);
    setErrorMessage(null);

    try {
      const res = await submitTaskReviewRequest(activeTask.id, {
        targetRole: reviewTarget,
        note: reviewNote.trim() || undefined,
      });

      if (res.assignmentStatus === 'in_review' || reviewTarget === 'dept_head') {
        const nextSt = res.assignmentStatus ?? 'in_review';
        onStatusChanged(activeTask.id, nextSt);
        setSelectedStatus(nextSt);
      }

      const targetLabel =
        reviewTarget === 'dept_head' ? 'Department Head' : 'Assignee';

      onCommentAdded(activeTask.id, {
        id: `rev-${Date.now()}`,
        authorName: currentUserName,
        kind: 'review_request',
        body:
          reviewNote.trim() ||
          `Sent review request to ${targetLabel} for approval.`,
        createdAt: 'Just now',
      });

      setReviewNote('');
      setReviewSentNotice(`Review request sent to ${targetLabel}.`);
    } catch (err) {
      setErrorMessage(
        formatApiErrorMessage(err, 'Failed to send review request. Please try again.'),
      );
    } finally {
      setIsSendingReview(false);
    }
  }

  async function handlePostCommentOrSuggestion(e: FormEvent) {
    e.preventDefault();
    const trimmed = entryBody.trim();
    if (!activeTask || !trimmed || isPostingComment) return;

    setIsPostingComment(true);
    setErrorMessage(null);

    try {
      const created = await postTaskComment(activeTask.id, {
        kind: entryKind,
        body: trimmed,
      });

      onCommentAdded(activeTask.id, {
        id: created.id,
        authorName: created.author?.displayName ?? currentUserName,
        kind: entryKind,
        body: created.body,
        createdAt: created.createdAt.slice(0, 10),
      });
      setEntryBody('');
    } catch (err) {
      setErrorMessage(
        formatApiErrorMessage(err, 'Failed to post comment. Please try again.'),
      );
    } finally {
      setIsPostingComment(false);
    }
  }

  async function handleCreateSubTask(e: FormEvent) {
    e.preventDefault();
    const cleanTitle = newSubTaskTitle.trim();
    if (!activeTask || !cleanTitle || isCreatingSubTask) return;

    setIsCreatingSubTask(true);
    setErrorMessage(null);
    try {
      const created = await createTaskSubTask(activeTask.id, {
        title: cleanTitle,
        status: 'PENDING',
      });
      const nextList = [...subTasks, created];
      setSubTasks(nextList);
      setSubTaskProgress(created.progress);
      setNewSubTaskTitle('');
      onSubTaskProgressChanged?.(activeTask.id, created.progress, nextList);
    } catch (err) {
      setErrorMessage(
        formatApiErrorMessage(err, 'Failed to add sub-task. Please try again.'),
      );
    } finally {
      setIsCreatingSubTask(false);
    }
  }

  async function handleUpdateSubTaskStatus(subTask: SubTaskItem, nextStatus: SubTaskStatus) {
    if (!activeTask || updatingSubTaskId) return;

    setUpdatingSubTaskId(subTask.id);
    setErrorMessage(null);
    try {
      const updated = await updateTaskSubTask(activeTask.id, subTask.id, {
        status: nextStatus,
      });
      const nextList = subTasks.map((st) => (st.id === subTask.id ? updated : st));
      setSubTasks(nextList);
      setSubTaskProgress(updated.progress);
      onSubTaskProgressChanged?.(activeTask.id, updated.progress, nextList);
    } catch (err) {
      setErrorMessage(
        formatApiErrorMessage(err, 'Failed to update sub-task. Please try again.'),
      );
    } finally {
      setUpdatingSubTaskId(null);
    }
  }

  async function handleDeleteSubTask(subTaskId: string) {
    if (!activeTask || updatingSubTaskId) return;

    setUpdatingSubTaskId(subTaskId);
    setErrorMessage(null);
    try {
      const res = await deleteTaskSubTask(activeTask.id, subTaskId);
      const nextList = subTasks.filter((st) => st.id !== subTaskId);
      setSubTasks(nextList);
      setSubTaskProgress(res.progress);
      onSubTaskProgressChanged?.(activeTask.id, res.progress, nextList);
    } catch (err) {
      setErrorMessage(
        formatApiErrorMessage(err, 'Failed to delete sub-task. Please try again.'),
      );
    } finally {
      setUpdatingSubTaskId(null);
    }
  }

  async function handleAssignToEmployee(e: FormEvent) {
    e.preventDefault();
    if (!activeTask || !assignEmployeeId || isAssigning) return;
    const targetEmp = employees.find((emp) => emp.id === assignEmployeeId);
    if (!targetEmp) return;

    setIsAssigning(true);
    setAssignNotice(null);
    setErrorMessage(null);

    try {
      const updated = await assignTaskEmployee(activeTask.id, targetEmp.id);
      setDetailedTask(updated);
      onTaskUpdated(updated);
      await onTaskAssignedToEmployee(activeTask.id, targetEmp);
      setAssignNotice(`Assigned to ${targetEmp.fullName} (${targetEmp.employeeCode}).`);
    } catch (err) {
      setErrorMessage(
        formatApiErrorMessage(err, 'Failed to assign task. Please try again.'),
      );
    } finally {
      setIsAssigning(false);
    }
  }

  async function handleSaveTaskEdits(e: FormEvent) {
    e.preventDefault();
    if (!activeTask || !draftTitle.trim() || isSavingEdit) return;

    setIsSavingEdit(true);
    setErrorMessage(null);

    try {
      const updated = await updateTask(activeTask.id, {
        title: draftTitle.trim(),
        description: draftDescription.trim() || null,
        priority: draftPriority,
        dueDate: draftDueDate || null,
        requiresReview: draftRequiresReview,
      });

      const merged: TaskItem = {
        ...activeTask,
        ...updated,
      };
      setDetailedTask(merged);
      onTaskUpdated(merged);
      setEditMode(false);
    } catch (err) {
      setErrorMessage(
        formatApiErrorMessage(err, 'Failed to save task changes. Please try again.'),
      );
    } finally {
      setIsSavingEdit(false);
    }
  }

  async function handleConfirmCancelTask(e: FormEvent) {
    e.preventDefault();
    const reason = cancelReason.trim();
    if (!activeTask || !reason || isCancelling) return;

    setIsCancelling(true);
    setErrorMessage(null);

    try {
      await cancelTask(activeTask.id, reason);
      onTaskCancelled(activeTask.id, reason);
      setShowCancelBox(false);
    } catch (err) {
      setErrorMessage(
        formatApiErrorMessage(err, 'Failed to cancel task. Please try again.'),
      );
    } finally {
      setIsCancelling(false);
    }
  }

  async function handleConfirmDeleteTask() {
    if (!activeTask || isDeleting) return;

    setIsDeleting(true);
    setErrorMessage(null);

    try {
      await deleteTask(activeTask.id);
      setDeleteModalOpen(false);
      onTaskDeleted?.(activeTask.id);
      onClose();
    } catch (err) {
      setDeleteModalOpen(false);
      setErrorMessage(
        formatApiErrorMessage(err, 'Failed to delete task. Please try again.'),
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <AnimatePresence>
      {activeTask && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label={`Task details: ${activeTask.title}`}
        >
          {/* Slightly Blurred Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/55 backdrop-blur-sm"
          />

          {/* Slide Bar from Right Side */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.26, ease: EASE }}
            className="relative z-10 flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-[#23302B] bg-[#131A17] p-6 shadow-2xl"
          >
            {/* Top Header */}
            <div className="flex items-start justify-between gap-4 border-b border-[#23302B] pb-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                      TASK_PRIORITY_STYLES[activeTask.priority].badge,
                    )}
                  >
                    <span
                      className={cn(
                        'h-1.5 w-1.5 rounded-full',
                        TASK_PRIORITY_STYLES[activeTask.priority].dot,
                      )}
                    />
                    {TASK_PRIORITY_STYLES[activeTask.priority].label} Priority
                  </span>

                  <span
                    className={cn(
                      'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                      ASSIGNMENT_STATUS_STYLES[selectedStatus].badge,
                    )}
                  >
                    {ASSIGNMENT_STATUS_STYLES[selectedStatus].label}
                  </span>

                  {activeTask.requiresReview && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#2E8B57]/40 bg-[#1F5C3A]/35 px-2.5 py-0.5 text-[11px] font-medium text-[#4CAF7D]">
                      <ShieldCheck className="h-3 w-3" />
                      Review Required
                    </span>
                  )}
                </div>

                <h2 className="mt-2 font-heading text-xl font-bold text-[#F0F5F2]">
                  {activeTask.title}
                </h2>
              </div>

              <div className="flex items-center gap-1.5">
                {canManageTask && activeTask.status !== 'cancelled' && (
                  <button
                    type="button"
                    onClick={() => setEditMode((prev) => !prev)}
                    className="rounded-xl border border-[#23302B] bg-[#1A2420] px-2.5 py-1 text-xs font-medium text-[#A3B3AC] hover:border-[#2E8B57] hover:text-[#4CAF7D]"
                  >
                    {editMode ? 'Close Edit' : 'Edit'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close task drawer"
                  className="rounded-xl p-1.5 text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
              >
                <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
                <span>{errorMessage}</span>
              </div>
            )}

            {/* Live Sub-Task Progress Bar at the top of the task drawer */}
            <SubTaskProgressBar progress={subTaskProgress} variant="detailed" className="mt-4" />

            {/* Edit Form for Super Admin / Dept Head / Creator (PATCH /api/v1/tasks/:id) */}
            {editMode && canManageTask && (
              <form
                onSubmit={handleSaveTaskEdits}
                className="mt-4 space-y-3 rounded-2xl border border-[#2E8B57]/40 bg-[#0B0F0E]/80 p-4"
              >
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#A3B3AC]">
                    Task Name
                  </label>
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    required
                    className="h-9 w-full rounded-xl border border-[#23302B] bg-[#131A17] px-3 text-sm text-[#F0F5F2] outline-none focus:border-[#4CAF7D]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#A3B3AC]">
                    Description
                  </label>
                  <textarea
                    rows={3}
                    value={draftDescription}
                    onChange={(e) => setDraftDescription(e.target.value)}
                    className="w-full rounded-xl border border-[#23302B] bg-[#131A17] p-2.5 text-sm text-[#F0F5F2] outline-none focus:border-[#4CAF7D]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#A3B3AC]">
                      Priority
                    </label>
                    <select
                      value={draftPriority}
                      onChange={(e) => setDraftPriority(e.target.value as TaskPriority)}
                      className="h-9 w-full rounded-xl border border-[#23302B] bg-[#131A17] px-2.5 text-xs text-[#F0F5F2] outline-none focus:border-[#4CAF7D]"
                    >
                      <option value="low">Low</option>
                      <option value="medium">Medium</option>
                      <option value="high">High</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#A3B3AC]">
                      Due Date
                    </label>
                    <BangladeshDateInput
                      value={draftDueDate}
                      onChange={setDraftDueDate}
                      className="h-9 w-full rounded-xl border border-[#23302B] bg-[#131A17] px-2.5 text-xs text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D]"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs text-[#F0F5F2]">
                  <input
                    type="checkbox"
                    checked={draftRequiresReview}
                    onChange={(e) => setDraftRequiresReview(e.target.checked)}
                    className="h-3.5 w-3.5 accent-[#2E8B57]"
                  />
                  <span>Requires Review</span>
                </label>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditMode(false)}
                    className="rounded-xl border border-[#23302B] px-3 py-1.5 text-xs text-[#A3B3AC]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingEdit}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#2E8B57] px-3.5 py-1.5 text-xs font-semibold text-[#F0F5F2] hover:bg-[#4CAF7D] hover:text-[#0B0F0E]"
                  >
                    {isSavingEdit && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>Save Changes</span>
                  </button>
                </div>
              </form>
            )}

            {/* Metadata Grid: Assigned By, Department/Team, Due Date, Progress */}
            <div className="mt-5 grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-2xl border border-[#23302B]/80 bg-[#0B0F0E]/75 p-3.5">
                <span className="text-[#6E8078]">Assigned By</span>
                <p className="mt-1 text-sm font-medium text-[#F0F5F2]">
                  {activeTask.creator?.displayName ?? 'Department Leadership'}
                </p>
              </div>

              <div className="rounded-2xl border border-[#23302B]/80 bg-[#0B0F0E]/75 p-3.5">
                <span className="text-[#6E8078]">Department / Scope</span>
                <p className="mt-1 truncate text-sm font-medium text-[#F0F5F2]">
                  {activeTask.department?.name ??
                    activeTask.team?.name ??
                    activeTask.assignmentType.toUpperCase()}
                </p>
              </div>

              <div className="rounded-2xl border border-[#23302B]/80 bg-[#0B0F0E]/75 p-3.5">
                <span className="text-[#6E8078]">Due Date</span>
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-[#F0F5F2]">
                  <Calendar className="h-3.5 w-3.5 text-[#4CAF7D]" />
                  <span>{activeTask.dueDate ?? 'No deadline'}</span>
                </p>
              </div>

              <div className="rounded-2xl border border-[#23302B]/80 bg-[#0B0F0E]/75 p-3.5">
                <span className="text-[#6E8078]">Completion Progress</span>
                <p className="mt-1 text-sm font-medium text-[#F0F5F2]">
                  {activeTask.progress.done} / {Math.max(1, activeTask.progress.total)} Done
                </p>
              </div>
            </div>

            {/* Task Description */}
            <div className="mt-5 rounded-2xl border border-[#23302B] bg-[#0B0F0E]/65 p-4">
              <h3 className="text-xs font-semibold tracking-[0.06em] text-[#4CAF7D] uppercase">
                Description
              </h3>
              <p className="mt-2 text-sm leading-relaxed whitespace-pre-wrap text-[#F0F5F2]">
                {activeTask.description || 'No detailed description provided for this task.'}
              </p>
            </div>

            {/* Sub-Tasks Checklist & Creation */}
            <div className="mt-5 rounded-2xl border border-[#23302B] bg-[#0B0F0E]/65 p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-[0.06em] text-[#4CAF7D] uppercase">
                  <ListTodo className="h-3.5 w-3.5" />
                  <span>
                    Sub-Tasks ({subTaskProgress.completed}/{subTaskProgress.total})
                  </span>
                </h3>
                {isLoadingSubTasks && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#6E8078]" />
                )}
              </div>

              {activeTask.status !== 'cancelled' && (
                <form onSubmit={handleCreateSubTask} className="mt-3 flex items-center gap-2">
                  <input
                    type="text"
                    value={newSubTaskTitle}
                    onChange={(e) => setNewSubTaskTitle(e.target.value)}
                    placeholder="Add a sub-task..."
                    aria-label="New sub-task title"
                    maxLength={200}
                    className="h-9 flex-1 rounded-xl border border-[#23302B] bg-[#131A17] px-3 text-xs text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D]"
                  />
                  <button
                    type="submit"
                    disabled={!newSubTaskTitle.trim() || isCreatingSubTask}
                    className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#2E8B57] px-3 text-xs font-semibold text-[#F0F5F2] transition-colors hover:bg-[#4CAF7D] hover:text-[#0B0F0E] disabled:opacity-50"
                  >
                    {isCreatingSubTask ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Plus className="h-3.5 w-3.5" />
                    )}
                    <span>Add Sub-Task</span>
                  </button>
                </form>
              )}

              {subTasks.length === 0 ? (
                <p className="mt-3 text-xs text-[#6E8078]">
                  No sub-tasks yet. Anyone assigned to or managing this task can add sub-tasks above.
                </p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {subTasks.map((st) => {
                    const isCompleted = st.status === 'COMPLETED';
                    const isRowBusy = updatingSubTaskId === st.id;
                    return (
                      <li
                        key={st.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#23302B] bg-[#131A17] px-3 py-2 text-xs"
                      >
                        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                          <input
                            type="checkbox"
                            checked={isCompleted}
                            disabled={isRowBusy || activeTask.status === 'cancelled'}
                            onChange={() =>
                              handleUpdateSubTaskStatus(
                                st,
                                isCompleted ? 'PENDING' : 'COMPLETED',
                              )
                            }
                            aria-label={`Toggle sub-task ${st.title}`}
                            className="h-3.5 w-3.5 shrink-0 accent-[#2E8B57]"
                          />
                          <span
                            className={cn(
                              'truncate font-medium',
                              isCompleted
                                ? 'text-[#6E8078] line-through'
                                : 'text-[#F0F5F2]',
                            )}
                          >
                            {st.title}
                          </span>
                        </label>

                        <div className="flex items-center gap-1.5">
                          <select
                            value={st.status}
                            disabled={isRowBusy || activeTask.status === 'cancelled'}
                            onChange={(e) =>
                              handleUpdateSubTaskStatus(
                                st,
                                e.target.value as SubTaskStatus,
                              )
                            }
                            aria-label={`Status for sub-task ${st.title}`}
                            className="h-7 rounded-lg border border-[#23302B] bg-[#0B0F0E] px-2 text-[11px] text-[#A3B3AC] outline-none focus:border-[#4CAF7D]"
                          >
                            <option value="PENDING">Pending</option>
                            <option value="IN_PROGRESS">In Progress</option>
                            <option value="COMPLETED">Completed</option>
                          </select>

                          {activeTask.status !== 'cancelled' && (
                            <button
                              type="button"
                              disabled={isRowBusy}
                              onClick={() => handleDeleteSubTask(st.id)}
                              aria-label={`Delete sub-task ${st.title}`}
                              className="rounded-lg p-1 text-[#6E8078] hover:bg-[#1A2420] hover:text-[#FCA5A5] disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {/* Assignees List & Task Assignment */}
            {(Boolean(activeTask.assignments?.length) || canAssignEmployees) && (
              <div className="mt-5 rounded-2xl border border-[#23302B] bg-[#0B0F0E]/65 p-4">
                <h3 className="text-xs font-semibold tracking-[0.06em] text-[#4CAF7D] uppercase">
                  Assigned Members
                </h3>

                {activeTask.assignments && activeTask.assignments.length > 0 ? (
                  <div className="mt-2.5 space-y-2">
                    {activeTask.assignments.map((asg) => (
                      <div
                        key={asg.id}
                        className="flex items-center justify-between rounded-xl border border-[#23302B] bg-[#131A17] px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-medium text-[#F0F5F2]">
                            {asg.employee.fullName}
                          </span>{' '}
                          <span className="font-mono text-[#4CAF7D]">
                            ({asg.employee.employeeCode})
                          </span>
                        </div>
                        <span
                          className={cn(
                            'rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                            ASSIGNMENT_STATUS_STYLES[asg.status].badge,
                          )}
                        >
                          {ASSIGNMENT_STATUS_STYLES[asg.status].label}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-xs text-[#F59E0B]">
                    Not assigned to an individual employee yet.
                  </p>
                )}

                {canAssignEmployees && (
                  <form onSubmit={handleAssignToEmployee} className="mt-3 pt-2 border-t border-[#23302B]">
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#A3B3AC]">
                      <UserCheck className="h-3.5 w-3.5 text-[#4CAF7D]" />
                      <span>Assign / Reassign Task to Employee</span>
                    </label>
                    <div className="flex items-center gap-2">
                      <select
                        value={assignEmployeeId}
                        onChange={(e) => setAssignEmployeeId(e.target.value)}
                        className="h-9 flex-1 rounded-xl border border-[#23302B] bg-[#131A17] px-2.5 text-xs text-[#F0F5F2] outline-none focus:border-[#4CAF7D]"
                      >
                        <option value="">— Select employee —</option>
                        {employees
                          .filter((e) => e.employmentStatus === 'active')
                          .map((emp) => (
                            <option key={emp.id} value={emp.id}>
                              {emp.fullName} ({emp.employeeCode}) — {emp.department.name}
                            </option>
                          ))}
                      </select>
                      <button
                        type="submit"
                        disabled={!assignEmployeeId || isAssigning}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2E8B57] px-3.5 text-xs font-semibold text-[#F0F5F2] transition-colors hover:bg-[#4CAF7D] hover:text-[#0B0F0E] disabled:opacity-50"
                      >
                        {isAssigning && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>Assign</span>
                      </button>
                    </div>
                    {assignNotice && (
                      <p className="mt-1.5 text-xs text-[#4CAF7D]">{assignNotice}</p>
                    )}
                  </form>
                )}
              </div>
            )}

            {/* Update Task Status Section */}
            {activeTask.status !== 'cancelled' && (
              <div className="mt-5 rounded-2xl border border-[#23302B] bg-[#0B0F0E]/65 p-4">
                <h3 className="text-xs font-semibold tracking-[0.06em] text-[#4CAF7D] uppercase">
                  Update Task Status
                </h3>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {(
                    [
                      'todo',
                      'in_progress',
                      'in_review',
                      'changes_requested',
                      'done',
                    ] as const
                  ).map((st) => {
                    const active = selectedStatus === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={isUpdatingStatus}
                        onClick={() => handleUpdateStatus(st)}
                        className={cn(
                          'rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
                          active
                            ? 'border-[#2E8B57] bg-[#1F5C3A]/50 text-[#4CAF7D]'
                            : 'border-[#23302B] bg-[#131A17] text-[#A3B3AC] hover:border-[#2E8B57]/50 hover:text-[#F0F5F2]',
                        )}
                      >
                        {ASSIGNMENT_STATUS_STYLES[st].label}
                      </button>
                    );
                  })}
                </div>
                {statusFeedback && (
                  <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#4CAF7D]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{statusFeedback}</span>
                  </p>
                )}
              </div>
            )}

            {/* Review Request Section (when review is required or user submits for review) */}
            {activeTask.status !== 'cancelled' && (
              <form
                onSubmit={handleSendReviewRequest}
                className="mt-5 rounded-2xl border border-[#2E8B57]/35 bg-[#1F5C3A]/15 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.06em] text-[#4CAF7D] uppercase">
                    <ShieldCheck className="h-4 w-4" />
                    <span>
                      {activeTask.requiresReview
                        ? 'Review Required — Send Review Request'
                        : 'Send Review Request'}
                    </span>
                  </h3>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setReviewTarget('dept_head')}
                    className={cn(
                      'rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
                      reviewTarget === 'dept_head'
                        ? 'border-[#2E8B57] bg-[#1F5C3A]/55 text-[#4CAF7D]'
                        : 'border-[#23302B] bg-[#0B0F0E] text-[#A3B3AC] hover:text-[#F0F5F2]',
                    )}
                  >
                    Send to Dept Head
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewTarget('assignee')}
                    className={cn(
                      'rounded-xl border px-3 py-2 text-xs font-medium transition-colors',
                      reviewTarget === 'assignee'
                        ? 'border-[#2E8B57] bg-[#1F5C3A]/55 text-[#4CAF7D]'
                        : 'border-[#23302B] bg-[#0B0F0E] text-[#A3B3AC] hover:text-[#F0F5F2]',
                    )}
                  >
                    Send to Assignee
                  </button>
                </div>

                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="text"
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="Add review note or completion link..."
                    className="h-9 flex-1 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-xs text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D]"
                  />
                  <button
                    type="submit"
                    disabled={isSendingReview}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2E8B57] px-3.5 text-xs font-semibold text-[#F0F5F2] transition-colors hover:bg-[#4CAF7D] hover:text-[#0B0F0E] disabled:opacity-50"
                  >
                    {isSendingReview ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>Send Review</span>
                  </button>
                </div>

                {reviewSentNotice && (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#4CAF7D]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{reviewSentNotice}</span>
                  </p>
                )}
              </form>
            )}

            {/* Suggestions & Comments Thread */}
            <div className="mt-5 flex-1 rounded-2xl border border-[#23302B] bg-[#0B0F0E]/65 p-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-[0.06em] text-[#4CAF7D] uppercase">
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>Suggestions &amp; Comments</span>
                </h3>
                <span className="text-[11px] text-[#6E8078]">
                  {mergedComments.length} {mergedComments.length === 1 ? 'entry' : 'entries'}
                </span>
              </div>

              <div className="mt-3 max-h-56 space-y-2.5 overflow-y-auto pr-1">
                {mergedComments.length === 0 ? (
                  <p className="py-4 text-center text-xs text-[#6E8078]">
                    No suggestions or comments yet.
                  </p>
                ) : (
                  mergedComments.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[#23302B] bg-[#131A17] p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#F0F5F2]">
                            {item.authorName}
                          </span>
                          <span
                            className={cn(
                              'rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase',
                              item.kind === 'suggestion'
                                ? 'bg-[#38BDF8]/15 text-[#38BDF8]'
                                : item.kind === 'review_request'
                                  ? 'bg-[#1F5C3A]/50 text-[#4CAF7D]'
                                  : 'bg-[#1A2420] text-[#A3B3AC]',
                            )}
                          >
                            {item.kind === 'review_request' ? 'Review' : item.kind}
                          </span>
                        </div>
                        <span className="text-[10px] text-[#6E8078]">{item.createdAt}</span>
                      </div>
                      <p className="mt-1.5 leading-relaxed text-[#A3B3AC]">{item.body}</p>
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handlePostCommentOrSuggestion} className="mt-3 space-y-2.5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEntryKind('comment')}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium',
                      entryKind === 'comment'
                        ? 'border-[#2E8B57] bg-[#1F5C3A]/40 text-[#4CAF7D]'
                        : 'border-[#23302B] bg-[#131A17] text-[#A3B3AC]',
                    )}
                  >
                    <MessageSquare className="h-3 w-3" />
                    <span>Comment</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEntryKind('suggestion')}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium',
                      entryKind === 'suggestion'
                        ? 'border-[#38BDF8]/50 bg-[#38BDF8]/15 text-[#38BDF8]'
                        : 'border-[#23302B] bg-[#131A17] text-[#A3B3AC]',
                    )}
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>Suggestion</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={entryBody}
                    onChange={(e) => setEntryBody(e.target.value)}
                    placeholder={
                      entryKind === 'suggestion'
                        ? 'Write a suggestion for this task...'
                        : 'Write a comment...'
                    }
                    className="h-9 flex-1 rounded-xl border border-[#23302B] bg-[#131A17] px-3 text-xs text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D]"
                  />
                  <button
                    type="submit"
                    disabled={!entryBody.trim() || isPostingComment}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#2E8B57] px-3.5 text-xs font-semibold text-[#F0F5F2] transition-colors hover:bg-[#4CAF7D] hover:text-[#0B0F0E] disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Post</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Cancel Task (left) & Delete Task (right, Super Admin only) */}
            {((canManageTask && activeTask.status !== 'cancelled') || canDeleteTask) && (
              <div className="mt-5 border-t border-[#23302B] pt-4">
                {showCancelBox && canManageTask && activeTask.status !== 'cancelled' ? (
                  <form onSubmit={handleConfirmCancelTask} className="space-y-2.5">
                    <label className="block text-xs font-medium text-[#FCA5A5]">
                      Reason for cancellation
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        placeholder="Provide reason to cancel task..."
                        required
                        className="h-9 flex-1 rounded-xl border border-[#EF4444]/40 bg-[#0B0F0E] px-3 text-xs text-[#F0F5F2] outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCancelBox(false)}
                        className="h-9 rounded-xl border border-[#23302B] px-3 text-xs text-[#A3B3AC]"
                      >
                        Back
                      </button>
                      <button
                        type="submit"
                        disabled={!cancelReason.trim() || isCancelling}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#EF4444] px-3.5 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        {isCancelling && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>Confirm Cancel</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {canManageTask && activeTask.status !== 'cancelled' ? (
                      <button
                        type="button"
                        onClick={() => setShowCancelBox(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-1.5 text-xs font-medium text-[#EF4444] transition-colors hover:bg-[#EF4444]/20"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        <span>Cancel Task</span>
                      </button>
                    ) : (
                      <span />
                    )}

                    {canDeleteTask && (
                      <button
                        type="button"
                        onClick={() => setDeleteModalOpen(true)}
                        className="ml-auto inline-flex items-center gap-1.5 rounded-xl border border-[#EF4444]/50 bg-[#EF4444]/15 px-3.5 py-1.5 text-xs font-semibold text-[#FCA5A5] transition-colors hover:bg-[#EF4444] hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Delete Task</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </motion.aside>

          {/* Delete Task Confirmation Modal */}
          <AnimatePresence>
            {deleteModalOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
                role="dialog"
                aria-modal="true"
                aria-labelledby="delete-task-modal-title"
              >
                <motion.div
                  initial={{ opacity: 0, scale: 0.96, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 6 }}
                  className="w-full max-w-md rounded-2xl border border-[#23302B] bg-[#131A17] p-6 shadow-2xl"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/15 text-[#EF4444]">
                      <Trash2 className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3
                        id="delete-task-modal-title"
                        className="font-heading text-base font-bold text-[#F0F5F2]"
                      >
                        Delete Task
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#A3B3AC]">
                        Are you sure you want to permanently delete{' '}
                        <span className="font-semibold text-[#F0F5F2]">
                          &ldquo;{activeTask.title}&rdquo;
                        </span>
                        ? All assignments, sub-tasks, comments, and submissions will be
                        removed immediately. This action cannot be undone.
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex justify-end gap-2.5">
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => setDeleteModalOpen(false)}
                      className="rounded-xl border border-[#23302B] px-4 py-2 text-xs font-medium text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2] disabled:opacity-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={handleConfirmDeleteTask}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#EF4444] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#DC2626] disabled:opacity-50"
                    >
                      {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      <span>Confirm Delete</span>
                    </button>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )}
    </AnimatePresence>
  );
}
