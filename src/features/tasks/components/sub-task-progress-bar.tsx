'use client';

import type { SubTaskProgress } from '../types';
import { cn } from '@/lib/utils';

interface SubTaskProgressBarProps {
  progress: SubTaskProgress;
  variant?: 'compact' | 'detailed';
  className?: string;
}

/** Displays live sub-task completion percentage and counts as an accessible progress bar. */
export function SubTaskProgressBar({
  progress,
  variant = 'compact',
  className,
}: SubTaskProgressBarProps) {
  const percentage = Math.max(0, Math.min(100, progress.completionPercentage));

  if (variant === 'compact') {
    return (
      <div className={cn('mt-1.5 flex items-center gap-2', className)}>
        <div
          role="progressbar"
          aria-label="Sub-task completion progress"
          aria-valuenow={percentage}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1.5 w-24 overflow-hidden rounded-full bg-[#23302B]"
        >
          <div
            className="h-full rounded-full bg-[#4CAF7D] transition-all duration-300"
            style={{ width: `${percentage}%` }}
          />
        </div>
        <span className="font-mono text-[11px] text-[#A3B3AC]">
          {progress.completed}/{progress.total} ({percentage}%)
        </span>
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
        className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#1A2420]"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#2E8B57] to-[#4CAF7D] transition-all duration-300"
          style={{ width: `${percentage}%` }}
        />
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-[#A3B3AC]">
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
