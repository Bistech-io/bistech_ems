'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowUpRight,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Fingerprint,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Timer,
  TrendingUp,
  Wifi,
  X,
} from 'lucide-react';
import { can } from '@/lib/auth/permissions';
import { useAuth } from '@/providers/auth-provider';
import {
  BACKDROP_TRANSITION,
  MODAL_ANIMATE,
  MODAL_EXIT,
  MODAL_INITIAL,
  MODAL_TRANSITION,
} from '@/lib/ui/motion';
import { cn } from '@/lib/utils';
import {
  fetchMyAttendanceBoard,
  fetchMyFirstCheckInDate,
  fetchOrganizationSettings,
  isOrgWeekendDateKey,
  patchOrganizationSettings,
  type AttendanceBoardData,
  type AttendanceRecordDto,
} from '../api';
import type { AttendanceDayRecord, OrganizationShiftSettings } from '../types';
import { hasOfficeHoursStarted } from '../lib/attendance-popup-window';
import { ATTENDANCE_STATUS_STYLE, AttendanceCalendar } from './attendance-calendar';

const EASE = [0.22, 1, 0.36, 1] as const;

function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getMonthBounds(year: number, month: number): { from: string; to: string } {
  const m = String(month + 1).padStart(2, '0');
  const lastDay = new Date(year, month + 1, 0).getDate();
  const d = String(lastDay).padStart(2, '0');
  return {
    from: `${year}-${m}-01`,
    to: `${year}-${m}-${d}`,
  };
}

function formatTimeFromIso(iso: string | null | undefined, timezone = 'Asia/Dhaka'): string | undefined {
  if (!iso) return undefined;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return undefined;
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: timezone,
    }).format(parsed);
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(parsed);
  }
}

function format24hTo12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr ?? 0);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

function formatLateDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min late`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins > 0 ? `${hrs}h ${mins}m late` : `${hrs}h late`;
}

function formatStopwatch(elapsedSeconds: number): string {
  const safe = Math.max(0, Math.floor(elapsedSeconds));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function computeStopwatchState(
  checkInIso: string | null | undefined,
  checkOutIso: string | null | undefined,
  workEndHhMm: string,
  now: Date | null,
): { display: string; isShiftEnded: boolean; isCheckedOut: boolean; isActive: boolean } {
  if (!checkInIso || !now) {
    return { display: '00:00:00', isShiftEnded: false, isCheckedOut: false, isActive: false };
  }

  const checkInDate = new Date(checkInIso);
  if (Number.isNaN(checkInDate.getTime())) {
    return { display: '00:00:00', isShiftEnded: false, isCheckedOut: false, isActive: false };
  }

  if (checkOutIso) {
    const checkOutDate = new Date(checkOutIso);
    if (!Number.isNaN(checkOutDate.getTime())) {
      const elapsedSeconds = Math.max(
        0,
        Math.floor((checkOutDate.getTime() - checkInDate.getTime()) / 1000),
      );
      return {
        display: formatStopwatch(elapsedSeconds),
        isShiftEnded: false,
        isCheckedOut: true,
        isActive: false,
      };
    }
  }

  const [endHStr, endMStr] = workEndHhMm.split(':');
  const endH = Number(endHStr);
  const endM = Number(endMStr ?? 0);

  const shiftEndDate = new Date(checkInDate);
  if (!Number.isNaN(endH) && !Number.isNaN(endM)) {
    shiftEndDate.setHours(endH, endM, 0, 0);
  } else {
    shiftEndDate.setHours(18, 0, 0, 0);
  }

  const nowMs = now.getTime();
  const shiftEndMs = shiftEndDate.getTime();
  const isShiftEnded = nowMs >= shiftEndMs;

  // Stop the stopwatch once shift ends
  const effectiveNowMs = isShiftEnded ? shiftEndMs : nowMs;
  const elapsedSeconds = Math.max(0, Math.floor((effectiveNowMs - checkInDate.getTime()) / 1000));

  return {
    display: formatStopwatch(elapsedSeconds),
    isShiftEnded,
    isCheckedOut: false,
    isActive: !isShiftEnded,
  };
}

function buildCalendarRecordsMap(
  year: number,
  month: number,
  todayKey: string,
  board: AttendanceBoardData | null,
  localCheckIn: AttendanceDayRecord | null,
  firstCheckInDate: string | null,
  officeHoursStarted: boolean,
  workStartLabel: string,
  shiftSettings?: OrganizationShiftSettings | null,
): Record<string, AttendanceDayRecord> {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const records: Record<string, AttendanceDayRecord> = {};
  const tz = board?.timezone ?? 'Asia/Dhaka';

  const apiRecordsByDate = new Map<string, AttendanceBoardData['records'][number]>();
  if (board?.records) {
    for (const rec of board.records) {
      apiRecordsByDate.set(rec.workDate, rec);
    }
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const d = new Date(year, month, day);
    const key = formatDateKey(d);

    const apiRec = apiRecordsByDate.get(key);
    if (apiRec) {
      // Count attendance/absence only from the employee's first check-in date, not joining date
      if (
        apiRec.isDerived &&
        apiRec.status === 'absent' &&
        (!firstCheckInDate || key < firstCheckInDate)
      ) {
        records[key] = {
          date: key,
          status: 'empty',
          note: 'No attendance record',
        };
        continue;
      }

      const mergedCheckOutIso =
        apiRec.checkOutAt ??
        (key === todayKey ? (localCheckIn?.checkOutIso ?? board?.today?.checkOutAt ?? null) : null);

      records[key] = {
        date: key,
        status: apiRec.status,
        checkInIso: apiRec.checkInAt,
        checkInTime: formatTimeFromIso(apiRec.checkInAt, tz),
        checkOutIso: mergedCheckOutIso,
        checkOutTime: formatTimeFromIso(mergedCheckOutIso, tz),
        lateMinutes: apiRec.lateMinutes,
        note:
          apiRec.note ??
          (apiRec.isDerived ? 'Derived absent (no check-in recorded)' : undefined),
        isDerived: apiRec.isDerived,
      };
      continue;
    }

    if (key === todayKey) {
      if (localCheckIn) {
        records[key] = localCheckIn;
        continue;
      }
      if (
        board?.today &&
        board.today.status !== 'not_checked_in' &&
        !(board.today.status === 'absent' && !firstCheckInDate)
      ) {
        const todayCheckOutIso = board.today.checkOutAt ?? null;
        records[key] = {
          date: key,
          status: board.today.status,
          checkInIso: board.today.checkInAt,
          checkInTime: formatTimeFromIso(board.today.checkInAt, tz),
          checkOutIso: todayCheckOutIso,
          checkOutTime: formatTimeFromIso(todayCheckOutIso, tz),
          lateMinutes: board.today.lateMinutes,
        };
        continue;
      }
      if (!officeHoursStarted) {
        records[key] = {
          date: key,
          status: 'future',
          note: `Office hours start at ${workStartLabel}`,
        };
        continue;
      }
      records[key] = {
        date: key,
        status: 'pending',
        note: 'Waiting for daily check-in',
      };
      continue;
    }

    if (isOrgWeekendDateKey(key, shiftSettings)) {
      records[key] = {
        date: key,
        status: 'weekend',
        note: 'Weekly off day',
      };
      continue;
    }

    if (key > todayKey) {
      records[key] = {
        date: key,
        status: 'future',
        note: 'Upcoming working day',
      };
      continue;
    }

    // No attendance record returned for this date (e.g. before employee's joining date) -> leave empty
    records[key] = {
      date: key,
      status: 'empty',
      note: 'No attendance record',
    };
  }

  return records;
}

/** Ticks every second on its own, so the rest of the page does not re-render with it. */
function StopwatchDisplay({
  checkInIso,
  checkOutIso,
  workEnd,
}: {
  checkInIso: string | null | undefined;
  checkOutIso: string | null | undefined;
  workEnd: string;
}) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (checkOutIso) return;
    const timer = setInterval(() => setNow(new Date()), 1_000);
    return () => clearInterval(timer);
  }, [checkOutIso]);

  return computeStopwatchState(checkInIso, checkOutIso, workEnd, now).display;
}

export function AttendanceDashboard() {
  const { user, session, activeRole, isLoading: isAuthLoading } = useAuth();
  const hasEmployeeProfile = Boolean(session?.employeeId);
  const canManageShift =
    activeRole === 'super_admin' || can(user, 'org.settings.manage', 'org');

  const [now, setNow] = useState<Date | null>(null);
  const todayKey = useMemo(
    () => (now ? formatDateKey(now) : '2026-11-22'),
    [now],
  );

  const [viewYear, setViewYear] = useState<number>(2026);
  const [viewMonth, setViewMonth] = useState<number>(10);
  const [selectedDateKey, setSelectedDateKey] = useState<string>('2026-11-22');

  const [board, setBoard] = useState<AttendanceBoardData | null>(null);
  const [firstCheckInDate, setFirstCheckInDate] = useState<string | null>(null);
  const firstCheckInFetchedRef = useRef(false);
  const [localCheckIn, setLocalCheckIn] = useState<AttendanceDayRecord | null>(null);
  const [isLoadingBoard, setIsLoadingBoard] = useState<boolean>(true);

  // Dynamic Shift Settings (GET /organization/settings + PATCH /organization/settings)
  const [shiftSettings, setShiftSettings] = useState<OrganizationShiftSettings | null>(null);
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [draftWorkStart, setDraftWorkStart] = useState('');
  const [draftWorkEnd, setDraftWorkEnd] = useState('');
  const [draftGrace, setDraftGrace] = useState('15');
  const [isSavingShift, setIsSavingShift] = useState(false);
  const [shiftFeedback, setShiftFeedback] = useState<string | null>(null);

  // Checks every second but only updates when the minute changes, which is all this page displays.
  // The running stopwatch has its own one-second ticker.
  useEffect(() => {
    const initTimer = setTimeout(() => {
      const current = new Date();
      setNow(current);
      setViewYear(current.getFullYear());
      setViewMonth(current.getMonth());
      setSelectedDateKey(formatDateKey(current));
    }, 0);

    const timer = setInterval(() => {
      const current = new Date();
      setNow((prev) =>
        prev && Math.floor(prev.getTime() / 60_000) === Math.floor(current.getTime() / 60_000)
          ? prev
          : current,
      );
    }, 1_000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(timer);
    };
  }, []);

  // Load GET /organization/settings on mount
  useEffect(() => {
    let cancelled = false;
    fetchOrganizationSettings()
      .then((settings) => {
        if (!cancelled) {
          setShiftSettings(settings);
        }
      })
      .catch(() => {
        // Fallback to attendance board shift settings if /organization/settings is not available yet
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const loadBoard = useCallback(
    async (year: number, month: number) => {
      if (!hasEmployeeProfile) {
        setIsLoadingBoard(false);
        return;
      }
      try {
        const bounds = getMonthBounds(year, month);
        const data = await fetchMyAttendanceBoard(bounds);
        setBoard(data);
        setShiftSettings((prev) => ({
          timezone: data.timezone || prev?.timezone || 'Asia/Dhaka',
          workStart: data.workStart || prev?.workStart || '10:00',
          workEnd: data.workEnd || prev?.workEnd || '18:30',
          graceMinutes: data.graceMinutes ?? prev?.graceMinutes ?? 15,
        }));
      } catch {
        // Keep UI responsive if offline or user has no employee profile yet
      } finally {
        setIsLoadingBoard(false);
      }
    },
    [hasEmployeeProfile],
  );

  useEffect(() => {
    const handleAutoCheckIn = (e: Event) => {
      const detail = (
        e as CustomEvent<{
          mode?: 'check-in' | 'check-out';
          record?: AttendanceRecordDto;
        }>
      ).detail;

      if (detail?.record) {
        const rec = detail.record;
        const tz = shiftSettings?.timezone ?? board?.timezone ?? 'Asia/Dhaka';
        const checkInIso = rec.checkInAt ?? null;
        const checkOutIso = rec.checkOutAt ?? null;
        setLocalCheckIn({
          date: rec.workDate || todayKey,
          status: rec.status,
          checkInIso: checkInIso ?? undefined,
          checkInTime: formatTimeFromIso(checkInIso, tz),
          checkOutIso,
          checkOutTime: formatTimeFromIso(checkOutIso, tz),
          lateMinutes: rec.lateMinutes,
        });
        setSelectedDateKey(rec.workDate || todayKey);
      }

      void loadBoard(viewYear, viewMonth);
    };
    const handleShiftUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<OrganizationShiftSettings>;
      if (customEvent.detail) {
        setShiftSettings(customEvent.detail);
      }
    };
    window.addEventListener('ems:attendance-checked-in', handleAutoCheckIn);
    window.addEventListener('ems:attendance-updated', handleAutoCheckIn);
    window.addEventListener('ems:shift-updated', handleShiftUpdated);
    return () => {
      window.removeEventListener('ems:attendance-checked-in', handleAutoCheckIn);
      window.removeEventListener('ems:attendance-updated', handleAutoCheckIn);
      window.removeEventListener('ems:shift-updated', handleShiftUpdated);
    };
  }, [board?.timezone, loadBoard, shiftSettings?.timezone, todayKey, viewYear, viewMonth]);

  useEffect(() => {
    if (isAuthLoading) return;
    if (!hasEmployeeProfile) {
      const doneTimer = setTimeout(() => setIsLoadingBoard(false), 0);
      return () => clearTimeout(doneTimer);
    }

    let cancelled = false;
    const startTimer = setTimeout(() => {
      if (!cancelled) setIsLoadingBoard(true);
    }, 0);

    const bounds = getMonthBounds(viewYear, viewMonth);
    const shouldFetchFirstCheckIn = !firstCheckInFetchedRef.current;

    Promise.all([
      fetchMyAttendanceBoard(bounds).catch(() => null),
      shouldFetchFirstCheckIn
        ? fetchMyFirstCheckInDate().catch(() => null)
        : Promise.resolve(undefined),
    ])
      .then(([data, earliestDate]) => {
        if (cancelled) return;
        if (shouldFetchFirstCheckIn) {
          firstCheckInFetchedRef.current = true;
          if (earliestDate !== undefined) {
            setFirstCheckInDate(earliestDate);
          }
        }
        if (data) {
          setBoard(data);
          setShiftSettings((prev) => ({
            ...prev,
            timezone: data.timezone || prev?.timezone || 'Asia/Dhaka',
            workStart: data.workStart || prev?.workStart || '10:00',
            workEnd: data.workEnd || prev?.workEnd || '18:30',
            graceMinutes: data.graceMinutes ?? prev?.graceMinutes ?? 15,
          }));
        }
      })
      .finally(() => {
        clearTimeout(startTimer);
        if (!cancelled) {
          setIsLoadingBoard(false);
        }
      });

    return () => {
      clearTimeout(startTimer);
      cancelled = true;
    };
  }, [viewYear, viewMonth, isAuthLoading, hasEmployeeProfile]);

  const effectiveFirstCheckInDate = useMemo(() => {
    let earliest = firstCheckInDate;
    if (
      localCheckIn &&
      (localCheckIn.status === 'present' ||
        localCheckIn.status === 'late' ||
        localCheckIn.status === 'first_day')
    ) {
      if (!earliest || localCheckIn.date < earliest) {
        earliest = localCheckIn.date;
      }
    }
    if (
      board?.today &&
      (board.today.status === 'present' ||
        board.today.status === 'late' ||
        board.today.status === 'first_day' ||
        Boolean(board.today.checkInAt))
    ) {
      if (!earliest || board.today.workDate < earliest) {
        earliest = board.today.workDate;
      }
    }
    if (board?.records) {
      for (const rec of board.records) {
        if (
          !rec.isDerived &&
          (rec.status === 'present' ||
            rec.status === 'late' ||
            rec.status === 'first_day' ||
            Boolean(rec.checkInAt))
        ) {
          if (!earliest || rec.workDate < earliest) {
            earliest = rec.workDate;
          }
        }
      }
    }
    return earliest;
  }, [firstCheckInDate, localCheckIn, board]);

  const effectiveTimezone = shiftSettings?.timezone ?? board?.timezone ?? 'Asia/Dhaka';
  const effectiveWorkStart = shiftSettings?.workStart ?? board?.workStart ?? '10:00';
  const formattedWorkStart = format24hTo12h(effectiveWorkStart);
  const officeHoursStarted = useMemo(
    () => (now ? hasOfficeHoursStarted(now, effectiveTimezone, effectiveWorkStart) : false),
    [now, effectiveTimezone, effectiveWorkStart],
  );

  const recordsByDate = useMemo(
    () =>
      buildCalendarRecordsMap(
        viewYear,
        viewMonth,
        todayKey,
        board,
        localCheckIn,
        effectiveFirstCheckInDate,
        officeHoursStarted,
        formattedWorkStart,
        shiftSettings,
      ),
    [
      viewYear,
      viewMonth,
      todayKey,
      board,
      localCheckIn,
      effectiveFirstCheckInDate,
      officeHoursStarted,
      formattedWorkStart,
      shiftSettings,
    ],
  );

  const todayRecord = recordsByDate[todayKey];
  const isCheckedInToday =
    todayRecord?.status === 'present' ||
    todayRecord?.status === 'late' ||
    todayRecord?.status === 'first_day';
  const isCheckedOutToday = Boolean(todayRecord?.checkOutIso);

  const selectedRecord = recordsByDate[selectedDateKey];
  const isViewingToday = selectedDateKey === todayKey;

  const stopwatchRecord = isViewingToday ? todayRecord : selectedRecord;
  const stopwatchWorkEnd = shiftSettings?.workEnd ?? '18:30';
  const stopwatch = useMemo(
    () =>
      computeStopwatchState(
        stopwatchRecord?.checkInIso,
        stopwatchRecord?.checkOutIso,
        stopwatchWorkEnd,
        now,
      ),
    [stopwatchRecord, stopwatchWorkEnd, now],
  );

  const summary = useMemo(() => {
    const values = Object.values(recordsByDate);
    const present = values.filter(
      (r) => r.status === 'present' || r.status === 'first_day',
    ).length;
    const late = values.filter((r) => r.status === 'late').length;
    const absent = values.filter((r) => r.status === 'absent').length;
    const total = present + late + absent;
    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : 100;
    return { present, late, absent, rate };
  }, [recordsByDate]);

  // Recent 5 days (per requirement: 5 days, not 6)
  const recentLogs = useMemo(() => {
    return Object.values(recordsByDate)
      .filter(
        (r) =>
          r.status === 'present' ||
          r.status === 'late' ||
          r.status === 'first_day' ||
          r.status === 'absent',
      )
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 5);
  }, [recordsByDate]);

  const isWaitingForData = isAuthLoading || isLoadingBoard || !now;
  const networkStatus = board?.networkStatus;
  const isOutsideOfficeNetwork = Boolean(
    networkStatus?.isRestricted && !networkStatus.isAllowed,
  );
  const isOfficeNetworkVerified = Boolean(
    networkStatus?.isRestricted && networkStatus.isAllowed,
  );

  const formattedDate = useMemo(() => {
    if (!now) return '';
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }).format(now);
  }, [now]);

  const formattedTime = useMemo(() => {
    if (!now) return '';
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(now);
  }, [now]);

  const isTodayWeekend = Boolean(todayKey && isOrgWeekendDateKey(todayKey, shiftSettings));

  function handleOpenAttendancePopup() {
    if (isLoadingBoard || isOutsideOfficeNetwork || isCheckedOutToday || isTodayWeekend) return;
    window.dispatchEvent(
      new CustomEvent('ems:open-attendance-popup', {
        detail: { mode: isCheckedInToday ? 'check-out' : 'check-in' },
      }),
    );
  }

  function openShiftModal() {
    if (!shiftSettings) return;
    setDraftWorkStart(shiftSettings.workStart);
    setDraftWorkEnd(shiftSettings.workEnd);
    setDraftGrace(String(shiftSettings.graceMinutes));
    setShiftFeedback(null);
    setShiftModalOpen(true);
  }

  async function handleSaveShiftSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!shiftSettings) return;
    setIsSavingShift(true);
    setShiftFeedback(null);

    const nextSettings: OrganizationShiftSettings = {
      ...shiftSettings,
      workStart: draftWorkStart,
      workEnd: draftWorkEnd,
      graceMinutes: Math.max(0, Number(draftGrace) || 0),
    };

    try {
      const updated = await patchOrganizationSettings(nextSettings);
      setShiftSettings(updated);
      setShiftModalOpen(false);
    } catch {
      // Apply locally if PATCH /organization/settings is not deployed yet on backend
      setShiftSettings(nextSettings);
      setShiftModalOpen(false);
    } finally {
      setIsSavingShift(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: EASE }}
      className="space-y-6"
    >
      {/* Page Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#23302B] pb-5">
        <div>
          <p className="text-xs font-semibold tracking-[0.08em] text-[#4CAF7D] uppercase">
            Daily Attendance
          </p>
          <h1 className="mt-1 font-heading text-2xl font-bold tracking-[-0.02em] text-[#F0F5F2] md:text-3xl">
            Attendance Dashboard
          </h1>
          <p className="mt-1 min-h-[20px] text-sm text-[#A3B3AC]">
            {formattedDate || <span className="inline-block h-4 w-44 animate-pulse rounded bg-[#1A2420]" />}
          </p>
        </div>

        {/* Dynamic Shift Pill */}
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#23302B] bg-[#131A17] px-4 py-2.5">
          <Clock className="h-4 w-4 text-[#4CAF7D]" />
          <span className="text-xs text-[#A3B3AC]">Shift:</span>
          <span className="min-w-[140px] text-xs font-semibold text-[#F0F5F2]">
            {shiftSettings ? (
              `${format24hTo12h(shiftSettings.workStart)} – ${format24hTo12h(shiftSettings.workEnd)}`
            ) : (
              <span className="inline-block h-3.5 w-36 animate-pulse rounded bg-[#1A2420] align-middle" />
            )}
          </span>
          {canManageShift && (
            <button
              type="button"
              onClick={openShiftModal}
              title="Edit organization shift settings"
              aria-label="Edit organization shift settings"
              className="ml-1 flex h-6 w-6 items-center justify-center rounded-lg border border-[#23302B] bg-[#0B0F0E] text-[#A3B3AC] transition-colors hover:border-[#2E8B57] hover:text-[#4CAF7D]"
            >
              <Settings2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </header>

      {/* Main Split: Left Check-in + Metrics + 5-Day Log | Right Calendar + Status & Stopwatch Card */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column */}
        <div className="space-y-6 lg:col-span-7">
          {/* Check-In Action Card */}
          <section className="@container rounded-3xl border border-[#23302B] bg-[#131A17] p-5 sm:p-6">
            <div className="flex flex-col gap-4 @[540px]:flex-row @[540px]:items-center @[540px]:justify-between @[540px]:gap-5">
              <div className="min-w-0 flex-1">
                <span className="text-xs font-medium text-[#A3B3AC]">Today&apos;s Status</span>
                <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                  <span className="min-h-[36px] shrink-0 whitespace-nowrap font-heading text-2xl font-bold tracking-[-0.02em] text-[#F0F5F2] sm:text-3xl">
                    {formattedTime || (
                      <span className="inline-block h-8 w-28 animate-pulse rounded-lg bg-[#1A2420] align-middle" />
                    )}
                  </span>
                  {isWaitingForData ? (
                    <span className="inline-block h-6 w-28 animate-pulse rounded-full bg-[#1A2420]" />
                  ) : isCheckedOutToday && todayRecord ? (
                    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/15 px-2.5 py-0.5 text-xs font-medium text-[#38BDF8]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Checked Out
                    </span>
                  ) : isCheckedInToday && todayRecord ? (
                    <span
                      className={cn(
                        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium',
                        todayRecord.status === 'late'
                          ? 'border-[var(--attendance-late)]/35 bg-[var(--attendance-late-bg)] text-[var(--attendance-late)]'
                          : todayRecord.status === 'first_day'
                            ? 'border-[var(--attendance-first-day)]/35 bg-[var(--attendance-first-day-bg)] text-[var(--attendance-first-day)]'
                            : 'border-[var(--attendance-present)]/35 bg-[var(--attendance-present-bg)] text-[var(--attendance-present)]',
                      )}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      {todayRecord.status === 'late'
                        ? 'Checked In (Late)'
                        : todayRecord.status === 'first_day'
                          ? 'Checked In (First Day)'
                          : 'Checked In'}
                    </span>
                  ) : isTodayWeekend ? (
                    <span
                      className={cn(
                        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium',
                        ATTENDANCE_STATUS_STYLE.weekend.badge,
                      )}
                    >
                      Weekend
                    </span>
                  ) : officeHoursStarted ? (
                    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#23302B] bg-[#1A2420] px-2.5 py-0.5 text-xs font-medium text-[#A3B3AC]">
                      Not Checked In Yet
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#2E8B57]/30 bg-[#1F5C3A]/20 px-2.5 py-0.5 text-xs font-medium text-[#A3B3AC]">
                      <Clock className="h-3.5 w-3.5 text-[#4CAF7D]" />
                      Starts at {formattedWorkStart}
                    </span>
                  )}
                </div>
                <p className="mt-2 min-h-[16px] text-xs leading-relaxed text-[#6E8078]">
                  {isWaitingForData ? (
                    <span className="inline-block h-3.5 w-60 animate-pulse rounded bg-[#1A2420]" />
                  ) : isCheckedOutToday && todayRecord ? (
                    `Checked in at ${todayRecord.checkInTime ?? '—'} · Checked out at ${todayRecord.checkOutTime ?? '—'}.`
                  ) : isCheckedInToday && todayRecord ? (
                    isOutsideOfficeNetwork ? (
                      `Checked in at ${todayRecord.checkInTime ?? 'today'}. Connect to the office network to check out.`
                    ) : (
                      `Checked in at ${todayRecord.checkInTime ?? 'today'}. Open the attendance scanner when ready to check out.`
                    )
                  ) : isTodayWeekend ? (
                    'Today is a weekend. Check-in and check-out are disabled.'
                  ) : isOutsideOfficeNetwork ? (
                    'Connect to the office Wi-Fi or LAN to enable daily check-in.'
                  ) : isTodayWeekend ? (
                    <span
                      className={cn(
                        'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium',
                        ATTENDANCE_STATUS_STYLE.weekend.badge,
                      )}
                    >
                      Weekend
                    </span>
                  ) : officeHoursStarted ? (
                    'Open the attendance scanner to record your daily check-in.'
                  ) : (
                    `Office hours begin at ${formattedWorkStart}. You can check in early using the scanner.`
                  )}
                </p>
                {!isWaitingForData && isOfficeNetworkVerified && (
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-[#2E8B57]/35 bg-[#1F5C3A]/25 px-2.5 py-0.5 text-[12.5px] font-medium text-[#4CAF7D]">
                    <Wifi className="h-3 w-3" />
                    <span>Office Network Verified</span>
                  </div>
                )}
              </div>

              {isWaitingForData ? (
                <div className="h-[58px] w-full animate-pulse rounded-2xl border border-[#23302B] bg-[#1A2420]/70 @[540px]:w-[228px] @[540px]:shrink-0" />
              ) : isCheckedOutToday ? (
                <div className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 px-5 text-sm font-semibold text-[#4CAF7D] @[540px]:w-auto @[540px]:min-w-[200px] @[540px]:shrink-0">
                  <CheckCircle2 className="h-4.5 w-4.5" />
                  <span>Checked Out</span>
                </div>
              ) : (
                <motion.button
                  type="button"
                  whileHover={
                    !(isLoadingBoard || isOutsideOfficeNetwork || isTodayWeekend)
                      ? { y: -1.5, scale: 1.01 }
                      : undefined
                  }
                  whileTap={
                    !(isLoadingBoard || isOutsideOfficeNetwork || isTodayWeekend)
                      ? { scale: 0.98 }
                      : undefined
                  }
                  disabled={isLoadingBoard || isOutsideOfficeNetwork || isTodayWeekend}
                  onClick={handleOpenAttendancePopup}
                  aria-label={
                    isCheckedInToday
                      ? 'Open Check Out attendance scanner'
                      : 'Open Check In attendance scanner'
                  }
                  className={cn(
                    'attendance-trigger-btn group flex min-h-[58px] w-full items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-45 disabled:grayscale @[540px]:w-auto @[540px]:min-w-[228px] @[540px]:shrink-0',
                    isCheckedInToday
                      ? 'attendance-trigger-btn-checkout focus-visible:ring-[#F59E0B]/50'
                      : 'attendance-trigger-btn-checkin focus-visible:ring-[#4CAF7D]/60',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105',
                        isCheckedInToday
                          ? 'bg-[#F59E0B]/20 ring-1 ring-[#F59E0B]/35'
                          : 'bg-[#0B0F0E]/20 ring-1 ring-white/25',
                      )}
                    >
                      <Fingerprint className="h-5 w-5" strokeWidth={2} />
                    </span>

                    <span className="flex min-w-0 flex-col leading-tight">
                      <span className="whitespace-nowrap font-heading text-[15px] font-bold tracking-[-0.01em]">
                        {isCheckedInToday ? 'Check Out' : 'Check In'}
                      </span>
                      <span className="mt-0.5 whitespace-nowrap text-[12px] opacity-85">
                        {isTodayWeekend ? 'Disabled on weekend' : 'Open scanner'}
                      </span>
                    </span>
                  </span>

                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5',
                      isCheckedInToday ? 'bg-[#F59E0B]/15' : 'bg-[#0B0F0E]/18',
                    )}
                  >
                    <ArrowUpRight className="h-4 w-4" strokeWidth={2.2} />
                  </span>
                </motion.button>
              )}
            </div>

            {!isWaitingForData && isOutsideOfficeNetwork && !isCheckedOutToday && (
              <div
                role="alert"
                className="mt-4 flex items-center gap-2.5 rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3.5 py-2.5 text-xs text-[#FCD34D]"
              >
                <ShieldAlert className="h-4 w-4 shrink-0 text-[#F59E0B]" />
                <span>
                  <strong className="font-semibold">Outside Office Network:</strong> Check-in and check-out are locked outside approved office IPs. Connect to the office Wi-Fi or LAN and refresh.
                </span>
              </div>
            )}
          </section>

          {/* Monthly KPI Cards */}
          <section className="grid gap-4 sm:grid-cols-4">
            <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#A3B3AC]">Present</span>
                <CalendarCheck className="h-4 w-4 text-[var(--attendance-present)]" />
              </div>
              <p className="mt-2 min-h-[32px] font-heading text-2xl font-bold text-[#F0F5F2]">
                {isWaitingForData ? (
                  <span className="inline-block h-7 w-10 animate-pulse rounded bg-[#1A2420]" />
                ) : (
                  summary.present
                )}
              </p>
            </div>

            <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#A3B3AC]">Late</span>
                <Clock className="h-4 w-4 text-[var(--attendance-late)]" />
              </div>
              <p className="mt-2 min-h-[32px] font-heading text-2xl font-bold text-[#F0F5F2]">
                {isWaitingForData ? (
                  <span className="inline-block h-7 w-10 animate-pulse rounded bg-[#1A2420]" />
                ) : (
                  summary.late
                )}
              </p>
            </div>

            <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#A3B3AC]">Absent</span>
                <AlertCircle className="h-4 w-4 text-[var(--attendance-absent)]" />
              </div>
              <p className="mt-2 min-h-[32px] font-heading text-2xl font-bold text-[#F0F5F2]">
                {isWaitingForData ? (
                  <span className="inline-block h-7 w-10 animate-pulse rounded bg-[#1A2420]" />
                ) : (
                  summary.absent
                )}
              </p>
            </div>

            <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[#A3B3AC]">Rate</span>
                <TrendingUp className="h-4 w-4 text-[#4CAF7D]" />
              </div>
              <p className="mt-2 min-h-[32px] font-heading text-2xl font-bold text-[#F0F5F2]">
                {isWaitingForData ? (
                  <span className="inline-block h-7 w-14 animate-pulse rounded bg-[#1A2420]" />
                ) : (
                  `${summary.rate}%`
                )}
              </p>
            </div>
          </section>

          {/* Recent 5-Day Check-In History */}
          <section className="rounded-3xl border border-[#23302B] bg-[#131A17] p-5">
            <h2 className="font-heading text-base font-semibold text-[#F0F5F2]">
              Recent Attendance Log
            </h2>
            <p className="mt-0.5 text-xs text-[#6E8078]">
              Latest 5 recorded working days for the selected month
            </p>

            <div className="mt-4 divide-y divide-[#23302B]/70">
              {isWaitingForData ? (
                <div className="space-y-3 py-2">
                  {[1, 2, 3].map((row) => (
                    <div
                      key={row}
                      className="flex items-center justify-between py-2"
                    >
                      <div className="space-y-1.5">
                        <div className="h-4 w-24 animate-pulse rounded bg-[#1A2420]" />
                        <div className="h-3 w-36 animate-pulse rounded bg-[#1A2420]/70" />
                      </div>
                      <div className="h-5 w-16 animate-pulse rounded-full bg-[#1A2420]" />
                    </div>
                  ))}
                </div>
              ) : recentLogs.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#6E8078]">
                  No attendance records for this month yet.
                </p>
              ) : (
                recentLogs.map((log) => (
                  <div
                    key={log.date}
                    className="flex items-center justify-between py-3 text-sm"
                  >
                    <div>
                      <p className="font-medium text-[#F0F5F2]">{log.date}</p>
                      <p className="text-xs text-[#6E8078]">
                        {log.checkInTime
                          ? log.checkOutTime
                            ? `In ${log.checkInTime} · Out ${log.checkOutTime}`
                            : `Check-in at ${log.checkInTime}`
                          : log.note ?? 'No check-in'}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[12.5px] font-medium capitalize',
                        log.status === 'present' &&
                          'border-[var(--attendance-present)]/35 bg-[var(--attendance-present-bg)] text-[var(--attendance-present)]',
                        log.status === 'late' &&
                          'border-[var(--attendance-late)]/35 bg-[var(--attendance-late-bg)] text-[var(--attendance-late)]',
                        log.status === 'first_day' &&
                          'border-[var(--attendance-first-day)]/35 bg-[var(--attendance-first-day-bg)] text-[var(--attendance-first-day)]',
                        log.status === 'absent' &&
                          'border-[var(--attendance-absent)]/35 bg-[var(--attendance-absent-bg)] text-[var(--attendance-absent)]',
                      )}
                    >
                      {log.status === 'first_day' ? 'First Day' : log.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Right Column: Calendar + Separate Check-In Status & Stopwatch Card */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          {isWaitingForData ? (
            <div className="h-[340px] animate-pulse rounded-3xl border border-[#23302B] bg-[#131A17] p-5" />
          ) : (
            <AttendanceCalendar
              year={viewYear}
              month={viewMonth}
              todayKey={todayKey}
              selectedDateKey={selectedDateKey}
              recordsByDate={recordsByDate}
              onSelectDate={setSelectedDateKey}
              onMonthChange={(y, m) => {
                setViewYear(y);
                setViewMonth(m);
              }}
            />
          )}

          {/* Separate Day / Today's Check-In Status Card with Stopwatch */}
          <section className="flex flex-1 flex-col justify-between rounded-3xl border border-[#23302B] bg-[#131A17] p-5 md:p-6">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold tracking-[0.06em] text-[#4CAF7D] uppercase">
                    {isViewingToday ? "Today's Check-In Status" : 'Selected Day Status'}
                  </p>
                  <h3 className="mt-0.5 min-h-[28px] font-heading text-lg font-semibold text-[#F0F5F2]">
                    {isWaitingForData ? (
                      <span className="inline-block h-5 w-28 animate-pulse rounded bg-[#1A2420]" />
                    ) : (
                      selectedDateKey
                    )}
                  </h3>
                </div>

                {isWaitingForData ? (
                  <span className="h-6 w-20 shrink-0 animate-pulse rounded-full bg-[#1A2420]" />
                ) : selectedRecord ? (
                  <span
                    className={cn(
                      'inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium',
                      ATTENDANCE_STATUS_STYLE[selectedRecord.status].badge,
                    )}
                  >
                    {ATTENDANCE_STATUS_STYLE[selectedRecord.status].label}
                  </span>
                ) : (
                  <span className="shrink-0 whitespace-nowrap rounded-full border border-[#23302B] bg-[#1A2420] px-3 py-1 text-xs text-[#6E8078]">
                    No Record
                  </span>
                )}
              </div>

              {/* 4-Tile Metrics: Check-In | Check-Out | Punctuality | Worked Stopwatch */}
              <div className="mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-2xl border border-[#23302B]/80 bg-[#0B0F0E]/75 p-3.5">
                  <span className="text-[12.5px] text-[#6E8078]">Check-In Time</span>
                  <p className="mt-1 min-h-[24px] font-heading text-base font-semibold text-[#F0F5F2]">
                    {isWaitingForData ? (
                      <span className="inline-block h-5 w-16 animate-pulse rounded bg-[#1A2420]" />
                    ) : (
                      selectedRecord?.checkInTime ?? '—'
                    )}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#23302B]/80 bg-[#0B0F0E]/75 p-3.5">
                  <span className="text-[12.5px] text-[#6E8078]">Check-Out Time</span>
                  <p className="mt-1 min-h-[24px] font-heading text-base font-semibold text-[#F0F5F2]">
                    {isWaitingForData ? (
                      <span className="inline-block h-5 w-16 animate-pulse rounded bg-[#1A2420]" />
                    ) : (
                      selectedRecord?.checkOutTime ?? '—'
                    )}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#23302B]/80 bg-[#0B0F0E]/75 p-3.5">
                  <span className="text-[12.5px] text-[#6E8078]">Punctuality</span>
                  <p className="mt-1 min-h-[24px] font-heading text-base font-semibold text-[#F0F5F2]">
                    {isWaitingForData ? (
                      <span className="inline-block h-5 w-16 animate-pulse rounded bg-[#1A2420]" />
                    ) : selectedRecord?.checkInTime ? (
                      selectedRecord.lateMinutes && selectedRecord.lateMinutes > 0
                        ? formatLateDuration(selectedRecord.lateMinutes)
                        : 'On Time'
                    ) : (
                      '—'
                    )}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#23302B]/80 bg-[#0B0F0E]/75 p-3.5">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[12.5px] text-[#6E8078]">Worked Today</span>
                    <Timer
                      className={cn(
                        'h-3.5 w-3.5',
                        !isWaitingForData && stopwatch.isActive ? 'text-[#4CAF7D]' : 'text-[#6E8078]',
                      )}
                    />
                  </div>
                  <p className="mt-1 min-h-[24px] font-heading text-base font-semibold tabular-nums text-[#F0F5F2]">
                    {isWaitingForData ? (
                      <span className="inline-block h-5 w-20 animate-pulse rounded bg-[#1A2420]" />
                    ) : selectedRecord?.checkInIso ? (
                      <StopwatchDisplay
                        checkInIso={stopwatchRecord?.checkInIso}
                        checkOutIso={stopwatchRecord?.checkOutIso}
                        workEnd={stopwatchWorkEnd}
                      />
                    ) : (
                      '00:00:00'
                    )}
                  </p>
                  {!isWaitingForData && selectedRecord?.checkInIso && stopwatch.isCheckedOut && (
                    <span className="mt-0.5 block text-[11.5px] font-medium text-[#4CAF7D]">
                      Checked out ({selectedRecord.checkOutTime})
                    </span>
                  )}
                  {!isWaitingForData && selectedRecord?.checkInIso && !stopwatch.isCheckedOut && stopwatch.isShiftEnded && (
                    <span className="mt-0.5 block text-[11.5px] font-medium text-[#F59E0B]">
                      Shift ended ({format24hTo12h(shiftSettings?.workEnd ?? '18:30')})
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#23302B]/80 pt-3.5 text-xs text-[#A3B3AC]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-[#4CAF7D]" />
                <span>
                  {selectedRecord?.checkInTime
                    ? stopwatch.isShiftEnded
                      ? `Stopwatch stopped at shift end (${format24hTo12h(shiftSettings?.workEnd ?? '18:30')})`
                      : 'Verified web check-in · Stopwatch active'
                    : selectedRecord?.note ?? 'Select any date on the calendar'}
                </span>
              </span>
              {!isViewingToday && (
                <button
                  type="button"
                  onClick={() => {
                    const current = now ?? new Date();
                    setViewYear(current.getFullYear());
                    setViewMonth(current.getMonth());
                    setSelectedDateKey(todayKey);
                  }}
                  className="font-medium text-[#4CAF7D] transition-colors hover:underline"
                >
                  Jump to today
                </button>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Organization Shift Settings Modal (PATCH /organization/settings) */}
      <AnimatePresence>
        {shiftModalOpen && (
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Organization Shift Settings"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={BACKDROP_TRANSITION}
            className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-black/65 p-4 backdrop-blur-xs"
          >
            <motion.form
              onSubmit={handleSaveShiftSettings}
              initial={MODAL_INITIAL}
              animate={MODAL_ANIMATE}
              exit={MODAL_EXIT}
              transition={MODAL_TRANSITION}
              className="w-full max-w-md rounded-3xl border border-[#23302B] bg-[#131A17] p-6 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-lg font-bold text-[#F0F5F2]">
                  Organization Shift Settings
                </h2>
                <button
                  type="button"
                  onClick={() => setShiftModalOpen(false)}
                  aria-label="Close modal"
                  className="rounded-xl p-1.5 text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-1 text-xs text-[#A3B3AC]">
                Updates work start, shift end cutoff (stopwatch stop time), and grace period via{' '}
                <code className="text-[#4CAF7D]">PATCH /organization/settings</code>.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="shift-work-start"
                    className="mb-1 block text-xs font-medium text-[#A3B3AC]"
                  >
                    Work Start
                  </label>
                  <input
                    id="shift-work-start"
                    type="time"
                    value={draftWorkStart}
                    onChange={(e) => setDraftWorkStart(e.target.value)}
                    required
                    className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] outline-none focus:border-[#4CAF7D]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="shift-work-end"
                    className="mb-1 block text-xs font-medium text-[#A3B3AC]"
                  >
                    Work End
                  </label>
                  <input
                    id="shift-work-end"
                    type="time"
                    value={draftWorkEnd}
                    onChange={(e) => setDraftWorkEnd(e.target.value)}
                    required
                    className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] outline-none focus:border-[#4CAF7D]"
                  />
                </div>
              </div>

              <div className="mt-3">
                <label
                  htmlFor="shift-grace-minutes"
                  className="mb-1 block text-xs font-medium text-[#A3B3AC]"
                >
                  Grace Period (minutes)
                </label>
                <input
                  id="shift-grace-minutes"
                  type="number"
                  min={0}
                  max={120}
                  value={draftGrace}
                  onChange={(e) => setDraftGrace(e.target.value)}
                  required
                  className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] outline-none focus:border-[#4CAF7D]"
                />
              </div>

              {shiftFeedback && (
                <p className="mt-3 text-xs text-[#EF4444]">{shiftFeedback}</p>
              )}

              <div className="mt-6 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setShiftModalOpen(false)}
                  className="rounded-xl border border-[#23302B] px-4 py-2 text-xs font-medium text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingShift}
                  className="rounded-xl bg-[#2E8B57] px-4 py-2 text-xs font-semibold text-[#F0F5F2] transition-colors hover:bg-[#4CAF7D] hover:text-[#0B0F0E] disabled:opacity-50"
                >
                  {isSavingShift ? 'Saving...' : 'Save Shift'}
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
