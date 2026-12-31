'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  Building2,
  LayoutGrid,
  List,
  Loader2,
  Pin,
  Users,
} from 'lucide-react';
import { LABELS, type AvatarPreference, type VisualState } from '@/components/remote-workspace-visuals';
import '@/components/remote-workspace-visuals/remote-workspace.css';
import { RemoteWorkIcon } from '@/components/ui/remote-work-icon';
import { fetchMyAttendanceBoard } from '@/features/attendance/api';
import { formatApiErrorMessage } from '@/lib/api/errors';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import {
  clearRemoteDeskNote,
  clearRemoteDeskTalk,
  fetchRemoteAvatar,
  fetchRemoteWorkspaceBoard,
  putRemoteAvatar,
  putRemoteDeskNote,
  putRemoteDeskTalk,
  releaseRemoteDesk,
  reserveRemoteDesk,
  updateRemoteDeskStatus,
} from '../api';
import {
  buildZoneTree,
  computeAnimationDelaySec,
  computeBrbDisplay,
  deriveVisualState,
  getActiveNoteText,
  getActiveTalkText,
  getEarliestTalkExpiryMs,
} from '../lib/workspace-logic';
import { registerWorkspacePingSubscriber } from '../lib/workspace-ping-bridge';
import type {
  BoardSnapshot,
  NoteExpiryOption,
  RemoteDesk,
  RemoteDeskStatus,
  ZoneTreeNode,
} from '../types';
import { AvatarBuilderModal } from './avatar-builder-modal';
import { DeskCard } from './desk-card';
import { DeskDetailModal } from './desk-detail-modal';
import { WorkspaceControlsBar } from './workspace-controls-bar';

const EASE = [0.22, 1, 0.36, 1] as const;

const FALLBACK_AVATAR: AvatarPreference = {
  genderSet: 'male',
  hairStyle: 'medium',
  hairColor: 'black',
  headCovering: 'none',
  dressStyle: 'shirt',
  dressColor: 'navy',
  deskItems: [],
};

function resolveSignText(
  visualState: VisualState,
  desk: RemoteDesk,
  correctedNowMs: number,
): { signText?: string; brbMinutes: number | null } {
  if (visualState === 'brb') {
    const brb = computeBrbDisplay(desk.employeeId, desk.brbUntil, correctedNowMs);
    return { signText: brb.signText, brbMinutes: brb.remainingMinutes };
  }
  if (visualState === 'prayer') return { signText: 'Prayer break', brbMinutes: null };
  if (visualState === 'lunch') return { signText: 'Lunch', brbMinutes: null };
  if (visualState === 'dnd') return { signText: 'DND', brbMinutes: null };
  return { signText: undefined, brbMinutes: null };
}

