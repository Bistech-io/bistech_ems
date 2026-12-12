'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  CircleUserRound,
  Clock,
  Coffee,
  Keyboard,
  Loader2,
  LogOut,
  MessageCircle,
  Moon,
  Palette,
  PhoneCall,
  ShieldOff,
  StickyNote,
  Trash2,
  Utensils,
  Video,
  X,
} from 'lucide-react';
import { LABELS, type VisualState } from '@/components/remote-workspace-visuals';
import { cn } from '@/lib/utils';
import type { NoteExpiryOption, RemoteDesk, RemoteDeskStatus } from '../types';

export interface WorkspaceControlsBarProps {
  ownDesk: RemoteDesk | null;
  ownVisualState: VisualState | null;
  activeTalkText: string | null;
  activeNoteText: string | null;
  hasOpenCheckIn: boolean;
  isCheckingAttendance: boolean;
  hasEmployeeProfile: boolean;
  isMutating: boolean;
  onReserveDesk: () => Promise<void> | void;
  onReleaseDesk: () => Promise<void> | void;
  onSetStatus: (status: RemoteDeskStatus, brbMinutes?: number) => Promise<void> | void;
  onSaveTalk: (text: string, minutes: number) => Promise<void> | void;
  onClearTalk: () => Promise<void> | void;
  onSaveNote: (text: string, expiresIn: NoteExpiryOption) => Promise<void> | void;
  onClearNote: () => Promise<void> | void;
  onOpenAvatarBuilder: () => void;
}

const STATUS_OPTIONS: Array<{
  key: RemoteDeskStatus;
  label: string;
  icon: typeof Keyboard;
}> = [
  { key: 'active', label: 'Active', icon: Keyboard },
  { key: 'brb', label: 'Be right back', icon: Coffee },
  { key: 'in_call', label: 'In a call', icon: PhoneCall },
  { key: 'prayer', label: 'Prayer break', icon: Moon },
  { key: 'lunch', label: 'Lunch', icon: Utensils },
  { key: 'meeting', label: 'In a meeting', icon: Video },
  { key: 'dnd', label: 'DND', icon: ShieldOff },
];

const BRB_PRESETS = [5, 10, 15, 20, 30] as const;
const TALK_PRESETS = [1, 2, 5, 10, 15] as const;
const NOTE_EXPIRY_OPTIONS: Array<{ value: NoteExpiryOption; label: string }> = [
  { value: '1h', label: '1 hour' },
  { value: '4h', label: '4 hours' },
  { value: 'shift_end', label: 'End of shift' },
  { value: 'never', label: 'Keep until I delete it' },
];

type ActivePopover = 'none' | 'brb' | 'talk' | 'note';

