'use client';

import { useEffect } from 'react';
import {
  Building2,
  Clock,
  Keyboard,
  MessageCircle,
  StickyNote,
  UserCheck,
  X,
} from 'lucide-react';
import { DeskTile, LABELS, type VisualState } from '@/components/remote-workspace-visuals';
import { useBodyScrollLock } from '@/lib/ui/scroll-lock';
import { cn } from '@/lib/utils';
import type { RemoteDesk } from '../types';

export interface DeskDetailModalProps {
  open: boolean;
  desk: RemoteDesk | null;
  visualState: VisualState | null;
  unitPath: string;
  signText?: string;
  talkText: string | null;
  noteText: string | null;
  animationDelaySec: number;
  isOwnDesk: boolean;
  onClose: () => void;
}

const STATUS_BADGE_STYLES: Record<VisualState, string> = {
  active: 'border-[#2E8B57]/45 bg-[#1F5C3A]/40 text-[#4CAF7D]',
  brb: 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[var(--color-warning)]',
  in_call: 'border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[var(--color-info)]',
  prayer: 'border-[#2E8B57]/40 bg-[#1F5C3A]/30 text-[#A3B3AC]',
  lunch: 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[var(--color-warning)]',
  meeting: 'border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[var(--color-info)]',
  dnd: 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[var(--color-danger)]',
  sleeping: 'border-[#6E8078]/40 bg-[#1A2420] text-[#A3B3AC]',
};

function formatDeskTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function DeskDetailModal({
  open,
  desk,
  visualState,
  unitPath,
  signText,
  talkText,
  noteText,
  animationDelaySec,
  isOwnDesk,
  onClose,
}: DeskDetailModalProps) {
  const isVisible = Boolean(open && desk && visualState);
  useBodyScrollLock(isVisible);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open || !desk || !visualState) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${desk.fullName} desk details`}
      className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-black/70 p-3 backdrop-blur-xs sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-[#23302B] bg-[#131A17] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#23302B] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate font-heading text-base font-semibold text-[#F0F5F2] sm:text-lg">
                {desk.fullName}
              </h2>
              {isOwnDesk && (
                <span className="inline-flex items-center gap-1 rounded-lg border border-[#2E8B57]/50 bg-[#1F5C3A]/40 px-2 py-0.5 text-[11px] font-semibold text-[#4CAF7D]">
                  <UserCheck className="h-3 w-3" />
                  <span>You</span>
                </span>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-[#A3B3AC]">
              {desk.designation || 'Team Member'} · {unitPath || 'General'}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close desk details"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body: Large Animated Desk on top (mobile) / left (desktop), Full Written Info alongside */}
        <div className="grid flex-1 gap-4 overflow-y-auto overscroll-contain p-4 sm:gap-6 sm:p-6 md:grid-cols-[1.2fr_0.85fr] md:items-start">
          {/* Enlarged Live Animated Desk Canvas */}
          <div className="flex flex-col items-center justify-center rounded-2xl border border-[#23302B] bg-[#0B0F0E]/85 p-3 sm:p-5">
            <div className="w-full max-w-[310px] sm:max-w-[360px]">
              <DeskTile
                state={visualState}
                pref={desk.avatar}
                name={desk.displayName}
                designation={desk.designation}
                signText={signText}
                talkText={talkText}
                noteText={noteText}
                animationDelaySec={animationDelaySec}
                highlighted={isOwnDesk}
                className="h-auto w-full select-none"
              />
            </div>
          </div>

          {/* Written Information & Full Unclipped Notes */}
          <div className="space-y-3">
            {/* Status + Team Row */}
            <div className="rounded-2xl border border-[#23302B] bg-[#0B0F0E]/75 p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold',
                    STATUS_BADGE_STYLES[visualState],
                  )}
                >
                  <Keyboard className="h-3.5 w-3.5" />
                  <span>{LABELS[visualState]}</span>
                </span>
                {visualState === 'brb' && signText && (
                  <span className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-2.5 py-1 text-xs font-medium text-[var(--color-warning)]">
                    {signText}
                  </span>
                )}
              </div>

              <dl className="mt-3 space-y-1.5 text-xs text-[#A3B3AC]">
                <div className="flex items-center justify-between gap-2">
                  <dt className="inline-flex items-center gap-1.5 text-[#6E8078]">
                    <Building2 className="h-3.5 w-3.5" />
                    <span>Zone</span>
                  </dt>
                  <dd className="truncate font-medium text-[#F0F5F2]">{unitPath || 'General'}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="inline-flex items-center gap-1.5 text-[#6E8078]">
                    <Clock className="h-3.5 w-3.5" />
                    <span>At desk since</span>
                  </dt>
                  <dd className="font-medium text-[#F0F5F2]">
                    {formatDeskTimestamp(desk.reservedAt)}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Full Sticky Note in Writing */}
            <div className="rounded-2xl border border-[#F59E0B]/30 bg-[#0B0F0E]/75 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--color-warning)]">
                <StickyNote className="h-3.5 w-3.5" />
                <span>Desk note</span>
              </div>
              {noteText ? (
                <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#F0F5F2]">
                  {noteText}
                </p>
              ) : (
                <p className="mt-1.5 text-xs text-[#6E8078]">No note pinned on this desk.</p>
              )}
            </div>

            {/* Active Talk Message */}
            <div className="rounded-2xl border border-[#2E8B57]/30 bg-[#0B0F0E]/75 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#4CAF7D]">
                <MessageCircle className="h-3.5 w-3.5" />
                <span>Saying</span>
              </div>
              {talkText ? (
                <p className="mt-1.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#F0F5F2]">
                  &ldquo;{talkText}&rdquo;
                </p>
              ) : (
                <p className="mt-1.5 text-xs text-[#6E8078]">No active speech bubble.</p>
              )}
            </div>

            {/* Desk Props & Style Tags */}
            <div className="rounded-2xl border border-[#23302B] bg-[#0B0F0E]/75 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#6E8078]">
                Desk &amp; avatar details
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="rounded-lg border border-[#23302B] bg-[#131A17] px-2 py-0.5 text-[11px] text-[#A3B3AC]">
                  {LABELS[desk.avatar.dressStyle]}
                </span>
                {desk.avatar.headCovering !== 'none' && (
                  <span className="rounded-lg border border-[#23302B] bg-[#131A17] px-2 py-0.5 text-[11px] text-[#A3B3AC]">
                    {LABELS[desk.avatar.headCovering]}
                  </span>
                )}
                {desk.avatar.deskItems.length > 0 ? (
                  desk.avatar.deskItems.map((item) => (
                    <span
                      key={item}
                      className="rounded-lg border border-[#2E8B57]/35 bg-[#1F5C3A]/20 px-2 py-0.5 text-[11px] text-[#A3B3AC]"
                    >
                      {LABELS[item]}
                    </span>
                  ))
                ) : (
                  <span className="rounded-lg border border-[#23302B] bg-[#131A17] px-2 py-0.5 text-[11px] text-[#6E8078]">
                    Clean desk
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