export function RemoteWorkspaceView() {
  const { user } = useAuth();
  const employeeId = user?.employeeId ?? null;

  const [snapshot, setSnapshot] = useState<BoardSnapshot | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState<number>(0);
  const [tickNowMs, setTickNowMs] = useState<number>(() => Date.now());
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [hasOpenCheckIn, setHasOpenCheckIn] = useState<boolean>(false);
  const [isCheckingAttendance, setIsCheckingAttendance] = useState<boolean>(() =>
    Boolean(employeeId),
  );
  const [isMutating, setIsMutating] = useState<boolean>(false);
  const [documentHidden, setDocumentHidden] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'office' | 'list'>('office');

  // Avatar builder & desk detail modal state
  const [avatarModalOpen, setAvatarModalOpen] = useState<boolean>(false);
  const [selectedDeskId, setSelectedDeskId] = useState<string | null>(null);
  const [savedAvatar, setSavedAvatar] = useState<AvatarPreference>(FALLBACK_AVATAR);
  const [isSavingAvatar, setIsSavingAvatar] = useState<boolean>(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const versionRef = useRef<number | null>(null);

  const applySnapshot = useCallback((next: BoardSnapshot) => {
    const serverMs = Date.parse(next.serverNow);
    const localNow = Date.now();
    if (!Number.isNaN(serverMs)) {
      setClockOffsetMs(serverMs - localNow);
    }
    setTickNowMs(localNow);
    versionRef.current = next.version;
    setSnapshot(next);
  }, []);

  const refreshBoard = useCallback(async () => {
    try {
      const board = await fetchRemoteWorkspaceBoard();
      applySnapshot(board);
      setErrorMessage(null);
    } catch (err) {
      setErrorMessage(formatApiErrorMessage(err, 'Could not load Remote Workspace board.'));
    }
  }, [applySnapshot]);

  // Initial board + attendance check-in status load
  useEffect(() => {
    let cancelled = false;

    async function loadInitial() {
      setIsLoading(true);
      try {
        const board = await fetchRemoteWorkspaceBoard();
        if (!cancelled) {
          applySnapshot(board);
          setErrorMessage(null);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMessage(formatApiErrorMessage(err, 'Could not load Remote Workspace board.'));
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void loadInitial();

    if (employeeId) {
      fetchMyAttendanceBoard()
        .then((att) => {
          if (!cancelled) {
            setHasOpenCheckIn(Boolean(att.today.checkInAt && !att.today.checkOutAt));
          }
        })
        .catch(() => {
          if (!cancelled) {
            setHasOpenCheckIn(false);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setIsCheckingAttendance(false);
          }
        });
    }

    return () => {
      cancelled = true;
    };
  }, [applySnapshot, employeeId]);

  // Piggyback on the existing 30-second notification ping while mounted (zero extra polling!)
  useEffect(() => {
    return registerWorkspacePingSubscriber({
      getVersion: () => versionRef.current,
      onSnapshot: applySnapshot,
    });
  }, [applySnapshot]);

  // React to AttendanceQuickPopup check-in / check-out events
  useEffect(() => {
    const handleAttendanceEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ mode?: 'check-in' | 'check-out' }>).detail;
      if (detail?.mode === 'check-in') {
        setHasOpenCheckIn(true);
      } else if (detail?.mode === 'check-out') {
        setHasOpenCheckIn(false);
        void refreshBoard();
      }
    };
    window.addEventListener('ems:attendance-checked-in', handleAttendanceEvent);
    return () => window.removeEventListener('ems:attendance-checked-in', handleAttendanceEvent);
  }, [refreshBoard]);

  // Pause all SVG CSS animations while the browser tab is hidden (§10)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const syncVisibility = () => {
      setDocumentHidden(document.hidden);
    };
    syncVisibility();
    document.addEventListener('visibilitychange', syncVisibility);
    return () => document.removeEventListener('visibilitychange', syncVisibility);
  }, []);

  const correctedNowMs = tickNowMs + clockOffsetMs;

  // Single global minute-aligned ticker for BRB countdowns, sleeping checks, and note expiry (§10)
  useEffect(() => {
    if (!snapshot) return;
    const msIntoMinute = correctedNowMs % 60_000;
    const msUntilNextMinute = Math.max(1000, 60_000 - msIntoMinute + 150);

    const timerId = window.setTimeout(() => {
      setTickNowMs(Date.now());
    }, msUntilNextMinute);

    return () => window.clearTimeout(timerId);
  }, [snapshot, correctedNowMs]);

  // Single timeout for the earliest upcoming talk bubble expiry across the whole board (§10)
  useEffect(() => {
    if (!snapshot) return;
    const earliestTalkMs = getEarliestTalkExpiryMs(snapshot.desks, correctedNowMs);
    if (earliestTalkMs === null) return;

    const delayMs = Math.max(80, earliestTalkMs - correctedNowMs + 80);
    const timerId = window.setTimeout(() => {
      setTickNowMs(Date.now());
    }, delayMs);

    return () => window.clearTimeout(timerId);
  }, [snapshot, correctedNowMs]);

  const ownDesk = useMemo(() => {
    if (!snapshot || !employeeId) return null;
    return snapshot.desks.find((d) => d.employeeId === employeeId) ?? null;
  }, [snapshot, employeeId]);

  const ownVisualState = useMemo<VisualState | null>(() => {
    if (!ownDesk || !snapshot) return null;
    return deriveVisualState(ownDesk, snapshot.shift, correctedNowMs);
  }, [ownDesk, snapshot, correctedNowMs]);

  const ownActiveTalk = useMemo(
    () => (ownDesk ? getActiveTalkText(ownDesk, correctedNowMs) : null),
    [ownDesk, correctedNowMs],
  );

  const ownActiveNote = useMemo(
    () => (ownDesk ? getActiveNoteText(ownDesk, correctedNowMs) : null),
    [ownDesk, correctedNowMs],
  );

  const { roots: zoneRoots, unitPathByZoneId } = useMemo(() => {
    if (!snapshot) {
      return { roots: [] as ZoneTreeNode[], unitPathByZoneId: new Map<string, string>() };
    }
    return buildZoneTree(snapshot.zones, snapshot.desks);
  }, [snapshot]);

  const selectedDesk = useMemo(
    () => (selectedDeskId && snapshot ? snapshot.desks.find((d) => d.employeeId === selectedDeskId) ?? null : null),
    [selectedDeskId, snapshot],
  );

  const selectedDeskUnitPath = useMemo(() => {
    if (!selectedDesk?.orgUnitId) return 'General';
    return unitPathByZoneId.get(selectedDesk.orgUnitId) ?? 'General';
  }, [selectedDesk, unitPathByZoneId]);

  const selectedDeskState = selectedDesk && snapshot
    ? deriveVisualState(selectedDesk, snapshot.shift, correctedNowMs)
    : null;
  const selectedDeskSign =
    selectedDesk && selectedDeskState
      ? resolveSignText(selectedDeskState, selectedDesk, correctedNowMs).signText
      : undefined;
  const selectedDeskTalk = selectedDesk ? getActiveTalkText(selectedDesk, correctedNowMs) : null;
  const selectedDeskNote = selectedDesk ? getActiveNoteText(selectedDesk, correctedNowMs) : null;

  const applyDeskMutationResult = useCallback(
    (desk: RemoteDesk | null, version: number, removedEmployeeId?: string) => {
      versionRef.current = version;
      setSnapshot((prev) => {
        if (!prev) return prev;
        let nextDesks: RemoteDesk[];
        if (!desk) {
          const targetId = removedEmployeeId ?? employeeId;
          nextDesks = targetId
            ? prev.desks.filter((d) => d.employeeId !== targetId)
            : prev.desks;
        } else {
          const exists = prev.desks.some((d) => d.employeeId === desk.employeeId);
          nextDesks = exists
            ? prev.desks.map((d) => (d.employeeId === desk.employeeId ? desk : d))
            : [...prev.desks, desk];
        }
        return {
          ...prev,
          version,
          desks: nextDesks,
        };
      });
    },
    [employeeId],
  );

  const handleReserveDesk = useCallback(async () => {
    setIsMutating(true);
    setErrorMessage(null);
    try {
      const res = await reserveRemoteDesk();
      if (res.desk) {
        setSavedAvatar(res.desk.avatar);
        const zoneMissing =
          Boolean(res.desk.orgUnitId) &&
          !(snapshot?.zones.some((z) => z.id === res.desk!.orgUnitId) ?? false);
        applyDeskMutationResult(res.desk, res.version);
        if (zoneMissing) {
          await refreshBoard();
        }
      }
    } catch (err) {
      setErrorMessage(formatApiErrorMessage(err, 'Could not reserve a remote desk.'));
    } finally {
      setIsMutating(false);
    }
  }, [applyDeskMutationResult, refreshBoard, snapshot]);

  const handleReleaseDesk = useCallback(async () => {
    const previous = snapshot;
    setIsMutating(true);
    setErrorMessage(null);
    if (employeeId) {
      setSnapshot((prev) =>
        prev
          ? { ...prev, desks: prev.desks.filter((d) => d.employeeId !== employeeId) }
          : prev,
      );
    }
    try {
      const res = await releaseRemoteDesk();
      applyDeskMutationResult(null, res.version, employeeId ?? undefined);
    } catch (err) {
      if (previous) setSnapshot(previous);
      setErrorMessage(formatApiErrorMessage(err, 'Could not release your desk.'));
    } finally {
      setIsMutating(false);
    }
  }, [applyDeskMutationResult, snapshot, employeeId]);

  const handleSetStatus = useCallback(
    async (status: RemoteDeskStatus, brbMinutes?: number) => {
      if (!ownDesk) return;
      const previous = snapshot;
      setIsMutating(true);
      setErrorMessage(null);

      const optimisticNowIso = new Date(Date.now() + clockOffsetMs).toISOString();
      const optimisticBrbUntil =
        status === 'brb' && brbMinutes
          ? new Date(Date.now() + clockOffsetMs + brbMinutes * 60_000).toISOString()
          : null;

      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              desks: prev.desks.map((d) =>
                d.employeeId === ownDesk.employeeId
                  ? {
                      ...d,
                      status,
                      statusUpdatedAt: optimisticNowIso,
                      brbUntil: optimisticBrbUntil,
                    }
                  : d,
              ),
            }
          : prev,
      );

      try {
        const res = await updateRemoteDeskStatus(
          status === 'brb' ? { status, brbMinutes } : { status },
        );
        applyDeskMutationResult(res.desk, res.version);
        setTickNowMs(Date.now());
      } catch (err) {
        if (previous) setSnapshot(previous);
        setErrorMessage(formatApiErrorMessage(err, 'Could not update your desk status.'));
      } finally {
        setIsMutating(false);
      }
    },
    [applyDeskMutationResult, clockOffsetMs, ownDesk, snapshot],
  );

  const handleSaveTalk = useCallback(
    async (text: string, minutes: number) => {
      if (!ownDesk) return;
      const previous = snapshot;
      setIsMutating(true);
      setErrorMessage(null);

      const optimisticUntil = new Date(
        Date.now() + clockOffsetMs + minutes * 60_000,
      ).toISOString();

      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              desks: prev.desks.map((d) =>
                d.employeeId === ownDesk.employeeId
                  ? { ...d, talkText: text, talkUntil: optimisticUntil }
                  : d,
              ),
            }
          : prev,
      );

      try {
        const res = await putRemoteDeskTalk({ text, minutes });
        applyDeskMutationResult(res.desk, res.version);
        setTickNowMs(Date.now());
      } catch (err) {
        if (previous) setSnapshot(previous);
        setErrorMessage(formatApiErrorMessage(err, 'Could not post talk bubble.'));
      } finally {
        setIsMutating(false);
      }
    },
    [applyDeskMutationResult, clockOffsetMs, ownDesk, snapshot],
  );

  const handleClearTalk = useCallback(async () => {
    if (!ownDesk) return;
    const previous = snapshot;
    setIsMutating(true);
    setErrorMessage(null);

    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            desks: prev.desks.map((d) =>
              d.employeeId === ownDesk.employeeId
                ? { ...d, talkText: null, talkUntil: null }
                : d,
            ),
          }
        : prev,
    );

    try {
      const res = await clearRemoteDeskTalk();
      applyDeskMutationResult(res.desk, res.version);
    } catch (err) {
      if (previous) setSnapshot(previous);
      setErrorMessage(formatApiErrorMessage(err, 'Could not clear talk bubble.'));
    } finally {
      setIsMutating(false);
    }
  }, [applyDeskMutationResult, ownDesk, snapshot]);

  const handleSaveNote = useCallback(
    async (text: string, expiresIn: NoteExpiryOption) => {
      if (!ownDesk) return;
      const previous = snapshot;
      setIsMutating(true);
      setErrorMessage(null);

      setSnapshot((prev) =>
        prev
          ? {
              ...prev,
              desks: prev.desks.map((d) =>
                d.employeeId === ownDesk.employeeId ? { ...d, note: text } : d,
              ),
            }
          : prev,
      );

      try {
        const res = await putRemoteDeskNote({ text, expiresIn });
        applyDeskMutationResult(res.desk, res.version);
        setTickNowMs(Date.now());
      } catch (err) {
        if (previous) setSnapshot(previous);
        setErrorMessage(formatApiErrorMessage(err, 'Could not save desk note.'));
      } finally {
        setIsMutating(false);
      }
    },
    [applyDeskMutationResult, ownDesk, snapshot],
  );

  const handleClearNote = useCallback(async () => {
    if (!ownDesk) return;
    const previous = snapshot;
    setIsMutating(true);
    setErrorMessage(null);

    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            desks: prev.desks.map((d) =>
              d.employeeId === ownDesk.employeeId
                ? { ...d, note: null, noteExpiresAt: null }
                : d,
            ),
          }
        : prev,
    );

    try {
      const res = await clearRemoteDeskNote();
      applyDeskMutationResult(res.desk, res.version);
    } catch (err) {
      if (previous) setSnapshot(previous);
      setErrorMessage(formatApiErrorMessage(err, 'Could not remove desk note.'));
    } finally {
      setIsMutating(false);
    }
  }, [applyDeskMutationResult, ownDesk, snapshot]);

  const handleOpenAvatarBuilder = useCallback(async () => {
    setAvatarError(null);
    if (ownDesk) {
      setSavedAvatar(ownDesk.avatar);
      setAvatarModalOpen(true);
      return;
    }
    try {
      const pref = await fetchRemoteAvatar();
      setSavedAvatar(pref);
    } catch {
      // Keep fallback avatar if fetch fails
    } finally {
      setAvatarModalOpen(true);
    }
  }, [ownDesk]);

  const handleSaveAvatar = useCallback(
    async (pref: AvatarPreference) => {
      setIsSavingAvatar(true);
      setAvatarError(null);
      try {
        const res = await putRemoteAvatar(pref);
        setSavedAvatar(res.avatar);
        if (res.desk) {
          applyDeskMutationResult(res.desk, res.version);
        } else {
          versionRef.current = res.version;
        }
        setAvatarModalOpen(false);
      } catch (err) {
        setAvatarError(formatApiErrorMessage(err, 'Could not save avatar preferences.'));
      } finally {
        setIsSavingAvatar(false);
      }
    },
    [applyDeskMutationResult],
  );

  const renderDesksGrid = (desks: RemoteDesk[], unitPath: string) => {
    if (!snapshot || desks.length === 0) return null;

    if (viewMode === 'list') {
      return (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {desks.map((desk) => {
            const visualState = deriveVisualState(desk, snapshot.shift, correctedNowMs);
            const { signText } = resolveSignText(visualState, desk, correctedNowMs);
            const talkText = getActiveTalkText(desk, correctedNowMs);
            const noteText = getActiveNoteText(desk, correctedNowMs);
            const isOwn = desk.employeeId === user?.employeeId;

            return (
              <li key={desk.employeeId}>
                <button
                  type="button"
                  onClick={() => setSelectedDeskId(desk.employeeId)}
                  className={cn(
                    'w-full rounded-2xl border p-3.5 text-left transition-colors hover:border-[#2E8B57]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]',
                    isOwn
                      ? 'rw-office-list-card-own'
                      : 'rw-office-list-card',
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#F0F5F2]">
                        {desk.fullName}
                        {isOwn && (
                          <span className="ml-1.5 text-[11px] font-medium text-[#4CAF7D]">(You)</span>
                        )}
                      </p>
                      <p className="truncate text-xs text-[#A3B3AC]">{desk.designation}</p>
                    </div>
                    <span className="shrink-0 rounded-lg border border-[#23302B] bg-[#131A17] px-2 py-0.5 text-[11px] font-medium text-[#4CAF7D]">
                      {visualState === 'brb' && signText ? signText : LABELS[visualState]}
                    </span>
                  </div>
                  {talkText && (
                    <p className="mt-2 rounded-lg bg-[#131A17] px-2.5 py-1.5 text-xs text-[#F0F5F2]">
                      &ldquo;{talkText}&rdquo;
                    </p>
                  )}
                  {noteText && (
                    <p className="mt-1.5 text-xs text-[var(--color-warning)]">Note: {noteText}</p>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      );
    }

    return (
      <div className="grid grid-cols-1 gap-x-4 gap-y-6 pt-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {desks.map((desk, index) => {
          const visualState = deriveVisualState(desk, snapshot.shift, correctedNowMs);
          const { signText, brbMinutes } = resolveSignText(visualState, desk, correctedNowMs);
          const talkText = getActiveTalkText(desk, correctedNowMs);
          const noteText = getActiveNoteText(desk, correctedNowMs);

          return (
            <DeskCard
              key={desk.employeeId}
              desk={desk}
              visualState={visualState}
              unitPath={unitPath}
              signText={signText}
              brbMinutes={brbMinutes}
              talkText={talkText}
              noteText={noteText}
              animationDelaySec={computeAnimationDelaySec(desk.employeeId)}
              isOwnDesk={desk.employeeId === user?.employeeId}
              zIndex={index + 1}
              onSelect={setSelectedDeskId}
            />
          );
        })}
      </div>
    );
  };

  const renderZoneNode = (node: ZoneTreeNode, depth = 0) => {
    const unitPath = node.isGeneral ? 'General' : (unitPathByZoneId.get(node.id) ?? node.name);

    if (depth === 0) {
      return (
        <section
          key={node.id}
          aria-label={`${node.name} zone`}
          className="rw-office-zone min-w-0 rounded-3xl border p-4 sm:p-6"
        >
          <div className="rw-office-zone-divider mb-3 flex items-center justify-between gap-2 border-b pb-3">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
                <Building2 className="h-4 w-4" />
              </span>
              <h2 className="font-heading text-base font-semibold text-[#F0F5F2] sm:text-lg">
                {node.name}
              </h2>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full border border-[#23302B] bg-[#0B0F0E] px-2.5 py-0.5 text-xs font-medium text-[#A3B3AC]">
              <Users className="h-3 w-3 text-[#4CAF7D]" />
              {node.totalDeskCount}
            </span>
          </div>

          <div className="space-y-5">
            {node.desks.length > 0 && renderDesksGrid(node.desks, unitPath)}
            {node.children.length > 0 && (
              <div className="space-y-4">
                {node.children.map((child) => renderZoneNode(child, depth + 1))}
              </div>
            )}
          </div>
        </section>
      );
    }

    return (
      <div
        key={node.id}
        aria-label={`${node.name} sub-zone`}
        className="rw-office-subzone min-w-0 rounded-2xl border p-3.5 sm:p-4"
      >
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[#4CAF7D]">
            {node.name}
          </h3>
          <span className="text-[11px] text-[#6E8078]">
            {node.totalDeskCount} {node.totalDeskCount === 1 ? 'desk' : 'desks'}
          </span>
        </div>
        {node.desks.length > 0 && renderDesksGrid(node.desks, unitPath)}
        {node.children.length > 0 && (
          <div className="mt-3 space-y-3">
            {node.children.map((child) => renderZoneNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const totalDesks = snapshot?.desks.length ?? 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: EASE }}
      className="min-w-0 space-y-5"
    >
      {/* Page Header */}
      <header className="flex flex-col gap-4 border-b border-[#23302B] pb-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:pb-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D] sm:h-11 sm:w-11">
            <RemoteWorkIcon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-heading text-2xl font-bold tracking-[-0.02em] text-[#F0F5F2] md:text-3xl">
                Remote Workspace
              </h1>
              <span className="rounded-full border border-[#2E8B57]/40 bg-[#1F5C3A]/30 px-2.5 py-0.5 text-xs font-semibold text-[#4CAF7D]">
                {totalDesks} {totalDesks === 1 ? 'desk' : 'desks'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#A3B3AC]">
              Live work floor — grab a desk after check-in and share your status.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/board"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#23302B] bg-[#131A17] px-3 text-xs font-medium text-[#A3B3AC] transition-colors hover:border-[#2E8B57]/50 hover:text-[#F0F5F2]"
          >
            <Pin className="h-3.5 w-3.5 text-[#4CAF7D]" />
            <span>Public Board</span>
          </Link>

          <div
            role="group"
            aria-label="Layout mode"
            className="inline-flex rounded-xl border border-[#23302B] bg-[#131A17] p-0.5"
          >
            <button
              type="button"
              onClick={() => setViewMode('office')}
              aria-pressed={viewMode === 'office'}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors',
                viewMode === 'office'
                  ? 'bg-[#2E8B57] text-white'
                  : 'text-[#A3B3AC] hover:text-[#F0F5F2]',
              )}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Office</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors',
                viewMode === 'list'
                  ? 'bg-[#2E8B57] text-white'
                  : 'text-[#A3B3AC] hover:text-[#F0F5F2]',
              )}
            >
              <List className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">List</span>
            </button>
          </div>
        </div>
      </header>

      {/* Current User Controls Bar */}
      <WorkspaceControlsBar
        ownDesk={ownDesk}
        ownVisualState={ownVisualState}
        activeTalkText={ownActiveTalk}
        activeNoteText={ownActiveNote}
        hasOpenCheckIn={hasOpenCheckIn}
        isCheckingAttendance={isCheckingAttendance}
        hasEmployeeProfile={Boolean(user?.employeeId)}
        isMutating={isMutating}
        onReserveDesk={handleReserveDesk}
        onReleaseDesk={handleReleaseDesk}
        onSetStatus={handleSetStatus}
        onSaveTalk={handleSaveTalk}
        onClearTalk={handleClearTalk}
        onSaveNote={handleSaveNote}
        onClearNote={handleClearNote}
        onOpenAvatarBuilder={() => void handleOpenAvatarBuilder()}
      />

      {/* Inline error banner */}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-xs text-[var(--color-danger)]"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-[var(--color-danger)]" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Office Floor (isolated at z-0 so desks/tooltips stay cleanly beneath mobile dock & modals) */}
      <div className={cn('relative z-0 isolate space-y-5 overflow-x-clip', documentHidden && 'rw-paused')}>
        {isLoading ? (
          <div className="rw-office-zone flex min-h-[260px] items-center justify-center rounded-3xl border">
            <div className="flex items-center gap-2.5 text-sm text-[#A3B3AC]">
              <Loader2 className="h-4 w-4 animate-spin text-[#4CAF7D]" />
              <span>Loading Remote Workspace…</span>
            </div>
          </div>
        ) : zoneRoots.length === 0 ? (
          <div className="rw-office-zone flex min-h-[280px] flex-col items-center justify-center rounded-3xl border border-dashed px-6 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#2E8B57]/40 bg-[#1F5C3A]/30 text-[#4CAF7D]">
              <RemoteWorkIcon className="h-6 w-6" />
            </span>
            <h2 className="mt-4 font-heading text-lg font-semibold text-[#F0F5F2]">
              No one is in the office yet
            </h2>
            <p className="mt-1 max-w-md text-xs text-[#A3B3AC]">
              {hasOpenCheckIn
                ? 'Reserve a remote desk to take the first seat and let teammates know your status.'
                : 'Once teammates check in to EMS attendance and reserve a desk, their seats will appear here.'}
            </p>
            {Boolean(user?.employeeId) && hasOpenCheckIn && (
              <button
                type="button"
                disabled={isMutating}
                onClick={() => void handleReserveDesk()}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#2E8B57] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3CA36E] disabled:opacity-50"
              >
                {isMutating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Reserve remote desk</span>
              </button>
            )}
          </div>
        ) : (
          zoneRoots.map((root) => renderZoneNode(root, 0))
        )}
      </div>

      {/* Avatar Builder Modal */}
      <AvatarBuilderModal
        open={avatarModalOpen}
        initialPref={ownDesk?.avatar ?? savedAvatar}
        isSaving={isSavingAvatar}
        errorMessage={avatarError}
        onClose={() => setAvatarModalOpen(false)}
        onSave={handleSaveAvatar}
      />

      {/* Desk Detail Modal */}
      <DeskDetailModal
        open={Boolean(selectedDesk)}
        desk={selectedDesk}
        visualState={selectedDeskState}
        unitPath={selectedDeskUnitPath}
        signText={selectedDeskSign}
        talkText={selectedDeskTalk}
        noteText={selectedDeskNote}
        animationDelaySec={selectedDesk ? computeAnimationDelaySec(selectedDesk.employeeId) : 0}
        isOwnDesk={Boolean(selectedDesk && selectedDesk.employeeId === user?.employeeId)}
        onClose={() => setSelectedDeskId(null)}
      />
    </motion.div>
  );
}