export function WorkspaceControlsBar({
  ownDesk,
  ownVisualState,
  activeTalkText,
  activeNoteText,
  hasOpenCheckIn,
  isCheckingAttendance,
  hasEmployeeProfile,
  isMutating,
  onReserveDesk,
  onReleaseDesk,
  onSetStatus,
  onSaveTalk,
  onClearTalk,
  onSaveNote,
  onClearNote,
  onOpenAvatarBuilder,
}: WorkspaceControlsBarProps) {
  const [popover, setPopover] = useState<ActivePopover>('none');

  // BRB form state
  const [brbMinutes, setBrbMinutes] = useState<number>(10);
  const [brbCustom, setBrbCustom] = useState<string>('10');

  // Talk form state
  const [talkDraft, setTalkDraft] = useState<string>('');
  const [talkMinutes, setTalkMinutes] = useState<number>(5);
  const [talkCustom, setTalkCustom] = useState<string>('5');

  // Note form state
  const [noteDraft, setNoteDraft] = useState<string>('');
  const [noteExpiry, setNoteExpiry] = useState<NoteExpiryOption>('shift_end');

  // Horizontally sliding status tab strip state (mirrors TasksDashboard tab bar)
  const statusTrackRef = useRef<HTMLDivElement | null>(null);
  const statusButtonRefs = useRef<Partial<Record<RemoteDeskStatus, HTMLButtonElement | null>>>({});
  const [statusScrollEdges, setStatusScrollEdges] = useState<{ left: boolean; right: boolean }>({
    left: false,
    right: false,
  });

  const syncStatusScrollEdges = useCallback(() => {
    const el = statusTrackRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    const left = el.scrollLeft > 6;
    const right = maxScroll > 6 && el.scrollLeft < maxScroll - 6;
    setStatusScrollEdges((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right },
    );
  }, []);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => syncStatusScrollEdges());
    window.addEventListener('resize', syncStatusScrollEdges);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', syncStatusScrollEdges);
    };
  }, [syncStatusScrollEdges, ownDesk?.status]);

  const nudgeStatusScroll = useCallback((direction: 'left' | 'right') => {
    const el = statusTrackRef.current;
    if (!el) return;
    const delta = Math.max(150, Math.round(el.clientWidth * 0.65));
    if (typeof el.scrollBy === 'function') {
      el.scrollBy({ left: direction === 'left' ? -delta : delta, behavior: 'smooth' });
    } else {
      el.scrollLeft += direction === 'left' ? -delta : delta;
    }
  }, []);

  const openTalkEditor = () => {
    setTalkDraft(activeTalkText ?? '');
    setTalkMinutes(5);
    setTalkCustom('5');
    setPopover((prev) => (prev === 'talk' ? 'none' : 'talk'));
  };

  const openNoteEditor = () => {
    setNoteDraft(activeNoteText ?? '');
    setNoteExpiry('shift_end');
    setPopover((prev) => (prev === 'note' ? 'none' : 'note'));
  };

  const handleBrbSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = Number.parseInt(brbCustom, 10);
    const clamped = Number.isNaN(parsed) ? brbMinutes : Math.max(1, Math.min(60, parsed));
    await onSetStatus('brb', clamped);
    setPopover('none');
  };

  const handleTalkSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = talkDraft.replace(/[\r\n]+/g, ' ').trim();
    if (!clean || clean.length > 80) return;
    const parsed = Number.parseInt(talkCustom, 10);
    const clamped = Number.isNaN(parsed) ? talkMinutes : Math.max(1, Math.min(15, parsed));
    await onSaveTalk(clean, clamped);
    setPopover('none');
  };

  const handleNoteSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const clean = noteDraft.replace(/[\r\n]+/g, ' ').trim();
    if (!clean || clean.length > 100) return;
    await onSaveNote(clean, noteExpiry);
    setPopover('none');
  };

  if (!hasEmployeeProfile) {
    return (
      <div className="rounded-2xl border border-[#23302B] bg-[#131A17] px-4 py-3 text-xs text-[#A3B3AC]">
        Viewing office floor in observer mode (no employee profile linked to reserve a desk).
      </div>
    );
  }

  if (!ownDesk) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#23302B] bg-[#131A17] px-4 py-3.5">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={!hasOpenCheckIn || isCheckingAttendance || isMutating}
            onClick={() => void onReserveDesk()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2E8B57] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#3CA36E] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isMutating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Reserve remote desk</span>
          </button>

          {!isCheckingAttendance && !hasOpenCheckIn && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#A3B3AC]">
              <Clock className="h-3.5 w-3.5 text-[var(--color-warning)]" />
              <span>Check in to reserve a desk</span>
              <Link
                href="/attendance"
                className="font-medium text-[#4CAF7D] underline-offset-2 hover:underline"
              >
                Go to Attendance
              </Link>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenAvatarBuilder}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3.5 py-2 text-xs font-medium text-[#A3B3AC] transition-colors hover:border-[#2E8B57]/50 hover:text-[#F0F5F2]"
        >
          <Palette className="h-3.5 w-3.5 text-[#4CAF7D]" />
          <span>Customize Avatar</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3 rounded-2xl border border-[#23302B] bg-[#131A17] p-4">
      {ownVisualState === 'sleeping' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/20 px-3.5 py-2 text-xs text-[#F0F5F2]">
          <span>
            Your avatar drifted off after shift end. Pick any status below to wake up on your desk.
          </span>
          <button
            type="button"
            disabled={isMutating}
            onClick={() => void onSetStatus('active')}
            className="rounded-lg bg-[#2E8B57] px-3 py-1 text-xs font-semibold text-white hover:bg-[#3CA36E] disabled:opacity-50"
          >
            Wake up (Active)
          </button>
        </div>
      )}

      {/* Row 1: Live Status Badges + Single-Line Horizontal Action Tab Bar */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E8078]">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-2.5 py-1.5">
            <span className="h-2 w-2 rounded-full bg-[#4CAF7D]" aria-hidden="true" />
            <span>
              Current status:{' '}
              <strong className="font-semibold text-[#F0F5F2]">
                {ownVisualState ? LABELS[ownVisualState] : 'Active'}
              </strong>
            </span>
          </span>
          {activeTalkText && (
            <span className="max-w-full truncate rounded-xl border border-[#4CAF7D]/30 bg-[#1F5C3A]/20 px-2.5 py-1.5 text-[11px] text-[#A3B3AC]">
              Saying &ldquo;{activeTalkText}&rdquo;
            </span>
          )}
          {activeNoteText && (
            <span className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 px-2.5 py-1.5 text-[11px] font-medium text-[var(--color-warning)]">
              Note pinned on desk
            </span>
          )}
        </div>

        {/* One-liner Scrollable Action Tabs (Say something, Desk note, Avatar, Release desk) */}
        <div className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#23302B] bg-[#0B0F0E] lg:w-auto">
          <div className="tasks-tab-track flex w-full flex-nowrap items-center gap-1 overflow-x-auto scroll-smooth p-1 lg:w-auto">
            <button
              type="button"
              onClick={openTalkEditor}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-medium transition-colors',
                popover === 'talk' || activeTalkText
                  ? 'bg-[#1F5C3A]/55 text-[#4CAF7D]'
                  : 'text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2]',
              )}
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" />
              <span>Say something</span>
            </button>

            <button
              type="button"
              onClick={openNoteEditor}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-medium transition-colors',
                popover === 'note' || activeNoteText
                  ? 'bg-[#F59E0B]/20 text-[var(--color-warning)]'
                  : 'text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2]',
              )}
            >
              <StickyNote className="h-3.5 w-3.5 shrink-0" />
              <span>Desk note</span>
            </button>

            <button
              type="button"
              onClick={onOpenAvatarBuilder}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-medium text-[#A3B3AC] transition-colors hover:bg-[#1A2420] hover:text-[#F0F5F2]"
            >
              <CircleUserRound className="h-3.5 w-3.5 shrink-0 text-[#4CAF7D]" />
              <span>Avatar</span>
            </button>

            <button
              type="button"
              disabled={isMutating}
              onClick={() => {
                setPopover('none');
                void onReleaseDesk();
              }}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-medium text-[#A3B3AC] transition-colors hover:bg-[#EF4444]/15 hover:text-[var(--color-danger)] disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" />
              <span>Release desk</span>
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: Tasks-Dashboard-Style Sliding Filter Tab Bar for Desk Status */}
      <div className="relative w-full min-w-0 overflow-hidden rounded-2xl border border-[#23302B] bg-[#0B0F0E]">
        {statusScrollEdges.left && (
          <div className="tasks-tab-fade-left pointer-events-none absolute inset-y-0 left-0 z-20 flex w-9 items-center pl-1 md:hidden">
            <button
              type="button"
              aria-label="Scroll statuses left"
              onClick={() => nudgeStatusScroll('left')}
              className="pointer-events-auto flex h-6 w-6 items-center justify-center rounded-full border border-[#23302B] bg-[#1A2420]/90 text-[#A3B3AC] shadow-sm transition-colors hover:text-[#F0F5F2]"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {statusScrollEdges.right && (
          <div className="tasks-tab-fade-right pointer-events-none absolute inset-y-0 right-0 z-20 flex w-9 items-center justify-end pr-1 md:hidden">
            <button
              type="button"
              aria-label="Scroll statuses right"
              onClick={() => nudgeStatusScroll('right')}
              className="pointer-events-auto flex h-6 w-6 items-center justify-center rounded-full border border-[#23302B] bg-[#1A2420]/90 text-[#A3B3AC] shadow-sm transition-colors hover:text-[#F0F5F2]"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        <div
          ref={statusTrackRef}
          onScroll={syncStatusScrollEdges}
          role="group"
          aria-label="Set desk status"
          className="tasks-tab-track flex w-full snap-x snap-proximity flex-nowrap items-center gap-1 overflow-x-auto scroll-smooth p-1.5 md:p-1"
        >
          {STATUS_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const isCurrent = ownVisualState === opt.key;
            return (
              <button
                key={opt.key}
                ref={(el) => {
                  statusButtonRefs.current[opt.key] = el;
                }}
                type="button"
                disabled={isMutating}
                aria-pressed={isCurrent}
                onClick={() => {
                  statusButtonRefs.current[opt.key]?.scrollIntoView?.({
                    behavior: 'smooth',
                    inline: 'center',
                    block: 'nearest',
                  });
                  if (opt.key === 'brb') {
                    setPopover((prev) => (prev === 'brb' ? 'none' : 'brb'));
                  } else {
                    setPopover('none');
                    void onSetStatus(opt.key);
                  }
                }}
                className={cn(
                  'relative inline-flex flex-1 shrink-0 snap-center items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-medium transition-colors disabled:opacity-50',
                  isCurrent ? 'text-white' : 'text-[#A3B3AC] hover:text-[#F0F5F2]',
                )}
              >
                {isCurrent && (
                  <motion.span
                    layoutId="rw-status-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-xl border border-[#4CAF7D]/70 bg-[#2E8B57] shadow-sm"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1.5">
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{opt.label}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Inline Editor 1: BRB Duration Picker */}
      {popover === 'brb' && (
        <form
          onSubmit={(e) => void handleBrbSubmit(e)}
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#23302B] bg-[#0B0F0E]/85 p-3.5"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#F0F5F2]">Back in:</span>
            {BRB_PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => {
                  setBrbMinutes(mins);
                  setBrbCustom(String(mins));
                }}
                className={cn(
                  'rounded-lg border px-2.5 py-1 text-xs font-medium',
                  Number(brbCustom) === mins
                    ? 'border-[#4CAF7D] bg-[#1F5C3A]/40 text-[#F0F5F2]'
                    : 'border-[#23302B] bg-[#131A17] text-[#A3B3AC] hover:border-[#2E8B57]/50',
                )}
              >
                {mins} min
              </button>
            ))}
            <label className="flex items-center gap-1.5 text-xs text-[#A3B3AC]">
              <span>Custom:</span>
              <input
                type="number"
                min={1}
                max={60}
                value={brbCustom}
                onChange={(e) => setBrbCustom(e.target.value)}
                aria-label="Custom BRB minutes"
                className="w-16 rounded-lg border border-[#23302B] bg-[#131A17] px-2 py-1 text-xs text-[#F0F5F2] focus:border-[#4CAF7D] focus:outline-none"
              />
              <span>min</span>
            </label>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPopover('none')}
              className="rounded-lg border border-[#23302B] px-2.5 py-1 text-xs text-[#A3B3AC] hover:text-[#F0F5F2]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isMutating}
              className="rounded-lg bg-[#2E8B57] px-3 py-1 text-xs font-semibold text-white hover:bg-[#3CA36E] disabled:opacity-50"
            >
              Set BRB
            </button>
          </div>
        </form>
      )}

      {/* Inline Editor 2: Talk Bubble ("Say something") */}
      {popover === 'talk' && (
        <form
          onSubmit={(e) => void handleTalkSubmit(e)}
          className="space-y-3 rounded-2xl border border-[#23302B] bg-[#0B0F0E]/85 p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="rw-talk-input" className="text-xs font-semibold text-[#F0F5F2]">
              Say something to the office ({talkDraft.replace(/[\r\n]+/g, ' ').length}/80)
            </label>
            <button
              type="button"
              onClick={() => setPopover('none')}
              aria-label="Close talk editor"
              className="text-[#6E8078] hover:text-[#F0F5F2]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <input
            id="rw-talk-input"
            type="text"
            maxLength={80}
            value={talkDraft}
            onChange={(e) => setTalkDraft(e.target.value.replace(/[\r\n]+/g, ' '))}
            placeholder="e.g. Anyone free to review PR #142?"
            className="w-full rounded-xl border border-[#23302B] bg-[#131A17] px-3 py-2 text-xs text-[#F0F5F2] placeholder-[#6E8078] focus:border-[#4CAF7D] focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-[#A3B3AC]">Hide after:</span>
              {TALK_PRESETS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    setTalkMinutes(mins);
                    setTalkCustom(String(mins));
                  }}
                  className={cn(
                    'rounded-lg border px-2 py-1 text-xs font-medium',
                    Number(talkCustom) === mins
                      ? 'border-[#4CAF7D] bg-[#1F5C3A]/40 text-[#F0F5F2]'
                      : 'border-[#23302B] bg-[#131A17] text-[#A3B3AC]',
                  )}
                >
                  {mins}m
                </button>
              ))}
              <input
                type="number"
                min={1}
                max={15}
                value={talkCustom}
                onChange={(e) => setTalkCustom(e.target.value)}
                aria-label="Custom talk duration in minutes"
                className="w-14 rounded-lg border border-[#23302B] bg-[#131A17] px-2 py-1 text-xs text-[#F0F5F2] focus:border-[#4CAF7D] focus:outline-none"
              />
              <span className="text-[11px] text-[#6E8078]">min (max 15)</span>
            </div>

            <div className="flex items-center gap-2">
              {activeTalkText && (
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => {
                    setPopover('none');
                    void onClearTalk();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-2.5 py-1 text-xs text-[var(--color-danger)] hover:bg-[#EF4444]/20"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Clear</span>
                </button>
              )}
              <button
                type="submit"
                disabled={isMutating || !talkDraft.trim()}
                className="rounded-lg bg-[#2E8B57] px-3.5 py-1 text-xs font-semibold text-white hover:bg-[#3CA36E] disabled:opacity-50"
              >
                Say
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Inline Editor 3: Desk Note */}
      {popover === 'note' && (
        <form
          onSubmit={(e) => void handleNoteSubmit(e)}
          className="space-y-3 rounded-2xl border border-[#23302B] bg-[#0B0F0E]/85 p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="rw-note-input" className="text-xs font-semibold text-[#F0F5F2]">
              Sticky note on your desk ({noteDraft.replace(/[\r\n]+/g, ' ').length}/100)
            </label>
            <button
              type="button"
              onClick={() => setPopover('none')}
              aria-label="Close note editor"
              className="text-[#6E8078] hover:text-[#F0F5F2]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <input
            id="rw-note-input"
            type="text"
            maxLength={100}
            value={noteDraft}
            onChange={(e) => setNoteDraft(e.target.value.replace(/[\r\n]+/g, ' '))}
            placeholder="e.g. Deploying to staging, hold pushes to dev"
            className="w-full rounded-xl border border-[#23302B] bg-[#131A17] px-3 py-2 text-xs text-[#F0F5F2] placeholder-[#6E8078] focus:border-[#4CAF7D] focus:outline-none"
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-[#A3B3AC]">Auto-remove:</span>
              {NOTE_EXPIRY_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setNoteExpiry(opt.value)}
                  className={cn(
                    'rounded-lg border px-2.5 py-1 text-xs font-medium',
                    noteExpiry === opt.value
                      ? 'border-[#4CAF7D] bg-[#1F5C3A]/40 text-[#F0F5F2]'
                      : 'border-[#23302B] bg-[#131A17] text-[#A3B3AC]',
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {activeNoteText && (
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => {
                    setPopover('none');
                    void onClearNote();
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#EF4444]/35 bg-[#EF4444]/10 px-2.5 py-1 text-xs text-[var(--color-danger)] hover:bg-[#EF4444]/20"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Remove note</span>
                </button>
              )}
              <button
                type="submit"
                disabled={isMutating || !noteDraft.trim()}
                className="rounded-lg bg-[#2E8B57] px-3.5 py-1 text-xs font-semibold text-white hover:bg-[#3CA36E] disabled:opacity-50"
              >
                Save note
              </button>
            </div>
          </div>
        </form>
      )}

    </div>
  );
}
