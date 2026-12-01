'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Fingerprint,
  Loader2,
  LogOut,
  ShieldAlert,
  Sparkles,
  Sunrise,
  Sunset,
  X,
} from 'lucide-react';
import { ApiError, getErrorMessageForCode } from '@/lib/api/errors';
import { can } from '@/lib/auth/permissions';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import {
  fetchMyAttendanceBoard,
  postCheckIn,
  postCheckOut,
  type AttendanceBoardData,
} from '../api';
import {
  evaluateAttendancePopupMode,
  format24hTo12h,
  getZonedClockParts,
  type AttendancePopupMode,
} from '../lib/attendance-popup-window';

const EMPTY_SUBSCRIBE = () => () => {};
const MODAL_EASE = [0.22, 1, 0.36, 1] as const;

function getDismissKey(userId: string, workDate: string, mode: AttendancePopupMode): string {
  return `bistech_att_popup_dismissed:${userId}:${workDate}:${mode}`;
}

function readDismissed(userId: string, workDate: string, mode: AttendancePopupMode): boolean {
  try {
    return window.sessionStorage?.getItem(getDismissKey(userId, workDate, mode)) === '1';
  } catch {
    return false;
  }
}

function writeDismissed(userId: string, workDate: string, mode: AttendancePopupMode): void {
  try {
    window.sessionStorage?.setItem(getDismissKey(userId, workDate, mode), '1');
  } catch {
    // Ignore storage errors
  }
}

function formatTimeShort(iso: string | null | undefined, timezone: string): string | null {
  if (!iso) return null;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return null;
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
      timeZone: timezone,
    }).format(parsed);
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(parsed);
  }
}

