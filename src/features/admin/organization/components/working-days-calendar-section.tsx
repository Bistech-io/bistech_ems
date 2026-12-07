'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Briefcase,
  Calendar as CalendarIcon,
  CalendarOff,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  X,
} from 'lucide-react';
import {
  DEFAULT_WEEKEND_DAYS,
  isOrgWeekendDateKey,
  patchOrganizationSettings,
} from '@/features/attendance/api';
import type {
  DayOverrideStatus,
  OrganizationShiftSettings,
} from '@/features/attendance/types';
import { ApiError, getErrorMessageForCode } from '@/lib/api/errors';
import {
  BACKDROP_TRANSITION,
  MODAL_ANIMATE,
  MODAL_EXIT,
  MODAL_INITIAL,
  MODAL_TRANSITION,
} from '@/lib/ui/motion';
import { cn } from '@/lib/utils';

interface WorkingDaysCalendarSectionProps {
  settings: OrganizationShiftSettings | null;
  canManage: boolean;
  onSettingsUpdated: (updated: OrganizationShiftSettings) => void;
}

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'] as const;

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

function toDateKey(year: number, month: number, day: number): string {
  const m = String(month + 1).padStart(2, '0');
  const d = String(day).padStart(2, '0');
  return `${year}-${m}-${d}`;
}

function formatFullDateLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

const EMPTY_SUBSCRIBE = () => () => {};

