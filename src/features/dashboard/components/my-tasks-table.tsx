'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Building2, Calendar, CheckSquare, Plus } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { TaskCommentItem, TaskItem } from '@/features/tasks/types';
import { useDeferredMount } from '@/lib/ui/use-deferred-mount';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import type { EmployeeTaskItem, TaskAssignmentStatus, TaskPriority } from '../types';

const CreateTaskModal = dynamic(
  () => import('@/features/tasks/components/create-task-modal').then((mod) => mod.CreateTaskModal),
  { ssr: false },
);
const TaskDetailDrawer = dynamic(
  () => import('@/features/tasks/components/task-detail-drawer').then((mod) => mod.TaskDetailDrawer),
  { ssr: false },
);

interface MyTasksTableProps {
  tasks: EmployeeTaskItem[];
}

type FilterTab = 'all' | 'open' | 'in_review' | 'done';

const STATUS_META: Record<
  TaskAssignmentStatus,
  { label: string; className: string; progressPct: number; barClass: string }
> = {
  todo: {
    label: 'To Do',
    className: 'border-[#23302B] bg-[#1A2420] text-[#A3B3AC]',
    progressPct: 0,
    barClass: 'from-[#4CAF7D] to-[#4CAF7D]',
  },
  in_progress: {
    label: 'In Progress',
    className: 'border-[#38BDF8]/30 bg-[#38BDF8]/15 text-[#38BDF8]',
    progressPct: 45,
    barClass:
      'from-[#0284C7] via-[#38BDF8] to-[#4CAF7D] shadow-[0_0_12px_-1px_rgba(56,189,248,0.55)]',
  },
  in_review: {
    label: 'In Review',
    className: 'border-[#2E8B57]/40 bg-[#1F5C3A]/50 text-[#4CAF7D]',
    progressPct: 80,
    barClass:
      'from-[#2E8B57] via-[#3CA36E] to-[#5EEAD4] shadow-[0_0_12px_-1px_rgba(76,175,125,0.55)]',
  },
  changes_requested: {
    label: 'Changes Requested',
    className: 'border-[#F59E0B]/30 bg-[#F59E0B]/15 text-[#F59E0B]',
    progressPct: 60,
    barClass:
      'from-[#D97706] via-[#F59E0B] to-[#FCD34D] shadow-[0_0_12px_-1px_rgba(245,158,11,0.55)]',
  },
  done: {
    label: 'Done',
    className: 'border-[#4CAF7D]/30 bg-[#4CAF7D]/15 text-[#4CAF7D]',
    progressPct: 100,
    barClass:
      'from-[#2E8B57] via-[#4CAF7D] to-[#6EE7B7] shadow-[0_0_12px_-1px_rgba(76,175,125,0.65)]',
  },
};

const PRIORITY_META: Record<
  TaskPriority,
  { label: string; dotClass: string; badgeClass: string }
> = {
  urgent: {
    label: 'Urgent',
    dotClass: 'bg-[#EF4444]',
    badgeClass: 'border-[#EF4444]/35 bg-[#EF4444]/12 text-[#FCA5A5]',
  },
  high: {
    label: 'High',
    dotClass: 'bg-[#F59E0B]',
    badgeClass: 'border-[#F59E0B]/35 bg-[#F59E0B]/12 text-[#F59E0B]',
  },
  medium: {
    label: 'Medium',
    dotClass: 'bg-[#38BDF8]',
    badgeClass: 'border-[#38BDF8]/35 bg-[#38BDF8]/12 text-[#38BDF8]',
  },
  low: {
    label: 'Low',
    dotClass: 'bg-[#6E8078]',
    badgeClass: 'border-[#23302B] bg-[#1A2420] text-[#A3B3AC]',
  },
};

