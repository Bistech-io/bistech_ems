"use client";

import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
    CheckCircle2,
    Clock,
    Loader2,
    ShieldAlert,
    Sunrise,
    Sunset,
    X,
} from "lucide-react";
import { ApiError, getErrorMessageForCode } from "@/lib/api/errors";
import { can } from "@/lib/auth/permissions";
import {
    BACKDROP_TRANSITION,
    MODAL_ANIMATE,
    MODAL_EXIT,
    MODAL_INITIAL,
    MODAL_TRANSITION,
    SMOOTH_EASE_IN_OUT,
} from "@/lib/ui/motion";
import { cn } from "@/lib/utils";
import { useAuth } from "@/providers/auth-provider";
import {
    fetchMyAttendanceBoard,
    fetchOrganizationSettings,
    isOrgWeekendDateKey,
    postCheckIn,
    postCheckOut,
    type AttendanceBoardData,
    type AttendanceRecordDto,
} from "../api";
import type { OrganizationShiftSettings } from "../types";
import {
    evaluateAttendancePopupMode,
    format24hTo12h,
    getZonedClockParts,
    parseTimeToMinutes,
    type AttendancePopupMode,
} from "../lib/attendance-popup-window";

const EMPTY_SUBSCRIBE = () => () => {};
const MODAL_EASE = SMOOTH_EASE_IN_OUT;
const HOLD_DURATION_MS = 2500;

function getDismissKey(
    userId: string,
    workDate: string,
    mode: AttendancePopupMode,
): string {
    return `bistech_att_popup_dismissed:${userId}:${workDate}:${mode}`;
}

function readDismissed(
    userId: string,
    workDate: string,
    mode: AttendancePopupMode,
): boolean {
    try {
        return (
            window.sessionStorage?.getItem(
                getDismissKey(userId, workDate, mode),
            ) === "1"
        );
    } catch {
        return false;
    }
}

function writeDismissed(
    userId: string,
    workDate: string,
    mode: AttendancePopupMode,
): void {
    try {
        window.sessionStorage?.setItem(
            getDismissKey(userId, workDate, mode),
            "1",
        );
    } catch {
        // Ignore storage errors
    }
}