function getTodayKey(): string {
  const now = new Date();
  return toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

export function WorkingDaysCalendarSection({
  settings,
  canManage,
  onSettingsUpdated,
}: WorkingDaysCalendarSectionProps) {
  const todayKey = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => getTodayKey(),
    () => '',
  );
  const [viewYear, setViewYear] = useState<number>(() => new Date().getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(() => new Date().getMonth());

  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [targetStatus, setTargetStatus] = useState<DayOverrideStatus>('working');
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedDateKey) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        setSelectedDateKey(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedDateKey, isSaving]);

  const availableYears = useMemo(() => {
    const base = Math.max(viewYear, new Date().getFullYear());
    return [base - 3, base - 2, base - 1, base, base + 1];
  }, [viewYear]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: Array<{ day: number | null; dateKey: string | null }> = [];

    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push({ day: null, dateKey: null });
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({ day, dateKey: toDateKey(viewYear, viewMonth, day) });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleDayClick = (dateKey: string) => {
    if (!canManage) return;
    const currentlyWeekend = isOrgWeekendDateKey(dateKey, settings);
    setSelectedDateKey(dateKey);
    // Pre-select the opposite status so admin can toggle in one click
    setTargetStatus(currentlyWeekend ? 'working' : 'weekend');
    setModalError(null);
    setStatusMessage(null);
  };

  const handleSaveDayStatus = async () => {
    if (!selectedDateKey) return;
    setIsSaving(true);
    setModalError(null);

    try {
      const updated = await patchOrganizationSettings({
        dayOverrides: {
          [selectedDateKey]: targetStatus,
        },
      });
      onSettingsUpdated(updated);
      setStatusMessage(
        `${formatFullDateLabel(selectedDateKey)} updated to ${
          targetStatus === 'working' ? 'Working Day' : 'Weekend'
        }.`,
      );
      setSelectedDateKey(null);
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message || getErrorMessageForCode(err.code)
          : 'Failed to update day schedule. Please try again.';
      setModalError(msg);
    } finally {
      setIsSaving(false);
    }
  };

  const selectedCurrentStatus: DayOverrideStatus | null = selectedDateKey
    ? isOrgWeekendDateKey(selectedDateKey, settings)
      ? 'weekend'
      : 'working'
    : null;

  const weekendDaysCount = (settings?.weekendDays ?? DEFAULT_WEEKEND_DAYS).length;

  return (
    <>
      <section className="rounded-3xl border border-[#23302B] bg-[#131A17] p-6 lg:col-span-12">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
              <CalendarIcon className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-heading text-lg font-semibold text-[#F0F5F2]">
                Working Days &amp; Weekend Calendar
              </h2>
              <p className="text-xs text-[#A3B3AC]">
                Default weekends are set to Friday &amp; Saturday ({weekendDaysCount} days/week).{' '}
                {canManage
                  ? 'Click any date on the calendar to switch between Working Day and Weekend.'
                  : 'View organization working days and weekends.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[#A3B3AC]">
              <span className="h-2 w-2 rounded-full bg-[#4CAF7D]" />
              Working Day
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#A3B3AC]">
              <span className="h-2 w-2 rounded-full bg-[#6E8078]/60" />
              Weekend
            </span>
          </div>
        </div>

        {/* Calendar Card */}
        <div className="mt-5 rounded-2xl border border-[#23302B] bg-[#0B0F0E]/60 p-4 sm:p-5">
          {/* Calendar Header: Month / Year Dropdowns & Prev/Next */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1F5C3A]/40 text-[#4CAF7D] sm:h-9 sm:w-9">
                <CalendarIcon className="h-4 w-4" />
              </span>
              <div className="flex items-center gap-1.5">
                <select
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                  aria-label="Select calendar month"
                  className="h-8 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-2 text-xs font-semibold text-[#F0F5F2] outline-none focus:border-[#4CAF7D] sm:px-2.5"
                >
                  {MONTHS.map((mName, idx) => (
                    <option key={mName} value={idx}>
                      {mName}
                    </option>
                  ))}
                </select>
                <select
                  value={viewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))}
                  aria-label="Select calendar year"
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

          {/* Weekday Labels */}
          <div className="mt-4 grid grid-cols-7 gap-1.5 text-center sm:mt-5">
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
          <div className="mt-1.5 grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell, idx) => {
              if (!cell.day || !cell.dateKey) {
                return <div key={`empty-${idx}`} className="h-11 sm:h-12" />;
              }

              const override = settings?.dayOverrides?.[cell.dateKey];
              const isWeekend = isOrgWeekendDateKey(cell.dateKey, settings);
              const isToday = cell.dateKey === todayKey;

              return (
                <motion.button
                  key={cell.dateKey}
                  type="button"
                  whileTap={canManage ? { scale: 0.95 } : undefined}
                  disabled={!canManage}
                  onClick={() => handleDayClick(cell.dateKey!)}
                  aria-label={`${cell.dateKey} — ${isWeekend ? 'Weekend' : 'Working Day'}${
                    override ? ' (Modified)' : ''
                  }`}
                  title={`${cell.dateKey} • ${isWeekend ? 'Weekend' : 'Working Day'}${
                    canManage ? ' (Click to change)' : ''
                  }`}
                  className={cn(
                    'relative flex h-11 flex-col items-center justify-center rounded-xl border text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D] sm:h-12 sm:rounded-2xl',
                    canManage ? 'cursor-pointer' : 'cursor-default',
                    isWeekend
                      ? 'border-[#23302B]/60 bg-[#6E8078]/15 text-[#A3B3AC] hover:bg-[#6E8078]/25 hover:text-[#F0F5F2]'
                      : 'border-[#2E8B57]/25 bg-[#4CAF7D]/15 text-[#F0F5F2] hover:bg-[#4CAF7D]/25',
                    override === 'working' && 'border-2 border-[#1F5C3A]',
                    override === 'weekend' && 'border-2 border-[#525E59]',
                    isToday && !override && 'border-2 border-[#2E8B57]',
                    isToday && override && 'ring-2 ring-[#2E8B57]/50',
                  )}
                >
                  <span
                    className={cn(
                      'font-heading text-xs font-semibold leading-none sm:text-sm',
                      isToday && 'text-[#4CAF7D]',
                    )}
                  >
                    {cell.day}
                  </span>
                  <span
                    className={cn(
                      'mt-1.5 h-1.5 w-1.5 rounded-full',
                      isWeekend ? 'bg-[#6E8078]/55' : 'bg-[#4CAF7D]',
                    )}
                  />
                </motion.button>
              );
            })}
          </div>
        </div>

        {statusMessage && (
          <div
            role="status"
            className="mt-4 flex items-center gap-2 rounded-2xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 px-4 py-3 text-xs font-medium text-[#4CAF7D]"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}
      </section>

      {/* Day Type Change Modal */}
      <AnimatePresence>
        {selectedDateKey && selectedCurrentStatus && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={BACKDROP_TRANSITION}
            onClick={() => !isSaving && setSelectedDateKey(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="day-override-modal-title"
              initial={MODAL_INITIAL}
              animate={MODAL_ANIMATE}
              exit={MODAL_EXIT}
              transition={MODAL_TRANSITION}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-3xl border border-[#23302B] bg-[#131A17] p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3
                    id="day-override-modal-title"
                    className="font-heading text-base font-bold text-[#F0F5F2]"
                  >
                    Change Day Schedule
                  </h3>
                  <p className="mt-1 text-xs text-[#A3B3AC]">
                    {formatFullDateLabel(selectedDateKey)}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setSelectedDateKey(null)}
                  aria-label="Close modal"
                  className="rounded-xl p-1.5 text-[#A3B3AC] transition-colors hover:bg-[#1A2420] hover:text-[#F0F5F2] disabled:opacity-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 flex items-center justify-between rounded-2xl border border-[#23302B] bg-[#0B0F0E]/75 px-4 py-3 text-xs">
                <span className="text-[#A3B3AC]">Current Status</span>
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold',
                    selectedCurrentStatus === 'weekend'
                      ? 'border-[#23302B] bg-[#1A2420] text-[#A3B3AC]'
                      : 'border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]',
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      selectedCurrentStatus === 'weekend' ? 'bg-[#6E8078]' : 'bg-[#4CAF7D]',
                    )}
                  />
                  {selectedCurrentStatus === 'weekend' ? 'Weekend' : 'Working Day'}
                </span>
              </div>

              <div className="mt-4 space-y-2.5">
                <p className="text-xs font-medium text-[#A3B3AC]">Set this date as:</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setTargetStatus('working')}
                    className={cn(
                      'flex flex-col items-start gap-1.5 rounded-2xl border p-3.5 text-left transition-colors',
                      targetStatus === 'working'
                        ? 'border-[#4CAF7D] bg-[#1F5C3A]/35 text-[#F0F5F2]'
                        : 'border-[#23302B] bg-[#0B0F0E]/60 text-[#A3B3AC] hover:border-[#2E8B57]/50',
                    )}
                  >
                    <Briefcase className="h-4 w-4 text-[#4CAF7D]" />
                    <span className="text-xs font-semibold text-[#F0F5F2]">Working Day</span>
                    <span className="text-[11px] leading-snug text-[#A3B3AC]">
                      Regular office day
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setTargetStatus('weekend')}
                    className={cn(
                      'flex flex-col items-start gap-1.5 rounded-2xl border p-3.5 text-left transition-colors',
                      targetStatus === 'weekend'
                        ? 'border-[#4CAF7D] bg-[#1F5C3A]/35 text-[#F0F5F2]'
                        : 'border-[#23302B] bg-[#0B0F0E]/60 text-[#A3B3AC] hover:border-[#2E8B57]/50',
                    )}
                  >
                    <CalendarOff className="h-4 w-4 text-[#A3B3AC]" />
                    <span className="text-xs font-semibold text-[#F0F5F2]">Weekend</span>
                    <span className="text-[11px] leading-snug text-[#A3B3AC]">
                      Weekly off day
                    </span>
                  </button>
                </div>
              </div>

              {modalError && (
                <div
                  role="alert"
                  className="mt-4 flex items-center gap-2 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3.5 py-2.5 text-xs text-[#FCA5A5]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 text-[#EF4444]" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="mt-6 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setSelectedDateKey(null)}
                  className="h-10 rounded-2xl border border-[#23302B] bg-[#0B0F0E] px-4 text-xs font-semibold text-[#A3B3AC] transition-colors hover:text-[#F0F5F2] disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={isSaving || targetStatus === selectedCurrentStatus}
                  onClick={handleSaveDayStatus}
                  className="inline-flex h-10 items-center gap-2 rounded-2xl bg-[#2E8B57] px-5 text-xs font-semibold text-[#F0F5F2] shadow-[0_6px_20px_-6px_rgba(46,139,87,0.55)] transition-colors hover:bg-[#4CAF7D] hover:text-[#0B0F0E] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Save Changes</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
