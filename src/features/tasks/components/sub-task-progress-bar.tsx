'use client';

import { motion } from 'framer-motion';
import type { SubTaskProgress } from '../types';
import { cn } from '@/lib/utils';

interface SubTaskProgressBarProps {
  progress: SubTaskProgress;
  variant?: 'compact' | 'detailed' | 'card';
  className?: string;
}

/** Displays live sub-task completion percentage and counts as an accessible, eye-catching progress bar. */
export function SubTaskProgressBar({
  progress,
  variant = 'compact',
  className,
}: SubTaskProgressBarProps) {
  const percentage = Math.max(0, Math.min(100, progress.completionPercentage));
  const inProgressPct =
    progress.total > 0
      ? Math.max(
          0,
          Math.min(100 - percentage, Math.round((progress.inProgress / progress.total) * 100)),
        )
      : 0;

  if (variant === 'compact') {
    return (
      <div className={cn('mt-1.5 flex items-center gap-2', className)}>
        <div
          role="progressbar"
          aria-label="Sub-task completion progress"
          aria-valuenow={percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          className="task-progress-track h-2 w-28 overflow-hidden rounded-full"
        >
          <div
            className={cn(
              'h-full rounded-full bg-gradient-to-r from-[#2E8B57] via-[#3CA36E] to-[#5EEAD4] transition-all duration-300',
              percentage > 0 && percentage < 100 && 'task-progress-shimmer',
            )}
            style={{ width: `${percentage}%` }}
          />
        </div>
        <span className="font-mono text-[12.5px] font-semibold text-[#A3B3AC]">
          {progress.completed}/{progress.total} ({percentage}%)
        </span>
      </div>
    );
  }

  if (variant === 'card') {
    const isComplete = percentage === 100;
    return (
      <div
        className={cn(
          'rounded-2xl border border-[#23302B]/80 bg-[#0B0F0E]/60 px-3.5 py-2.5',
          className,
        )}
      >
        <div className="flex items-center justify-between gap-2 text-[12.5px]">
          <span className="font-medium text-[#A3B3AC]">Sub-task Progress</span>
          <span
            className={cn(
              'rounded-full px-2 py-0.5 font-mono text-[12.5px] font-bold',
              isComplete
                ? 'bg-[#1F5C3A]/50 text-[#4CAF7D]'
                : percentage > 0
                  ? 'bg-[#38BDF8]/15 text-[#38BDF8]'
                  : 'bg-[#1A2420] text-[#A3B3AC]',
            )}
          >
            {progress.completed}/{progress.total} ({percentage}%)
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Sub-task completion progress"
          aria-valuenow={percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          className="task-progress-track mt-2 flex h-2.5 w-full overflow-hidden rounded-full"
        >
          {percentage > 0 && (
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${percentage}%` }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                'h-full rounded-full bg-gradient-to-r from-[#2E8B57] via-[#4CAF7D] to-[#6EE7B7] shadow-[0_0_12px_-1px_rgba(76,175,125,0.65)]',
                !isComplete && 'task-progress-shimmer',
              )}
            />
          )}
          {inProgressPct > 0 && (
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${inProgressPct}%` }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              className="h-full bg-gradient-to-r from-[#0EA5E9] to-[#38BDF8] opacity-85"
            />
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'rounded-2xl border border-[#23302B] bg-[#0B0F0E]/80 p-3.5',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-[#F0F5F2]">
          Sub-Task Progress ({progress.completed} / {progress.total} completed)
        </span>
        <span className="font-mono font-semibold text-[#4CAF7D]">{percentage}%</span>
      </div>

      <div
        role="progressbar"
        aria-label="Sub-task completion progress"
        aria-valuenow={percentage}
        aria-valuemin={0}
        aria-valuemax={100}
        className="task-progress-track mt-2 flex h-2.5 w-full overflow-hidden rounded-full"
      >
        <div
          className={cn(
            'h-full rounded-full bg-gradient-to-r from-[#2E8B57] via-[#4CAF7D] to-[#6EE7B7] shadow-[0_0_10px_-1px_rgba(76,175,125,0.55)] transition-all duration-300',
            percentage > 0 && percentage < 100 && 'task-progress-shimmer',
          )}
          style={{ width: `${percentage}%` }}
        />
        {inProgressPct > 0 && (
          <div
            className="h-full bg-[#38BDF8]/80 transition-all duration-300"
            style={{ width: `${inProgressPct}%` }}
          />
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-3 text-[12.5px] text-[#A3B3AC]">
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-[#4CAF7D]" />
          {progress.completed} Completed
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-[#38BDF8]" />
          {progress.inProgress} In Progress
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-full bg-[#6E8078]" />
          {progress.pending} Pending
        </span>
      </div>
    </div>
  );
}
