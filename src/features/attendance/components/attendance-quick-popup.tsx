'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckCircle2,
  Clock,
  Fingerprint,
  Loader2,
  ShieldAlert,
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
const HOLD_DURATION_MS = 2500;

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

  // 2.5s press-and-hold anti-mistouch scanner state
  const [isHolding, setIsHolding] = useState(false);
  const [holdProgress, setHoldProgress] = useState(0); // 0..1
  const [showEarlyHint, setShowEarlyHint] = useState(false);

  const rafRef = useRef<number | null>(null);
  const holdStartRef = useRef<number | null>(null);
  const holdCompletedRef = useRef(false);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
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
  const isActionDisabled = isSubmitting || isIpBlocked || Boolean(successInfo) || !activeMode;

  const stopHolding = useCallback((showHintIfIncomplete: boolean) => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    const wasIncomplete = holdStartRef.current !== null && !holdCompletedRef.current;
    holdStartRef.current = null;
    setIsHolding(false);
    setHoldProgress(0);

    if (showHintIfIncomplete && wasIncomplete) {
      setShowEarlyHint(true);
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
      hintTimerRef.current = setTimeout(() => {
        setShowEarlyHint(false);
      }, 2400);
    }
  }, []);

  const handleAction = useCallback(async () => {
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
        setHoldProgress(0);
      }, 1350);
    } catch (err) {
      setHoldProgress(0);
      if (err instanceof ApiError) {
        setErrorMessage(err.message || getErrorMessageForCode(err.code));
      } else {
        setErrorMessage('Could not record attendance right now. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  }, [activeMode, clockParts.formattedTime, isIpBlocked, isSubmitting, successInfo, timezone]);

  const startHolding = useCallback(() => {
    if (isActionDisabled || holdStartRef.current !== null) return;

    if (hintTimerRef.current) {
      clearTimeout(hintTimerRef.current);
      hintTimerRef.current = null;
    }
    setShowEarlyHint(false);
    setErrorMessage(null);

    holdCompletedRef.current = false;
    holdStartRef.current = performance.now();
    setIsHolding(true);
    setHoldProgress(0);

    const tick = (timestamp: number) => {
      if (holdStartRef.current === null) return;
      const elapsed = timestamp - holdStartRef.current;
      const next = Math.min(1, Math.max(0, elapsed / HOLD_DURATION_MS));
      setHoldProgress(next);

      if (next >= 1) {
        holdCompletedRef.current = true;
        holdStartRef.current = null;
        rafRef.current = null;
        setIsHolding(false);
        setHoldProgress(1);
        void handleAction();
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [handleAction, isActionDisabled]);

  const handleDismiss = useCallback(() => {
    if (isSubmitting) return;
    stopHolding(false);
    setSuccessInfo(null);
    setErrorMessage(null);
    if (activeMode && userId && workDate) {
      writeDismissed(userId, workDate, activeMode);
      setDismissedKey(getDismissKey(userId, workDate, activeMode));
    }
  }, [activeMode, isSubmitting, stopHolding, userId, workDate]);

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

  if (!isClient) {
    return null;
  }

  const firstName = (session?.user.name ?? user?.name ?? '').trim().split(/\s+/)[0] || 'there';
  const remainingSeconds = Math.max(0, ((1 - holdProgress) * HOLD_DURATION_MS) / 1000).toFixed(1);
  const ringStrokeColor = successInfo || !isCheckOut ? '#4CAF7D' : '#F59E0B';
  const ringTrackColor =
    successInfo || !isCheckOut ? 'rgba(76, 175, 125, 0.24)' : 'rgba(245, 158, 11, 0.26)';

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
            {/* Soft brand ambient aura behind center glass squircle (enhances glass refraction) */}
            <span
              aria-hidden="true"
              className={cn(
                'pointer-events-none absolute top-1/2 left-1/2 h-52 w-52 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl',
                isCheckOut ? 'bg-[#F59E0B]/28' : 'bg-[#2E8B57]/32',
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

              {/* Cute & Polite Greeting Title */}
              <h2
                id="attendance-popup-title"
                className="mt-3.5 font-heading text-xl font-bold tracking-[-0.02em] text-[#F0F5F2] sm:text-[22px]"
              >
                {successInfo
                  ? successInfo.mode === 'check-in'
                    ? 'You’re Checked In!'
                    : 'Checked Out Safely!'
                  : isCheckOut
                    ? `Hold to check out, ${firstName}`
                    : `Hold to check in, ${firstName}`}
              </h2>

              <p
                id="attendance-popup-subtitle"
                className="mt-1 text-xs text-[#A3B3AC] sm:text-[13px]"
              >
                {successInfo
                  ? `Recorded at ${successInfo.timeLabel}`
                  : isCheckOut
                    ? checkedInLabel
                      ? `Thank you for your great work · In at ${checkedInLabel}`
                      : 'Thank you for your great work today'
                    : 'Wishing you a wonderful day ahead'}
              </p>

              {/* Center Brand-Glassy 2.5s Hold Full-Field Fingerprint Scanner Squircle */}
              <div className="relative mt-6 mb-3 flex items-center justify-center p-2">
                {/* Soft breathing brand halo */}
                {!successInfo && !isIpBlocked && !isHolding && (
                  <span
                    aria-hidden="true"
                    className={cn(
                      'attendance-squircle-halo pointer-events-none absolute h-[176px] w-[176px] rounded-[50px] sm:h-[188px] sm:w-[188px] sm:rounded-[54px]',
                      isCheckOut
                        ? 'attendance-squircle-halo-checkout'
                        : 'attendance-squircle-halo-checkin',
                    )}
                  />
                )}

                {/* Squircle SVG 2.5s Hold Perimeter Progress Ring */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 176 176"
                  className="pointer-events-none absolute h-[168px] w-[168px] overflow-visible sm:h-[180px] sm:w-[180px]"
                >
                  <rect
                    x="4"
                    y="4"
                    width="168"
                    height="168"
                    rx="46"
                    ry="46"
                    fill="none"
                    stroke={ringTrackColor}
                    strokeWidth="3.5"
                    style={{
                      opacity: isHolding || isSubmitting || successInfo ? 1 : 0.5,
                      transition: 'opacity 180ms ease',
                    }}
                  />
                  <rect
                    x="4"
                    y="4"
                    width="168"
                    height="168"
                    rx="46"
                    ry="46"
                    fill="none"
                    stroke={ringStrokeColor}
                    strokeWidth="4.5"
                    strokeLinecap="round"
                    pathLength={100}
                    strokeDasharray={100}
                    strokeDashoffset={100 - holdProgress * 100}
                    style={{
                      filter: isHolding
                        ? `drop-shadow(0 0 8px ${isCheckOut ? 'rgba(245,158,11,0.75)' : 'rgba(76,175,125,0.8)'})`
                        : 'none',
                    }}
                  />
                </svg>

                <motion.button
                  type="button"
                  disabled={isActionDisabled}
                  onPointerDown={(e) => {
                    if (e.pointerType === 'mouse' && e.button !== 0) return;
                    startHolding();
                  }}
                  onPointerUp={() => stopHolding(true)}
                  onPointerLeave={() => stopHolding(false)}
                  onPointerCancel={() => stopHolding(false)}
                  onKeyDown={(e) => {
                    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
                      e.preventDefault();
                      startHolding();
                    }
                  }}
                  onKeyUp={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      stopHolding(true);
                    }
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  whileHover={!isActionDisabled && !isHolding ? { scale: 1.03, y: -1 } : undefined}
                  animate={{ scale: isHolding ? 0.95 : 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                  aria-label={
                    successInfo
                      ? successInfo.mode === 'check-in'
                        ? 'Checked in'
                        : 'Checked out'
                      : isCheckOut
                        ? 'Check Out Now (hold for 2.5 seconds)'
                        : 'Check In Now (hold for 2.5 seconds)'
                  }
                  aria-busy={isSubmitting}
                  className={cn(
                    'attendance-squircle-btn relative flex h-[152px] w-[152px] items-center justify-center overflow-hidden rounded-[42px] text-white select-none touch-none focus-visible:outline-none focus-visible:ring-4 disabled:cursor-not-allowed sm:h-[164px] sm:w-[164px] sm:rounded-[46px]',
                    successInfo
                      ? 'attendance-squircle-success focus-visible:ring-[#4CAF7D]/50'
                      : isCheckOut
                        ? 'attendance-squircle-checkout focus-visible:ring-[#F59E0B]/50'
                        : 'attendance-squircle-checkin focus-visible:ring-[#4CAF7D]/50',
                    isIpBlocked && 'opacity-55 grayscale-[30%]',
                  )}
                >
                  {/* Rising liquid glass charge fill while holding */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 z-0 transition-[height] duration-75"
                    style={{
                      height: `${holdProgress * 100}%`,
                      background: isCheckOut
                        ? 'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(245,158,11,0.44) 100%)'
                        : 'linear-gradient(180deg, rgba(255,255,255,0.28) 0%, rgba(76,175,125,0.46) 100%)',
                    }}
                  />

                  {/* Curved top Liquid Glass specular highlight */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-4 top-2 z-10 h-12 rounded-full bg-gradient-to-b from-white/36 to-transparent"
                  />

                  {/* Diagonal crystal sheen */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-8 -left-8 z-10 h-24 w-24 rounded-full bg-white/16 blur-xl"
                  />

                  {/* Biometric scanning pulse ripples + full-width laser beam while holding */}
                  {isHolding && (
                    <>
                      <span
                        aria-hidden="true"
                        className="attendance-scan-ripple pointer-events-none absolute inset-3 z-10 rounded-[32px] border border-white/55"
                      />
                      <span
                        aria-hidden="true"
                        className="attendance-scanner-beam pointer-events-none absolute inset-x-2 z-30 h-[3px] rounded-full bg-white shadow-[0_0_14px_4px_rgba(255,255,255,0.92)]"
                      />
                      <span
                        aria-hidden="true"
                        className="attendance-scanner-glow pointer-events-none absolute inset-x-0 z-10 h-14 bg-gradient-to-b from-transparent via-white/25 to-transparent"
                      />
                    </>
                  )}

                  <AnimatePresence mode="wait" initial={false}>
                    {successInfo ? (
                      <motion.span
                        key="success"
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ type: 'spring', stiffness: 450, damping: 20 }}
                        className="relative z-20 flex flex-col items-center gap-1.5"
                      >
                        <CheckCircle2
                          className="h-16 w-16 text-white drop-shadow-[0_0_14px_rgba(255,255,255,0.6)]"
                          strokeWidth={1.85}
                        />
                        <span className="font-heading text-sm font-bold tracking-wide text-white">
                          {successInfo.timeLabel}
                        </span>
                      </motion.span>
                    ) : isSubmitting ? (
                      <motion.span
                        key="loading"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        className="relative z-20 flex flex-col items-center gap-2"
                      >
                        <Loader2 className="h-12 w-12 animate-spin text-white" strokeWidth={2} />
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
                        className="relative z-20 flex h-full w-full items-center justify-center p-4"
                      >
                        {/* Full-Field Fingerprint Scanner Icon: base layer + glowing bottom-to-top illuminated scan layer */}
                        <span className="relative flex h-[106px] w-[106px] items-center justify-center sm:h-[116px] sm:w-[116px]">
                          <Fingerprint
                            className={cn(
                              'h-full w-full transition-opacity duration-200',
                              isHolding ? 'text-white/35' : 'text-white/92',
                            )}
                            strokeWidth={1.45}
                          />
                          {isHolding && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 flex items-center justify-center"
                              style={{
                                clipPath: `inset(${((1 - holdProgress) * 100).toFixed(1)}% 0 0 0)`,
                              }}
                            >
                              <Fingerprint
                                className="h-full w-full text-white drop-shadow-[0_0_12px_rgba(255,255,255,0.92)]"
                                strokeWidth={1.7}
                              />
                            </span>
                          )}
                        </span>
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              </div>

              {/* Anti-mistouch live hold status & countdown */}
              {!successInfo && (
                <p
                  role="status"
                  aria-live="polite"
                  className={cn(
                    'mb-3 min-h-[18px] text-xs font-semibold tabular-nums transition-colors duration-150',
                    showEarlyHint
                      ? 'text-[#F59E0B]'
                      : isHolding
                        ? isCheckOut
                          ? 'text-[#F59E0B]'
                          : 'text-[#4CAF7D]'
                        : 'text-[#A3B3AC]',
                  )}
                >
                  {showEarlyHint
                    ? 'Keep holding for 2.5s to confirm'
                    : isHolding
                      ? `Scanning… ${remainingSeconds}s`
                      : isCheckOut
                        ? 'Press & hold 2.5s to Check Out'
                        : 'Press & hold 2.5s to Check In'}
                </p>
              )}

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
