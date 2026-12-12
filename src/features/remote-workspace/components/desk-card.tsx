'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { DeskTile, LABELS, type VisualState } from '@/components/remote-workspace-visuals';
import { cn } from '@/lib/utils';
import { buildDeskAriaLabel } from '../lib/workspace-logic';
import type { RemoteDesk } from '../types';

export interface DeskCardProps {
  desk: RemoteDesk;
  visualState: VisualState;
  unitPath: string;
  signText?: string;
  brbMinutes: number | null;
  talkText: string | null;
  noteText: string | null;
  animationDelaySec: number;
  isOwnDesk: boolean;
  zIndex?: number;
  onSelect?: (employeeId: string) => void;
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

function DeskCardComponent({
  desk,
  visualState,
  unitPath,
  signText,
  brbMinutes,
  talkText,
  noteText,
  animationDelaySec,
  isOwnDesk,
  zIndex = 1,
  onSelect,
}: DeskCardProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [isOffscreen, setIsOffscreen] = useState(false);
  const [popoverOpen, setPopoverOpen] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsOffscreen(!entry.isIntersecting);
        }
      },
      { rootMargin: '80px' },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const ariaLabel = buildDeskAriaLabel({
    desk,
    visualState,
    unitPath,
    brbMinutes,
    brbSignText: signText,
    talkText,
    noteText,
  });

  return (
    <div
      ref={containerRef}
      style={{ zIndex: popoverOpen ? 30 : Math.min(zIndex, 20) }}
      className={cn(
        'group relative min-w-0 outline-none',
        isOffscreen && 'rw-paused',
      )}
      onMouseEnter={() => setPopoverOpen(true)}
      onMouseLeave={() => setPopoverOpen(false)}
    >
      <div
        role="button"
        tabIndex={0}
        aria-label={ariaLabel}
        onClick={() => {
          setPopoverOpen(false);
          onSelect?.(desk.employeeId);
        }}
        onFocus={() => setPopoverOpen(true)}
        onBlur={() => setPopoverOpen(false)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            setPopoverOpen(false);
          } else if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setPopoverOpen(false);
            onSelect?.(desk.employeeId);
          }
        }}
        className={cn(
          'relative w-full min-w-0 cursor-pointer overflow-hidden rounded-2xl p-1 transition-transform duration-150 hover:scale-[1.01] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]',
          isOwnDesk && 'bg-[#1F5C3A]/10',
        )}
      >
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
          ariaLabel={ariaLabel}
          className="h-auto w-full select-none"
        />
      </div>

      {/* Desktop Hover / Focus Desk Popover */}
      {popoverOpen && (
        <div
          role="tooltip"
          className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 hidden w-64 -translate-x-1/2 rounded-2xl border border-[#23302B] bg-[#131A17]/95 p-3.5 text-left shadow-2xl backdrop-blur-md md:block"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#F0F5F2]">
                {desk.fullName}
              </p>
              {desk.designation && (
                <p className="truncate text-xs text-[#A3B3AC]">{desk.designation}</p>
              )}
              <p className="mt-0.5 truncate text-[11px] text-[#6E8078]">
                {unitPath || 'General'}
              </p>
            </div>
            {isOwnDesk && (
              <span className="shrink-0 rounded-lg border border-[#2E8B57]/50 bg-[#1F5C3A]/40 px-1.5 py-0.5 text-[10px] font-semibold text-[#4CAF7D]">
                You
              </span>
            )}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span
              className={cn(
                'inline-flex items-center rounded-lg border px-2 py-0.5 text-[11px] font-medium',
                STATUS_BADGE_STYLES[visualState],
              )}
            >
              {LABELS[visualState]}
            </span>
            {visualState === 'brb' && signText && (
              <span className="text-[11px] text-[#A3B3AC]">· {signText}</span>
            )}
          </div>

          {talkText && (
            <div className="mt-2.5 rounded-xl border border-[#23302B] bg-[#0B0F0E]/80 px-2.5 py-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#4CAF7D]">
                Saying
              </p>
              <p className="mt-0.5 text-xs text-[#F0F5F2] break-words">{talkText}</p>
            </div>
          )}

          {noteText && (
            <div className="mt-2 rounded-xl border border-[#23302B] bg-[#0B0F0E]/80 px-2.5 py-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-warning)]">
                Desk note
              </p>
              <p className="mt-0.5 text-xs text-[#F0F5F2] break-words">{noteText}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export const DeskCard = memo(DeskCardComponent);
DeskCard.displayName = 'DeskCard';