function formatTimeShort(
    iso: string | null | undefined,
    timezone: string,
): string | null {
    if (!iso) return null;
    const parsed = new Date(iso);
    if (Number.isNaN(parsed.getTime())) return null;
    try {
        return new Intl.DateTimeFormat("en-US", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
            timeZone: timezone,
        }).format(parsed);
    } catch {
        return new Intl.DateTimeFormat("en-US", {
            hour: "2-digit",
            minute: "2-digit",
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

    const userId = session?.user.id ?? user?.userId ?? "";
    const hasEmployeeProfile = Boolean(session?.employeeId);
    const canSelfAttend =
        hasEmployeeProfile &&
        activeRole !== "super_admin" &&
        can(user, "attendance.self", "own");

    const [board, setBoard] = useState<AttendanceBoardData | null>(null);
    const [shiftSettings, setShiftSettings] =
        useState<OrganizationShiftSettings | null>(null);
    const [now, setNow] = useState<Date | null>(null);
    const [dismissedKey, setDismissedKey] = useState<string | null>(null);
    const [manualOpen, setManualOpen] = useState(false);
    const [isFirstLoginModalOpen, setIsFirstLoginModalOpen] = useState(false);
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

    // Initial load + listen for attendance/shift updates & manual trigger elsewhere in the app
    useEffect(() => {
        if (isAuthLoading || !canSelfAttend) return;

        let cancelled = false;
        const loadLatest = () => {
            fetchMyAttendanceBoard()
                .then((data) => {
                    if (!cancelled) {
                        setNow(new Date());
                        setBoard(data);
                    }
                })
                .catch(() => {
                    // Fail silently — popup should never interrupt if API is unavailable
                });
            fetchOrganizationSettings()
                .then((settingsData) => {
                    if (!cancelled) {
                        setShiftSettings(settingsData);
                    }
                })
                .catch(() => {});
        };

        const handleExternalAttendanceSync = (event: Event) => {
            const detail = (
                event as CustomEvent<{
                    mode?: AttendancePopupMode;
                    record?: AttendanceRecordDto;
                }>
            ).detail;

            if (detail?.record) {
                const rec = detail.record;
                setBoard((prev) =>
                    prev
                        ? {
                              ...prev,
                              today: {
                                  ...prev.today,
                                  status: rec.status ?? prev.today.status,
                                  checkInAt:
                                      rec.checkInAt !== undefined
                                          ? rec.checkInAt
                                          : prev.today.checkInAt,
                                  checkOutAt:
                                      rec.checkOutAt !== undefined
                                          ? rec.checkOutAt
                                          : prev.today.checkOutAt,
                                  lateMinutes:
                                      rec.lateMinutes !== undefined
                                          ? rec.lateMinutes
                                          : prev.today.lateMinutes,
                                  source:
                                      rec.source !== undefined
                                          ? rec.source
                                          : prev.today.source,
                              },
                          }
                        : prev,
                );
            }

            loadLatest();
        };

        const handleManualOpen = () => {
            setNow(new Date());
            setErrorMessage(null);
            setShowEarlyHint(false);
            setSuccessInfo(null);
            setManualOpen(true);
            loadLatest();
        };

        const handleFirstLoginModalToggle = (event: Event) => {
            const detail = (event as CustomEvent<{ open?: boolean }>).detail;
            setIsFirstLoginModalOpen(Boolean(detail?.open));
        };

        loadLatest();

        window.addEventListener(
            "ems:attendance-checked-in",
            handleExternalAttendanceSync,
        );
        window.addEventListener(
            "ems:attendance-updated",
            handleExternalAttendanceSync,
        );
        window.addEventListener("ems:open-attendance-popup", handleManualOpen);
        window.addEventListener(
            "ems:first-login-modal",
            handleFirstLoginModalToggle,
        );
        const handleShiftUpdated = (event: Event) => {
            const customEvent = event as CustomEvent<OrganizationShiftSettings>;
            if (customEvent.detail) {
                setShiftSettings(customEvent.detail);
            }
            loadLatest();
        };

        window.addEventListener("ems:shift-updated", handleShiftUpdated);
        window.addEventListener("online", loadLatest);

        // Tick every 30s so the popup opens right when check-in/check-out windows begin
        const clockInterval = setInterval(() => {
            setNow(new Date());
        }, 30_000);

        return () => {
            cancelled = true;
            window.removeEventListener(
                "ems:attendance-checked-in",
                handleExternalAttendanceSync,
            );
            window.removeEventListener(
                "ems:attendance-updated",
                handleExternalAttendanceSync,
            );
            window.removeEventListener(
                "ems:open-attendance-popup",
                handleManualOpen,
            );
            window.removeEventListener(
                "ems:first-login-modal",
                handleFirstLoginModalToggle,
            );
            window.removeEventListener("ems:shift-updated", handleShiftUpdated);
            window.removeEventListener("online", loadLatest);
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
            board.today.status === "present" ||
            board.today.status === "late"),
    );
    const hasCheckedOut = Boolean(board?.today?.checkOutAt);

    const workDate = board?.today.workDate ?? "";
    const isWeekendToday = useMemo(() => {
        const key =
            workDate ||
            (now
                ? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`
                : "");
        if (!key) return false;
        return isOrgWeekendDateKey(key, shiftSettings);
    }, [workDate, now, shiftSettings]);

    const activeMode: AttendancePopupMode | null = useMemo(() => {
        if (!canSelfAttend || !board || !now || isWeekendToday) return null;
        return evaluateAttendancePopupMode({
            now,
            timezone: board.timezone || "Asia/Dhaka",
            workStart: board.workStart || "10:00",
            workEnd: board.workEnd || "18:30",
            hasCheckedIn,
            hasCheckedOut,
            isWeekendToday,
        });
    }, [board, canSelfAttend, hasCheckedIn, hasCheckedOut, isWeekendToday, now]);
    const currentWindowKey =
        activeMode && userId && workDate
            ? getDismissKey(userId, workDate, activeMode)
            : null;

    const isDismissed = Boolean(
        activeMode &&
        userId &&
        workDate &&
        (dismissedKey === currentWindowKey ||
            readDismissed(userId, workDate, activeMode)),
    );

    const isIpBlocked = Boolean(
        board?.networkStatus?.isRestricted && !board?.networkStatus?.isAllowed,
    );

    const manualMode: AttendancePopupMode | null =
        manualOpen && canSelfAttend && !hasCheckedOut && !isWeekendToday
            ? hasCheckedIn
                ? "check-out"
                : "check-in"
            : null;

    const effectiveMode: AttendancePopupMode | null = manualMode ?? activeMode;

    // Show popup when triggered manually (on allowed IP), inside an eligible automatic window
    // (on allowed IP and not dismissed), or briefly while playing the post-action celebration.
    // Stay suppressed while the first-login password setup modal is open.
    const isOpen = Boolean(
        !isFirstLoginModalOpen &&
            (successInfo ||
                (manualMode && !isIpBlocked) ||
                (activeMode && !isDismissed && !isIpBlocked)),
    );
    const displayMode: AttendancePopupMode =
        successInfo?.mode ?? effectiveMode ?? "check-in";
    const isCheckOut = displayMode === "check-out";

    const timezone = board?.timezone || "Asia/Dhaka";
    const clockParts = useMemo(
        () => (now ? getZonedClockParts(now, timezone) : null),
        [now, timezone],
    );
    const formattedTime = clockParts?.formattedTime ?? "";

    const workEndMinutes = parseTimeToMinutes(board?.workEnd ?? "18:30");
    const hasShiftEnded =
        clockParts !== null &&
        workEndMinutes !== null &&
        clockParts.minutesOfDay >= workEndMinutes;

    const isActionDisabled =
        isSubmitting || isIpBlocked || Boolean(successInfo) || !effectiveMode;

    const stopHolding = useCallback((showHintIfIncomplete: boolean) => {
        if (rafRef.current !== null) {
            cancelAnimationFrame(rafRef.current);
            rafRef.current = null;
        }

        const wasIncomplete =
            holdStartRef.current !== null && !holdCompletedRef.current;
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
        if (isSubmitting || isIpBlocked || successInfo || !effectiveMode) return;
        const actionMode = effectiveMode;
        setErrorMessage(null);
        setIsSubmitting(true);

        try {
            let updatedRecord: Awaited<ReturnType<typeof postCheckIn>>;
            if (actionMode === "check-in") {
                const record = await postCheckIn();
                updatedRecord = record;
                const timeLabel =
                    formatTimeShort(record.checkInAt, timezone) ??
                    formattedTime;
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
                setSuccessInfo({ mode: "check-in", timeLabel });
            } else {
                const record = await postCheckOut();
                updatedRecord = record;
                const timeLabel =
                    formatTimeShort(
                        record.checkOutAt ?? new Date().toISOString(),
                        timezone,
                    ) ?? formattedTime;
                setBoard((prev) =>
                    prev
                        ? {
                              ...prev,
                              today: {
                                  ...prev.today,
                                  checkOutAt:
                                      record.checkOutAt ??
                                      new Date().toISOString(),
                              },
                          }
                        : prev,
                );
                setSuccessInfo({ mode: "check-out", timeLabel });
            }

            window.dispatchEvent(
                new CustomEvent("ems:attendance-checked-in", {
                    detail: { mode: actionMode, record: updatedRecord },
                }),
            );

            if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
            closeTimerRef.current = setTimeout(() => {
                setSuccessInfo(null);
                setManualOpen(false);
                setHoldProgress(0);
            }, 1350);
        } catch (err) {
            setHoldProgress(0);
            if (err instanceof ApiError) {
                setErrorMessage(
                    err.message || getErrorMessageForCode(err.code),
                );
            } else {
                setErrorMessage(
                    "Could not record attendance right now. Please try again.",
                );
            }
        } finally {
            setIsSubmitting(false);
        }
    }, [
        effectiveMode,
        formattedTime,
        isIpBlocked,
        isSubmitting,
        successInfo,
        timezone,
    ]);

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
        setManualOpen(false);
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
            if (event.key === "Escape" && !isSubmitting) {
                handleDismiss();
            }
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [handleDismiss, isOpen, isSubmitting]);

    if (!isClient) {
        return null;
    }

    const remainingSeconds = Math.max(
        0,
        ((1 - holdProgress) * HOLD_DURATION_MS) / 1000,
    ).toFixed(1);
    const showProgressRing = isHolding || isSubmitting || Boolean(successInfo);
    const ringStrokeColor = successInfo || !isCheckOut ? "#4CAF7D" : "#F59E0B";
    const ringTrackColor =
        successInfo || !isCheckOut
            ? "rgba(76, 175, 125, 0.24)"
            : "rgba(245, 158, 11, 0.26)";

    return createPortal(
        <AnimatePresence>
            {isOpen && (
                <div
                    className="fixed inset-0 z-[65] flex items-center justify-center p-4"
                    role="dialog"
                    aria-modal="true"
                    aria-label={
                        isCheckOut
                            ? "Check Out Attendance"
                            : "Check In Attendance"
                    }
                >
                    {/* Soft dimmed frosted backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={BACKDROP_TRANSITION}
                        onClick={handleDismiss}
                        className="fixed inset-0 bg-black/55 backdrop-blur-sm"
                    />

                    {/* Cute Squircle Popup Card */}
                    <motion.div
                        initial={MODAL_INITIAL}
                        animate={MODAL_ANIMATE}
                        exit={MODAL_EXIT}
                        transition={MODAL_TRANSITION}
                        className={cn(
                            "attendance-popup-card relative z-10 w-full max-w-[360px] overflow-hidden rounded-[34px] p-6 text-center sm:max-w-[392px] sm:p-7",
                            isCheckOut
                                ? "attendance-popup-checkout"
                                : "attendance-popup-checkin",
                        )}
                    >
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
                                    "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12.5px] font-semibold",
                                    isCheckOut
                                        ? "border-[#F59E0B]/35 bg-[#F59E0B]/12 text-[#F59E0B]"
                                        : "border-[#4CAF7D]/35 bg-[#1F5C3A]/35 text-[#4CAF7D]",
                                )}
                            >
                                {isCheckOut ? (
                                    <Sunset className="h-3.5 w-3.5" />
                                ) : (
                                    <Sunrise className="h-3.5 w-3.5" />
                                )}
                                <span>
                                    {isCheckOut
                                        ? `${hasShiftEnded ? "Shift ended" : "Shift ends"} · ${format24hTo12h(board?.workEnd ?? "18:30")}`
                                        : `Shift starts · ${format24hTo12h(board?.workStart ?? "10:00")}`}
                                </span>
                            </div>

                            {/* Show success message only after check-in/check-out completes */}
                            {successInfo && (
                                <h2 className="mt-3.5 font-heading text-xl font-bold tracking-[-0.02em] text-[#F0F5F2] sm:text-[22px]">
                                    {successInfo.mode === "check-in"
                                        ? "You’re Checked In!"
                                        : "Checked Out Safely!"}
                                </h2>
                            )}

                            {/* Center Glossy Brand-Colored Fingerprint Icon + Active-Only Circular Progress Ring */}
                            <div className="relative mt-5 mb-3 flex items-center justify-center p-2">
                                {/* Circular 2.5s Hold Progress Bar: hidden when idle, visible only while progress is active */}
                                <svg
                                    aria-hidden="true"
                                    viewBox="0 0 176 176"
                                    className="pointer-events-none absolute h-[188px] w-[188px] -rotate-90 overflow-visible transition-opacity duration-300 sm:h-[206px] sm:w-[206px]"
                                    style={{ opacity: showProgressRing ? 1 : 0 }}
                                >
                                    <circle
                                        cx="88"
                                        cy="88"
                                        r="82"
                                        fill="none"
                                        stroke={ringTrackColor}
                                        strokeWidth="4"
                                    />
                                    <circle
                                        cx="88"
                                        cy="88"
                                        r="82"
                                        fill="none"
                                        stroke={ringStrokeColor}
                                        strokeWidth="5"
                                        strokeLinecap="round"
                                        pathLength={100}
                                        strokeDasharray={100}
                                        strokeDashoffset={
                                            100 - holdProgress * 100
                                        }
                                    />
                                </svg>

                                <motion.button
                                    type="button"
                                    disabled={isActionDisabled}
                                    onPointerDown={(e) => {
                                        if (
                                            e.pointerType === "mouse" &&
                                            e.button !== 0
                                        )
                                            return;
                                        startHolding();
                                    }}
                                    onPointerUp={() => stopHolding(true)}
                                    onPointerLeave={() => stopHolding(false)}
                                    onPointerCancel={() => stopHolding(false)}
                                    onKeyDown={(e) => {
                                        if (
                                            (e.key === " " ||
                                                e.key === "Enter") &&
                                            !e.repeat
                                        ) {
                                            e.preventDefault();
                                            startHolding();
                                        }
                                    }}
                                    onKeyUp={(e) => {
                                        if (
                                            e.key === " " ||
                                            e.key === "Enter"
                                        ) {
                                            e.preventDefault();
                                            stopHolding(true);
                                        }
                                    }}
                                    onContextMenu={(e) => e.preventDefault()}
                                    whileHover={
                                        !isActionDisabled && !isHolding
                                            ? { scale: 1.04 }
                                            : undefined
                                    }
                                    animate={{ scale: isHolding ? 0.94 : 1 }}
                                    transition={{
                                        type: "spring",
                                        stiffness: 260,
                                        damping: 26,
                                    }}
                                    aria-label={
                                        successInfo
                                            ? successInfo.mode === "check-in"
                                                ? "Checked in"
                                                : "Checked out"
                                            : isCheckOut
                                              ? "Check Out Now (hold for 2.5 seconds)"
                                              : "Check In Now (hold for 2.5 seconds)"
                                    }
                                    aria-busy={isSubmitting}
                                    className={cn(
                                        "relative flex h-[168px] w-[168px] items-center justify-center overflow-hidden rounded-full bg-transparent select-none touch-none focus-visible:outline-none focus-visible:ring-4 disabled:cursor-not-allowed sm:h-[184px] sm:w-[184px]",
                                        isCheckOut
                                            ? "focus-visible:ring-[#F59E0B]/40"
                                            : "focus-visible:ring-[#4CAF7D]/40",
                                        isIpBlocked && "opacity-45 grayscale",
                                    )}
                                >
                                    {/* Calm Biometric Scanning Animation (circular ripple + slow sweeping laser beam) */}
                                    {isHolding && (
                                        <>
                                            <span
                                                aria-hidden="true"
                                                className={cn(
                                                    "attendance-scan-ripple pointer-events-none absolute inset-3 z-10 rounded-full border",
                                                    isCheckOut
                                                        ? "border-[#F59E0B]/60"
                                                        : "border-[#4CAF7D]/60",
                                                )}
                                            />
                                            <span
                                                aria-hidden="true"
                                                className={cn(
                                                    "attendance-scanner-beam pointer-events-none absolute inset-x-4 z-30 h-[2.5px] rounded-full",
                                                    isCheckOut
                                                        ? "bg-gradient-to-r from-transparent via-[#FBBF24] to-transparent"
                                                        : "bg-gradient-to-r from-transparent via-[#6EE7B7] to-transparent",
                                                )}
                                            />
                                            <span
                                                aria-hidden="true"
                                                className={cn(
                                                    "attendance-scanner-glow pointer-events-none absolute inset-x-0 z-10 h-14 bg-gradient-to-b from-transparent to-transparent",
                                                    isCheckOut
                                                        ? "via-[#F59E0B]/16"
                                                        : "via-[#4CAF7D]/18",
                                                )}
                                            />
                                        </>
                                    )}

                                    <AnimatePresence
                                        mode="wait"
                                        initial={false}
                                    >
                                        {successInfo ? (
                                            <motion.span
                                                key="success"
                                                initial={{
                                                    scale: 0.5,
                                                    opacity: 0,
                                                }}
                                                animate={{
                                                    scale: 1,
                                                    opacity: 1,
                                                }}
                                                transition={{
                                                    type: "spring",
                                                    stiffness: 450,
                                                    damping: 20,
                                                }}
                                                className="relative z-20 flex flex-col items-center gap-1.5"
                                            >
                                                <CheckCircle2
                                                    className="h-16 w-16 text-[#4CAF7D]"
                                                    strokeWidth={1.85}
                                                />
                                                <span className="font-heading text-sm font-bold tracking-wide text-[#4CAF7D]">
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
                                                <Loader2
                                                    className={cn(
                                                        "h-12 w-12 animate-spin",
                                                        isCheckOut
                                                            ? "text-[#F59E0B]"
                                                            : "text-[#4CAF7D]",
                                                    )}
                                                    strokeWidth={2}
                                                />
                                                <span className="text-xs font-semibold text-[#A3B3AC]">
                                                    {isCheckOut
                                                        ? "Checking out..."
                                                        : "Checking in..."}
                                                </span>
                                            </motion.span>
                                        ) : (
                                            <motion.span
                                                key={displayMode}
                                                initial={{
                                                    scale: 0.88,
                                                    opacity: 0,
                                                }}
                                                animate={{
                                                    scale: 1,
                                                    opacity: 1,
                                                }}
                                                transition={{
                                                    duration: 0.2,
                                                    ease: MODAL_EASE,
                                                }}
                                                className="relative z-20 flex h-full w-full items-center justify-center p-1"
                                            >
                                                {/* Glossy Brand-Colored Fingerprint SVG: dimmed base + independent sweeping glossy scan */}
                                                <span
                                                    className={cn(
                                                        "attendance-glossy-fp relative flex h-[152px] w-[136px] items-center justify-center sm:h-[166px] sm:w-[148px]",
                                                        isCheckOut &&
                                                            "attendance-glossy-fp-checkout",
                                                    )}
                                                >
                                                    {/* eslint-disable-next-line @next/next/no-img-element */}
                                                    <img
                                                        src="/fingerprint.svg"
                                                        alt=""
                                                        aria-hidden="true"
                                                        draggable={false}
                                                        className={cn(
                                                            "pointer-events-none h-full w-full select-none object-contain transition-opacity duration-300",
                                                            isHolding
                                                                ? "opacity-30"
                                                                : "opacity-100",
                                                        )}
                                                    />
                                                    {isHolding && (
                                                        <span
                                                            aria-hidden="true"
                                                            className="attendance-scanner-ridges pointer-events-none absolute inset-0 flex items-center justify-center"
                                                        >
                                                            {/* eslint-disable-next-line @next/next/no-img-element */}
                                                            <img
                                                                src="/fingerprint.svg"
                                                                alt=""
                                                                aria-hidden="true"
                                                                draggable={false}
                                                                className="pointer-events-none h-full w-full select-none object-contain"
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
                                        "mb-3 min-h-[18px] text-xs font-semibold tabular-nums transition-colors duration-150",
                                        showEarlyHint
                                            ? "text-[#F59E0B]"
                                            : isHolding
                                              ? isCheckOut
                                                  ? "text-[#F59E0B]"
                                                  : "text-[#4CAF7D]"
                                              : "text-[#A3B3AC]",
                                    )}
                                >
                                    {showEarlyHint
                                        ? "Keep holding for 2.5s to confirm"
                                        : isHolding
                                          ? `Scanning… ${remainingSeconds}s`
                                          : isCheckOut
                                            ? "Press & hold 2.5s to Check Out"
                                            : "Press & hold 2.5s to Check In"}
                                </p>
                            )}

                            {/* Office IP Restriction Warning */}
                            {isIpBlocked && (
                                <div
                                    role="alert"
                                    className="mb-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-[#F59E0B]/35 bg-[#F59E0B]/12 px-3 py-2 text-[12.5px] font-medium text-[#F59E0B]"
                                >
                                    <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                                    <span>
                                        Connect to the office network to check
                                        in/out.
                                    </span>
                                </div>
                            )}

                            {/* API Error Feedback */}
                            {errorMessage && (
                                <div
                                    role="alert"
                                    className="mb-3 w-full rounded-2xl border border-[#EF4444]/35 bg-[#EF4444]/12 px-3 py-2 text-[12.5px] font-medium text-[#FCA5A5]"
                                >
                                    {errorMessage}
                                </div>
                            )}

                            {/* Compact Live Time & Dismiss Row */}
                            <div className="flex w-full items-center justify-between gap-2 border-t border-[#23302B]/70 pt-3.5 text-[12.5px]">
                                <span className="inline-flex items-center gap-1.5 font-mono text-[#A3B3AC]">
                                    <Clock className="h-3.5 w-3.5 text-[#4CAF7D]" />
                                    <span>{formattedTime}</span>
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