export function AttendanceQuickPopup() {
  const { user, session, activeRole, isLoading: isAuthLoading } = useAuth();
  const isClient = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => true,
    () => false,
  );

  const userId = session?.user.id ?? user?.userId ?? '';
  const hasEmployeeProfile = Boolean(session?.employeeId);
  const canSelfAttend =
    hasEmployeeProfile &&
    activeRole !== 'super_admin' &&
    can(user, 'attendance.self', 'own');

  const [board, setBoard] = useState<AttendanceBoardData | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());
  const [dismissedKey, setDismissedKey] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successInfo, setSuccessInfo] = useState<{
    mode: AttendancePopupMode;
    timeLabel: string;
  } | null>(null);

  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Initial load + listen for attendance/shift updates elsewhere in the app
  useEffect(() => {
    if (isAuthLoading || !canSelfAttend) return;

    let cancelled = false;
    const loadLatest = () => {
      fetchMyAttendanceBoard()
        .then((data) => {
          if (!cancelled) setBoard(data);
        })
        .catch(() => {
          // Fail silently — popup should never interrupt if API is unavailable
        });
    };

    loadLatest();

    window.addEventListener('ems:attendance-updated', loadLatest);
    window.addEventListener('ems:shift-updated', loadLatest);

    // Tick every 30s so the popup opens right when check-in/check-out windows begin
    const clockInterval = setInterval(() => {
      setNow(new Date());
    }, 30_000);

    return () => {
      cancelled = true;
      window.removeEventListener('ems:attendance-updated', loadLatest);
      window.removeEventListener('ems:shift-updated', loadLatest);
      clearInterval(clockInterval);
    };
  }, [canSelfAttend, isAuthLoading]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const hasCheckedIn = Boolean(
    board?.today &&
      (board.today.checkInAt ||
        board.today.status === 'present' ||
        board.today.status === 'late'),
  );
  const hasCheckedOut = Boolean(board?.today?.checkOutAt);

  const activeMode: AttendancePopupMode | null = useMemo(() => {
    if (!canSelfAttend || !board) return null;
    return evaluateAttendancePopupMode({
      now,
      timezone: board.timezone || 'Asia/Dhaka',
      workStart: board.workStart || '10:00',
      workEnd: board.workEnd || '18:30',
      hasCheckedIn,
      hasCheckedOut,
    });
  }, [board, canSelfAttend, hasCheckedIn, hasCheckedOut, now]);

  const workDate = board?.today.workDate ?? '';
  const currentWindowKey =
    activeMode && userId && workDate ? getDismissKey(userId, workDate, activeMode) : null;

  const isDismissed = Boolean(
    activeMode &&
      userId &&
      workDate &&
      (dismissedKey === currentWindowKey || readDismissed(userId, workDate, activeMode)),
  );

  // Show popup if inside an eligible window (and not dismissed), OR briefly while playing success celebration
  const isOpen = Boolean(successInfo || (activeMode && !isDismissed));
  const displayMode: AttendancePopupMode = successInfo?.mode ?? activeMode ?? 'check-in';
  const isCheckOut = displayMode === 'check-out';

  const timezone = board?.timezone || 'Asia/Dhaka';
  const clockParts = useMemo(() => getZonedClockParts(now, timezone), [now, timezone]);
  const checkedInLabel = useMemo(
    () => formatTimeShort(board?.today.checkInAt, timezone),
    [board?.today.checkInAt, timezone],
  );

  const isIpBlocked = Boolean(
    board?.networkStatus?.isRestricted && !board?.networkStatus?.isAllowed,
  );

  const handleDismiss = useCallback(() => {
    if (isSubmitting) return;
    setSuccessInfo(null);
    setErrorMessage(null);
    if (activeMode && userId && workDate) {
      writeDismissed(userId, workDate, activeMode);
      setDismissedKey(getDismissKey(userId, workDate, activeMode));
    }
  }, [activeMode, isSubmitting, userId, workDate]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) {
        handleDismiss();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDismiss, isOpen, isSubmitting]);

  async function handleAction() {
    if (isSubmitting || isIpBlocked || successInfo || !activeMode) return;
    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      if (activeMode === 'check-in') {
        const record = await postCheckIn();
        const timeLabel = formatTimeShort(record.checkInAt, timezone) ?? clockParts.formattedTime;
        setBoard((prev) =>
          prev
            ? {
                ...prev,
                today: {
                  ...prev.today,
                  status: record.status,
                  checkInAt: record.checkInAt,
                  lateMinutes: record.lateMinutes,
                  source: record.source,
                },
              }
            : prev,
        );
        setSuccessInfo({ mode: 'check-in', timeLabel });
      } else {
        const record = await postCheckOut();
        const timeLabel =
          formatTimeShort(record.checkOutAt ?? new Date().toISOString(), timezone) ??
          clockParts.formattedTime;
        setBoard((prev) =>
          prev
            ? {
                ...prev,
                today: {
                  ...prev.today,
                  checkOutAt: record.checkOutAt ?? new Date().toISOString(),
                },
              }
            : prev,
        );
        setSuccessInfo({ mode: 'check-out', timeLabel });
      }

      window.dispatchEvent(new CustomEvent('ems:attendance-checked-in'));

      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      closeTimerRef.current = setTimeout(() => {
        setSuccessInfo(null);
      }, 1350);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message || getErrorMessageForCode(err.code));
      } else {
        setErrorMessage('Could not record attendance right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!isClient) {
    return null;
  }

  const firstName = (session?.user.name ?? user?.name ?? '').trim().split(/\s+/)[0] || 'there';

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="attendance-popup-title"
          aria-describedby="attendance-popup-subtitle"
        >
          {/* Soft dimmed frosted backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={handleDismiss}
            className="fixed inset-0 bg-black/55 backdrop-blur-sm"
          />

          {/* Cute Squircle Popup Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 14 }}
            transition={{ type: 'spring', stiffness: 360, damping: 28, mass: 0.8 }}
            className={cn(
              'attendance-popup-card relative z-10 w-full max-w-[360px] overflow-hidden rounded-[34px] p-6 text-center sm:max-w-[392px] sm:p-7',
              isCheckOut ? 'attendance-popup-checkout' : 'attendance-popup-checkin',
            )}
          >
            {/* Soft ambient radial aura behind center button */}
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute -top-12 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full blur-3xl',
                isCheckOut ? 'bg-[#F59E0B]/18' : 'bg-[#4CAF7D]/18',
              )}
            />

            {/* Close button */}
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleDismiss}
              aria-label="Dismiss attendance popup"
              className="attendance-popup-close absolute top-4 right-4 z-10 flex h-8 w-8 items-center justify-center rounded-2xl transition-colors disabled:opacity-40"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="relative z-10 flex flex-col items-center">
              {/* Cute Top Pill */}
              <div
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold',
                  isCheckOut
                    ? 'border-[#F59E0B]/35 bg-[#F59E0B]/12 text-[#F59E0B]'
                    : 'border-[#4CAF7D]/35 bg-[#1F5C3A]/35 text-[#4CAF7D]',
                )}
              >
                {isCheckOut ? (
                  <Sunset className="h-3.5 w-3.5" />
                ) : (
                  <Sunrise className="h-3.5 w-3.5" />
                )}
                <span>
                  {isCheckOut
                    ? `Shift ended · ${format24hTo12h(board?.workEnd ?? '18:30')}`
                    : `Shift starts · ${format24hTo12h(board?.workStart ?? '10:00')}`}
                </span>
              </div>

              {/* Greeting Title */}
              <h2
                id="attendance-popup-title"
                className="mt-3.5 font-heading text-xl font-bold tracking-[-0.02em] text-[#F0F5F2] sm:text-[22px]"
              >
                {successInfo
                  ? successInfo.mode === 'check-in'
                    ? 'You’re Checked In!'
                    : 'Checked Out Safely!'
                  : isCheckOut
                    ? `Wrap up your day, ${firstName}?`
                    : `Good to see you, ${firstName}!`}
              </h2>

              <p
                id="attendance-popup-subtitle"
                className="mt-1 text-xs text-[#A3B3AC] sm:text-[13px]"
              >
                {successInfo
                  ? `Recorded at ${successInfo.timeLabel}`
                  : isCheckOut
                    ? checkedInLabel
                      ? `Checked in at ${checkedInLabel} · Ready to clock out`
                      : 'Tap the button below to log your check-out'
                    : 'Tap the squircle below to mark today’s attendance'}
              </p>

              {/* Center Cute Squircle Action Button */}
              <div className="relative my-6 flex items-center justify-center">
                {/* Soft breathing ring */}
                {!successInfo && !isIpBlocked && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'attendance-squircle-halo pointer-events-none absolute h-[164px] w-[164px] rounded-[46px] sm:h-[176px] sm:w-[176px] sm:rounded-[50px]',
                      isCheckOut
                        ? 'attendance-squircle-halo-checkout'
                        : 'attendance-squircle-halo-checkin',
                    )}
                  />
                )}

                <motion.button
                  type="button"
                  disabled={isSubmitting || isIpBlocked || Boolean(successInfo)}
                  onClick={() => void handleAction()}
                  whileHover={!isSubmitting && !isIpBlocked && !successInfo ? { scale: 1.04, y: -2 } : undefined}
                  whileTap={!isSubmitting && !isIpBlocked && !successInfo ? { scale: 0.93, y: 2 } : undefined}
                  transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                  aria-label={
                    successInfo
                      ? successInfo.mode === 'check-in'
                        ? 'Checked in'
                        : 'Checked out'
                      : isCheckOut
                        ? 'Check Out Now'
                        : 'Check In Now'
                  }
                  className={cn(
                    'attendance-squircle-btn relative flex h-[144px] w-[144px] flex-col items-center justify-center gap-2 rounded-[40px] text-white select-none focus-visible:outline-none focus-visible:ring-4 disabled:cursor-not-allowed sm:h-[156px] sm:w-[156px] sm:rounded-[44px]',
                    successInfo
                      ? 'attendance-squircle-success focus-visible:ring-[#4CAF7D]/50'
                      : isCheckOut
                        ? 'attendance-squircle-checkout focus-visible:ring-[#F59E0B]/50'
                        : 'attendance-squircle-checkin focus-visible:ring-[#4CAF7D]/50',
                    isIpBlocked && 'opacity-55 grayscale-[30%]',
                  )}
                >
                  {/* Glossy curved top crystal sheen */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-4 top-2 h-10 rounded-full bg-gradient-to-b from-white/32 to-transparent"
                  />

                  <AnimatePresence mode="wait" initial={false}>
                    {successInfo ? (
                      <motion.span
                        key="success"
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 450, damping: 20 }}
                        className="relative z-10 flex flex-col items-center gap-1.5"
                      >
                        <span className="flex h-14 w-14 items-center justify-center rounded-[20px] bg-white/22 shadow-inner">
                          <CheckCircle2 className="h-8 w-8 text-white" strokeWidth={2.2} />
                        </span>
                        <span className="font-heading text-sm font-bold tracking-wide text-white">
                          {successInfo.timeLabel}
                        </span>
                      </motion.span>
                    ) : isSubmitting ? (
                      <motion.span
                        key="loading"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="relative z-10 flex flex-col items-center gap-2"
                      >
                        <Loader2 className="h-9 w-9 animate-spin text-white" strokeWidth={2.2} />
                        <span className="text-xs font-semibold text-white/95">
                          {isCheckOut ? 'Checking out...' : 'Checking in...'}
                        </span>
                      </motion.span>
                    ) : (
                      <motion.span
                        key={displayMode}
                        initial={{ scale: 0.88, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ duration: 0.2, ease: MODAL_EASE }}
                        className="relative z-10 flex flex-col items-center gap-2"
                      >
                        <span className="flex h-14 w-14 items-center justify-center rounded-[20px] bg-white/20 shadow-[inset_0_1px_1px_rgba(255,255,255,0.45)] backdrop-blur-xs">
                          {isCheckOut ? (
                            <LogOut className="h-7 w-7 text-white" strokeWidth={2.1} />
                          ) : (
                            <Fingerprint className="h-8 w-8 text-white" strokeWidth={2} />
                          )}
                        </span>
                        <span className="flex flex-col items-center leading-tight">
                          <span className="font-heading text-[16px] font-bold tracking-[0.01em] text-white">
                            {isCheckOut ? 'Check Out' : 'Check In'}
                          </span>
                          <span className="mt-0.5 inline-flex items-center gap-1 text-[10.5px] font-medium text-white/85">
                            <Sparkles className="h-2.5 w-2.5" />
                            {isCheckOut ? 'Tap to finish' : 'Tap to start'}
                          </span>
                        </span>
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              </div>

              {/* Office IP Restriction Warning */}
              {isIpBlocked && (
                <div
                  role="alert"
                  className="mb-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-[#F59E0B]/35 bg-[#F59E0B]/12 px-3 py-2 text-[11px] font-medium text-[#F59E0B]"
                >
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                  <span>Connect to the office network to check in/out.</span>
                </div>
              )}

              {/* API Error Feedback */}
              {errorMessage && (
                <div
                  role="alert"
                  className="mb-3 w-full rounded-2xl border border-[#EF4444]/35 bg-[#EF4444]/12 px-3 py-2 text-[11px] font-medium text-[#FCA5A5]"
                >
                  {errorMessage}
                </div>
              )}

              {/* Compact Live Time & Dismiss Row */}
              <div className="flex w-full items-center justify-between gap-2 border-t border-[#23302B]/70 pt-3.5 text-[11px]">
                <span className="inline-flex items-center gap-1.5 font-mono text-[#A3B3AC]">
                  <Clock className="h-3.5 w-3.5 text-[#4CAF7D]" />
                  <span>{clockParts.formattedTime}</span>
                </span>

                {!successInfo && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleDismiss}
                    className="rounded-xl px-2.5 py-1 font-medium text-[#6E8078] transition-colors hover:bg-[#1A2420] hover:text-[#F0F5F2] disabled:opacity-40"
                  >
                    Maybe later
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