export function MyTasksTable({ tasks }: MyTasksTableProps) {
  const { user, session, activeRole } = useAuth();
  const currentUserName = session?.user.name ?? user?.name ?? 'Team Member';
  const canManage = activeRole === 'super_admin' || activeRole === 'dept_head';

  const [filter, setFilter] = useState<FilterTab>('all');
  const [addedTasks, setAddedTasks] = useState<EmployeeTaskItem[]>([]);
  const [statusOverrides, setStatusOverrides] = useState<Record<string, TaskAssignmentStatus>>({});
  const [taskUpdates, setTaskUpdates] = useState<Record<string, Partial<EmployeeTaskItem>>>({});
  const [cancelledIds, setCancelledIds] = useState<Record<string, boolean>>({});
  const [selectedTaskItem, setSelectedTaskItem] = useState<TaskItem | null>(null);
  const [selectedTaskStatus, setSelectedTaskStatus] = useState<TaskAssignmentStatus>('todo');
  const [commentsMap, setCommentsMap] = useState<Record<string, TaskCommentItem[]>>({});
  const [createOpen, setCreateOpen] = useState(false);
  const mountCreateModal = useDeferredMount(createOpen);
  const mountTaskDrawer = useDeferredMount(selectedTaskItem !== null);

  const localTasks = useMemo(() => {
    const combined = [...addedTasks, ...tasks];
    return combined
      .filter((t) => !cancelledIds[t.id])
      .map((t) => ({
        ...t,
        ...(taskUpdates[t.id] ?? {}),
        status: statusOverrides[t.id] ?? t.status,
      }));
  }, [addedTasks, tasks, cancelledIds, taskUpdates, statusOverrides]);

  const filteredTasks = localTasks.filter((task) => {
    if (filter === 'open') return task.status !== 'done';
    if (filter === 'in_review') {
      return task.status === 'in_review' || task.status === 'changes_requested';
    }
    if (filter === 'done') return task.status === 'done';
    return true;
  });

  function openTaskInDrawer(item: EmployeeTaskItem) {
    setSelectedTaskStatus(item.status);
    setSelectedTaskItem({
      id: item.id,
      title: item.title,
      description: `Deliverable under ${item.projectOrTeam}.`,
      priority: item.priority,
      dueDate: item.dueDate,
      assignmentType: item.assignmentType,
      requiresReview: item.assignmentType !== 'self',
      status: 'active',
      department: { id: 'dept', name: item.projectOrTeam },
      creator: { id: 'lead', displayName: 'Department Leadership' },
      progress: { done: item.status === 'done' ? 1 : 0, total: 1 },
      createdAt: item.dueDate,
    });
  }

  return (
    <section className="flex flex-col gap-5 rounded-[2rem] border border-[#23302B] bg-[#131A17] p-4 sm:p-6 md:p-7">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#2E8B57]/40 bg-[#1F5C3A]/50 text-[#4CAF7D]">
            <CheckSquare className="h-4 w-4" />
          </span>
          <div>
            <h2 className="font-heading text-lg font-bold text-[#F0F5F2]">
              My Task Assignments
            </h2>
            <p className="text-xs text-[#A3B3AC]">
              Active deliverables across self, individual, and team tasks
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[#23302B] bg-[#0B0F0E] p-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'open', label: 'Open' },
                { id: 'in_review', label: 'Review' },
                { id: 'done', label: 'Done' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`cursor-pointer rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  filter === tab.id
                    ? 'bg-[#2E8B57] text-[#F0F5F2]'
                    : 'text-[#A3B3AC] hover:text-[#F0F5F2]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#2E8B57] px-3 text-xs font-semibold text-[#F0F5F2] transition-colors hover:bg-[#4CAF7D] hover:text-[#0B0F0E]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Task</span>
          </button>

          <Link
            href="/tasks"
            className="inline-flex h-8 items-center rounded-full border border-[#23302B] bg-[#0B0F0E] px-3 text-xs font-medium text-[#4CAF7D] transition-colors hover:border-[#2E8B57]"
          >
            Open Task Board
          </Link>
        </div>
      </div>

      {/* Responsive Task Cards Grid (Optimized for Desktop & Mobile) */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-2xl border border-[#23302B]/70 bg-[#0B0F0E]/40 py-10 text-center text-xs text-[#A3B3AC]">
          No task assignments match this filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {filteredTasks.map((task) => {
            const statusInfo = STATUS_META[task.status];
            const priorityInfo = PRIORITY_META[task.priority];

            return (
              <article
                key={task.id}
                onClick={() => openTaskInDrawer(task)}
                className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-[#23302B] bg-[#0B0F0E]/60 p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2E8B57]/60"
              >
                <div className="space-y-3">
                  {/* Top Badges */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12.5px] font-semibold',
                          priorityInfo.badgeClass,
                        )}
                      >
                        <span className={cn('h-1.5 w-1.5 rounded-full', priorityInfo.dotClass)} />
                        {priorityInfo.label}
                      </span>
                      <span className="rounded-full border border-[#23302B] bg-[#1A2420] px-2 py-0.5 text-[11.5px] font-medium text-[#A3B3AC] capitalize">
                        {task.assignmentType}
                      </span>
                    </div>

                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12.5px] font-semibold whitespace-nowrap',
                        statusInfo.className,
                      )}
                    >
                      {statusInfo.label}
                    </span>
                  </div>

                  {/* Title */}
                  <h3 className="line-clamp-2 font-heading text-sm font-bold text-[#F0F5F2] transition-colors group-hover:text-[#4CAF7D]">
                    {task.title}
                  </h3>

                  {/* Compact Meta Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-[#A3B3AC]">
                      <Building2 className="h-3.5 w-3.5 shrink-0 text-[#4CAF7D]" />
                      <span className="truncate">{task.projectOrTeam}</span>
                    </span>
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 font-mono text-[12.5px] font-semibold whitespace-nowrap',
                        task.isOverdue
                          ? 'text-[#EF4444]'
                          : task.isDueSoon
                            ? 'text-[#F59E0B]'
                            : 'text-[#A3B3AC]',
                      )}
                    >
                      <Calendar className="h-3 w-3" />
                      {task.dueLabel}
                    </span>
                  </div>
                </div>

                {/* Eye-Catching Progress Bar */}
                <div className="mt-3.5 border-t border-[#23302B]/70 pt-3">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="font-medium text-[#6E8078]">Progress</span>
                    <span className="font-mono font-bold text-[#F0F5F2]">
                      {statusInfo.progressPct}%
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={`${task.title} progress`}
                    aria-valuenow={statusInfo.progressPct}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="task-progress-track mt-1.5 h-2 w-full overflow-hidden rounded-full"
                  >
                    {statusInfo.progressPct > 0 && (
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${statusInfo.progressPct}%` }}
                        transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                        className={cn(
                          'h-full rounded-full bg-gradient-to-r',
                          statusInfo.barClass,
                          statusInfo.progressPct < 100 && 'task-progress-shimmer',
                        )}
                      />
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {mountCreateModal && (
        <CreateTaskModal
          open={createOpen}
          canAssignOthers={canManage}
          employees={[]}
          onClose={() => setCreateOpen(false)}
          onCreated={(created) => {
            setAddedTasks((prev) => [
              {
                id: created.id,
                title: created.title,
                projectOrTeam: created.department?.name ?? 'My Workspace',
                assignmentType: created.assignmentType,
                status: 'todo',
                priority: created.priority,
                dueDate: created.dueDate ?? '2026-11-30',
                dueLabel: created.dueDate ?? 'Upcoming',
                isOverdue: false,
                isDueSoon: false,
              },
              ...prev,
            ]);
          }}
        />
      )}

      {mountTaskDrawer && (
        <TaskDetailDrawer
          task={selectedTaskItem}
          currentStatus={selectedTaskStatus}
          canManageTask={canManage}
          canAssignEmployees={canManage}
          currentUserName={currentUserName}
          currentEmployeeId={session?.employeeId ?? null}
          employees={[]}
          comments={selectedTaskItem ? (commentsMap[selectedTaskItem.id] ?? []) : []}
          onClose={() => setSelectedTaskItem(null)}
          onStatusChanged={(taskId, nextStatus) => {
            if (nextStatus === 'cancelled') return;
            setSelectedTaskStatus(nextStatus);
            setStatusOverrides((prev) => ({ ...prev, [taskId]: nextStatus }));
          }}
          onTaskUpdated={(updated) => {
            setTaskUpdates((prev) => ({
              ...prev,
              [updated.id]: {
                title: updated.title,
                priority: updated.priority,
                ...(updated.dueDate ? { dueDate: updated.dueDate } : {}),
              },
            }));
          }}
          onTaskCancelled={(taskId) => {
            setCancelledIds((prev) => ({ ...prev, [taskId]: true }));
            setSelectedTaskItem(null);
          }}
          onTaskAssignedToEmployee={() => {}}
          onCommentAdded={(taskId, item) => {
            setCommentsMap((prev) => ({
              ...prev,
              [taskId]: [...(prev[taskId] ?? []), item],
            }));
          }}
        />
      )}
    </section>
  );
}
