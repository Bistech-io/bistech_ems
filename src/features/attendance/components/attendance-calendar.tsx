'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  List,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AttendanceDayRecord, AttendanceDayStatus } from '../types';

interface AttendanceCalendarProps {
  year: number;
  month: number; // 0-indexed (0 = January)
  todayKey: string;
  selectedDateKey: string;
  recordsByDate: Record<string, AttendanceDayRecord>;
  onSelectDate: (dateKey: string) => void;
  onMonthChange: (year: number, month: number) => void;
  /** 'compact' shows status dots; 'detailed' renders spacious day boxes with check-in, check-out, and working time */
  variant?: 'compact' | 'detailed';
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const ATTENDANCE_STATUS_STYLE: Record<
  AttendanceDayStatus,
  { dot: string; badge: string; label: string }
> = {
  present: {
    dot: 'bg-[var(--attendance-present)]',
    badge:
      'border-[var(--attendance-present)]/35 bg-[var(--attendance-present-bg)] text-[var(--attendance-present)]',
    label: 'Present',
  },
  late: {
    dot: 'bg-[var(--attendance-late)]',
    badge:
      'border-[var(--attendance-late)]/35 bg-[var(--attendance-late-bg)] text-[var(--attendance-late)]',
    label: 'Late',
  },
  first_day: {
    dot: 'bg-[var(--attendance-first-day)]',
    badge:
      'border-[var(--attendance-first-day)]/35 bg-[var(--attendance-first-day-bg)] text-[var(--attendance-first-day)]',
    label: 'First Day',
  },
  absent: {
    dot: 'bg-[var(--attendance-absent)]',
    badge:
      'border-[var(--attendance-absent)]/35 bg-[var(--attendance-absent-bg)] text-[var(--attendance-absent)]',
    label: 'Absent',
  },
  holiday: {
    dot: 'bg-[#38BDF8]',
    badge: 'border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#38BDF8]',
    label: 'Holiday',
  },
  weekend: {
    dot: 'bg-[var(--attendance-weekend)]',
    badge:
      'border-[var(--attendance-weekend)]/35 bg-[var(--attendance-weekend-bg)] text-[var(--attendance-weekend)]',
    label: 'Weekend',
  },
  pending: {
    dot: 'bg-[#A3B3AC]/50',
    badge: 'border-[#23302B] bg-[#1A2420] text-[#A3B3AC]',
    label: 'Not Checked In',
  },
  future: {
    dot: 'bg-transparent',
    badge: 'border-[#23302B] bg-[#1A2420] text-[#6E8078]',
    label: 'Upcoming',
  },
  empty: {
    dot: 'bg-transparent',
    badge: 'border-[#23302B] bg-[#1A2420] text-[#6E8078]',
    label: '—',
  },
};

function toDateKey(year: number, month: number, day: number): string {
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function formatReadableDay(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

function formatCompactWorked(totalMinutes: number | null | undefined): string | null {
  if (totalMinutes === null || totalMinutes === undefined || totalMinutes < 0) return null;
  if (totalMinutes < 60) return `${totalMinutes}m`;
  const hrs = Math.round((totalMinutes / 60) * 10) / 10;
  return `${hrs}h`;
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function AttendanceCalendar({
  year,
  month,
  todayKey,
  selectedDateKey,
  recordsByDate,
  onSelectDate,
  onMonthChange,
  variant = 'compact',
}: AttendanceCalendarProps) {
  const isDetailed = variant === 'detailed';
  const [mobileMode, setMobileMode] = useState<'grid' | 'log'>('grid');

  const availableYears = useMemo(() => {
    const base = Math.max(year, 2026);
    return [base - 3, base - 2, base - 1, base, base + 1];
  }, [year]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ day: number | null; dateKey: string | null }> = [];

    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push({ day: null, dateKey: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({ day, dateKey: toDateKey(year, month, day) });
    }
    return cells;
  }, [year, month]);

  const mobileLogEntries = useMemo(() => {
    if (!isDetailed) return [];
    return Object.values(recordsByDate)
      .filter(
        (rec) =>
          rec.status === 'present' ||
          rec.status === 'late' ||
          rec.status === 'absent' ||
          rec.status === 'holiday' ||
          Boolean(rec.checkInTime),
      )
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [isDetailed, recordsByDate]);

  const handlePrevMonth = () => {
    if (month === 0) {
      onMonthChange(year - 1, 11);
    } else {
      onMonthChange(year, month - 1);
    }
  };

  const handleNextMonth = () => {
    if (month === 11) {
      onMonthChange(year + 1, 0);
    } else {
      onMonthChange(year, month + 1);
    }
  };

  return (
    <section className="flex flex-col rounded-3xl border border-[#23302B] bg-[#131A17] p-3.5 sm:p-5 md:p-6">
      {/* Header with Month / Year Selector, Mobile View Switcher & Prev/Next Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1F5C3A]/40 text-[#4CAF7D] sm:h-9 sm:w-9">
            <CalendarIcon className="h-4 w-4" />
          </span>
          <div className="flex items-center gap-1.5">
            <select
              value={month}
              onChange={(e) => onMonthChange(year, Number(e.target.value))}
              aria-label="Select month"
              className="h-8 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-2 text-xs font-semibold text-[#F0F5F2] outline-none focus:border-[#4CAF7D] sm:px-2.5"
            >
              {MONTHS.map((mName, idx) => (
                <option key={mName} value={idx}>
                  {mName}
                </option>
              ))}
            </select>
            <select
              value={year}
              onChange={(e) => onMonthChange(Number(e.target.value), month)}
              aria-label="Select year"
              className="h-8 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-2 text-xs font-semibold text-[#F0F5F2] outline-none focus:border-[#4CAF7D] sm:px-2.5"
            >
              {availableYears.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Mobile-only Calendar / Daily Log toggle for detailed employee calendar */}
          {isDetailed && (
            <div
              role="group"
              aria-label="Mobile calendar view mode"
              className="inline-flex items-center rounded-xl border border-[#23302B] bg-[#0B0F0E] p-0.5 md:hidden"
            >
              <button
                type="button"
                onClick={() => setMobileMode('grid')}
                className={cn(
                  'inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[12.5px] font-semibold transition-colors',
                  mobileMode === 'grid'
                    ? 'bg-[#2E8B57] text-[#F0F5F2]'
                    : 'text-[#A3B3AC] hover:text-[#F0F5F2]',
                )}
              >
                <CalendarIcon className="h-3 w-3" />
                <span>Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setMobileMode('log')}
                className={cn(
                  'inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[12.5px] font-semibold transition-colors',
                  mobileMode === 'log'
                    ? 'bg-[#2E8B57] text-[#F0F5F2]'
                    : 'text-[#A3B3AC] hover:text-[#F0F5F2]',
                )}
              >
                <List className="h-3 w-3" />
                <span>Log</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Previous month"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#23302B] bg-[#0B0F0E] text-[#A3B3AC] transition-colors hover:border-[#2E8B57]/60 hover:text-[#F0F5F2]"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Next month"
            className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#23302B] bg-[#0B0F0E] text-[#A3B3AC] transition-colors hover:border-[#2E8B57]/60 hover:text-[#F0F5F2]"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Mobile Daily Log View (only shown on < md when user switches to 'Log') */}
      {isDetailed && mobileMode === 'log' && (
        <div className="mt-4 space-y-2.5 md:hidden">
          {mobileLogEntries.length === 0 ? (
            <div className="rounded-2xl border border-[#23302B]/70 bg-[#0B0F0E]/50 py-8 text-center text-xs text-[#6E8078]">
              No attendance records logged in {MONTHS[month]} {year}.
            </div>
          ) : (
            mobileLogEntries.map((rec) => {
              const style = ATTENDANCE_STATUS_STYLE[rec.status];
              const isSelected = rec.date === selectedDateKey;
              return (
                <button
                  key={rec.date}
                  type="button"
                  onClick={() => onSelectDate(rec.date)}
                  className={cn(
                    'w-full rounded-2xl border p-3 text-left transition-colors',
                    isSelected
                      ? 'border-[#4CAF7D] bg-[#1F5C3A]/35'
                      : 'border-[#23302B]/80 bg-[#0B0F0E]/65 hover:border-[#2E8B57]/60',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-heading text-xs font-bold text-[#F0F5F2]">
                      {formatReadableDay(rec.date)}
                    </span>
                    <span
                      className={cn(
                        'rounded-full border px-2 py-0.5 text-[11.5px] font-semibold',
                        style.badge,
                      )}
                    >
                      {style.label}
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-2 text-[12.5px]">
                    <div>
                      <span className="block text-[10.5px] text-[#6E8078]">Check In</span>
                      <span
                        className={cn(
                          'font-mono font-semibold',
                          rec.status === 'late'
                            ? 'text-[var(--attendance-late)]'
                            : rec.status === 'first_day'
                              ? 'text-[var(--attendance-first-day)]'
                              : 'text-[var(--attendance-present)]',
                        )}
                      >
                        {rec.checkInTime ?? '—'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10.5px] text-[#6E8078]">Check Out</span>
                      <span className="font-mono font-medium text-[#F0F5F2]">
                        {rec.checkOutTime ?? '—'}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="block text-[10.5px] text-[#6E8078]">Worked</span>
                      <span className="font-mono font-semibold text-[#A3B3AC]">
                        {rec.workedDuration ?? '—'}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}

      {/* Calendar Grid (always shown on md+; shown on mobile when mobileMode === 'grid' or compact variant) */}
      <div className={cn(isDetailed && mobileMode === 'log' && 'hidden md:block')}>
        {/* Weekday Labels */}
        <div
          className={cn(
            'mt-4 grid grid-cols-7 text-center sm:mt-5',
            isDetailed ? 'gap-1 md:gap-2' : 'gap-1.5',
          )}
        >
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-1 text-[11.5px] font-semibold tracking-[0.06em] text-[#6E8078] uppercase sm:text-[12.5px]"
            >
              <span className="sm:hidden">{day.slice(0, 2)}</span>
              <span className="hidden sm:inline">{day}</span>
            </div>
          ))}
        </div>

        {/* Days Grid */}
        <div
          className={cn(
            'mt-1.5 grid grid-cols-7',
            isDetailed ? 'gap-1 md:gap-2' : 'gap-1.5',
          )}
        >
          {calendarCells.map((cell, idx) => {
            if (!cell.day || !cell.dateKey) {
              return (
                <div
                  key={`empty-${idx}`}
                  className={isDetailed ? 'min-h-[54px] md:min-h-[108px]' : 'h-11'}
                />
              );
            }

            const record = recordsByDate[cell.dateKey];
            const status: AttendanceDayStatus = record?.status ?? 'empty';
            const isToday = cell.dateKey === todayKey;
            const isSelected = cell.dateKey === selectedDateKey;
            const style = ATTENDANCE_STATUS_STYLE[status];

            if (isDetailed) {
              const hasAttendanceMetrics =
                status === 'present' ||
                status === 'late' ||
                status === 'first_day' ||
                Boolean(record?.checkInTime);
              const checkInLabel = record?.checkInTime ?? '—';
              const checkOutLabel = record?.checkOutTime ?? '—';
              const workedLabel = record?.workedDuration ?? '—';

              return (
                <motion.button
                  key={cell.dateKey}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onSelectDate(cell.dateKey!)}
                  aria-label={
                    hasAttendanceMetrics
                      ? `${cell.dateKey} — ${style.label}, In ${checkInLabel}, Out ${checkOutLabel}, Worked ${workedLabel}`
                      : `${cell.dateKey} — ${style.label}`
                  }
                  className={cn(
                    'relative flex min-h-[54px] flex-col justify-between rounded-xl border p-1.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D] md:min-h-[108px] md:rounded-2xl md:p-2.5',
                    isSelected
                      ? 'border-[#4CAF7D] bg-[#1F5C3A]/45 text-[#F0F5F2]'
                      : isToday
                        ? 'border-[#2E8B57]/70 bg-[#1A2420] text-[#F0F5F2]'
                        : status === 'weekend'
                          ? 'border-[var(--attendance-weekend)]/25 bg-[var(--attendance-weekend-bg)]/55 text-[var(--attendance-weekend)] hover:border-[var(--attendance-weekend)]/45'
                          : status === 'future' || status === 'empty'
                            ? 'border-transparent bg-[#0B0F0E]/50 text-[#6E8078] hover:border-[#23302B] hover:text-[#A3B3AC]'
                            : 'border-[#23302B]/70 bg-[#0B0F0E]/85 text-[#F0F5F2] hover:border-[#2E8B57]/60 hover:bg-[#1A2420]',
                  )}
                >
                  {/* Day Number & Status Dot */}
                  <div className="flex w-full items-center justify-between gap-0.5 md:gap-1">
                    <span
                      className={cn(
                        'font-heading text-xs font-bold leading-none md:text-sm',
                        isToday && 'text-[#4CAF7D]',
                      )}
                    >
                      {cell.day}
                    </span>
                    <span
                      title={style.label}
                      className={cn('h-1.5 w-1.5 shrink-0 rounded-full md:h-2 md:w-2', style.dot)}
                    />
                  </div>

                  {/* Compact Mobile Summary inside day cell (uncluttered, tap for full 3-metric card below) */}
                  <div className="mt-1 flex w-full items-center justify-center md:hidden">
                    {hasAttendanceMetrics ? (
                      <span
                        className={cn(
                          'truncate font-mono text-[10.5px] font-semibold leading-none',
                          status === 'late'
                            ? 'text-[var(--attendance-late)]'
                            : status === 'first_day'
                              ? 'text-[var(--attendance-first-day)]'
                              : 'text-[var(--attendance-present)]',
                        )}
                      >
                        {formatCompactWorked(record?.workedMinutes) ??
                          (status === 'late'
                            ? 'Late'
                            : status === 'first_day'
                              ? '1st Day'
                              : 'In')}
                      </span>
                    ) : status === 'absent' ? (
                      <span className="text-[10.5px] font-semibold text-[var(--attendance-absent)]">
                        Abs
                      </span>
                    ) : status === 'holiday' ? (
                      <span className="text-[10.5px] font-medium text-[#38BDF8]">Hol</span>
                    ) : status === 'weekend' ? (
                      <span className="text-[10.5px] font-medium text-[var(--attendance-weekend)]">
                        Off
                      </span>
                    ) : null}
                  </div>

                  {/* Full 3 Short Attendance Metrics on Tablet/Desktop (md+) */}
                  <div className="hidden w-full md:block">
                    {hasAttendanceMetrics ? (
                      <div className="mt-1.5 w-full space-y-0.5 text-[12.5px] leading-tight">
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[#6E8078]">In</span>
                          <span
                            className={cn(
                              'truncate font-mono font-semibold',
                              status === 'late'
                                ? 'text-[var(--attendance-late)]'
                                : status === 'first_day'
                                  ? 'text-[var(--attendance-first-day)]'
                                  : 'text-[var(--attendance-present)]',
                            )}
                          >
                            {checkInLabel}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[#6E8078]">Out</span>
                          <span className="truncate font-mono font-medium text-[#F0F5F2]">
                            {checkOutLabel}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1 border-t border-[#23302B]/60 pt-0.5">
                          <span className="text-[#6E8078]">Work</span>
                          <span className="truncate font-mono font-semibold text-[#A3B3AC]">
                            {workedLabel}
                          </span>
                        </div>
                      </div>
                    ) : status === 'absent' ? (
                      <span className="mt-auto block text-[11.5px] font-semibold tracking-wide text-[var(--attendance-absent)]">
                        Absent
                      </span>
                    ) : status === 'holiday' ? (
                      <span className="mt-auto block text-[11.5px] font-medium text-[#38BDF8]">
                        Holiday
                      </span>
                    ) : status === 'weekend' ? (
                      <span className="mt-auto block text-[11.5px] font-medium text-[var(--attendance-weekend)]">
                        Off
                      </span>
                    ) : status === 'pending' ? (
                      <span className="mt-auto block text-[11.5px] font-medium text-[#A3B3AC]">
                        Pending
                      </span>
                    ) : (
                      <span className="mt-auto block text-[11.5px] text-[#6E8078]/60">—</span>
                    )}
                  </div>
                </motion.button>
              );
            }

            return (
              <motion.button
                key={cell.dateKey}
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => onSelectDate(cell.dateKey!)}
                aria-label={`${cell.dateKey} — ${style.label}`}
                className={cn(
                  'relative flex h-11 flex-col items-center justify-center rounded-xl border text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]',
                  isSelected
                    ? 'border-[#4CAF7D] bg-[#1F5C3A]/45 text-[#F0F5F2]'
                    : isToday
                      ? 'border-[#2E8B57]/70 bg-[#1A2420] text-[#F0F5F2]'
                      : status === 'weekend'
                        ? 'border-[var(--attendance-weekend)]/25 bg-[var(--attendance-weekend-bg)]/55 text-[var(--attendance-weekend)] hover:border-[var(--attendance-weekend)]/45'
                        : status === 'future' || status === 'empty'
                          ? 'border-transparent bg-[#0B0F0E]/50 text-[#6E8078] hover:border-[#23302B] hover:text-[#A3B3AC]'
                          : 'border-[#23302B]/70 bg-[#0B0F0E]/85 text-[#F0F5F2] hover:border-[#2E8B57]/60 hover:bg-[#1A2420]',
                )}
              >
                <span>{cell.day}</span>
                <span className={cn('mt-1 h-1.5 w-1.5 rounded-full', style.dot)} />
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#23302B]/80 pt-3 text-[12.5px] text-[#A3B3AC] sm:mt-5 sm:pt-3.5">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[var(--attendance-first-day)]" />
          First Day
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[var(--attendance-present)]" />
          Present
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[var(--attendance-late)]" />
          Late
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[var(--attendance-absent)]" />
          Absent
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[var(--attendance-weekend)]" />
          Weekend
        </span>
      </div>
    </section>
  );
}
