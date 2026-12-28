import type { TaskAssignmentStatus, TaskPriority } from '../types';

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
