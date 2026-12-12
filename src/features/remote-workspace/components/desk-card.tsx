'use client';

import { memo, useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { DeskTile, resolveStickyPalette, type VisualState } from '@/components/remote-workspace-visuals';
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

  const stickyPalette = noteText?.trim()
    ? resolveStickyPalette(`${desk.displayName}:${noteText.trim()}`)
    : null;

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
        className="relative w-full min-w-0 cursor-pointer overflow-hidden rounded-2xl p-1 transition-transform duration-150 hover:scale-[1.01] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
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

      {/* Desktop Hover / Focus: zoomed readable sticky note only (when present) */}
      {popoverOpen && noteText && stickyPalette && (
        <motion.div
          role="tooltip"
          initial={{ opacity: 0, scale: 0.72, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          style={{
            backgroundColor: stickyPalette.bg,
            color: stickyPalette.ink,
            borderColor: stickyPalette.fold,
          }}
          className="pointer-events-none absolute top-2 left-1/2 z-50 hidden w-52 -translate-x-1/2 -rotate-2 overflow-hidden rounded-lg border shadow-[0_18px_36px_-10px_rgba(0,0,0,0.42)] md:block"
        >
          <div className="h-3 w-full" style={{ backgroundColor: stickyPalette.top }} aria-hidden="true" />
          <div className="px-3 pt-2 pb-3.5">
            <p
              style={{ color: stickyPalette.ink }}
              className="whitespace-pre-wrap break-words text-xs leading-snug font-medium"
            >
              {noteText}
            </p>
          </div>
          <span
            aria-hidden="true"
            className="absolute right-0 bottom-0 h-0 w-0 border-t-[14px] border-r-[14px] border-r-transparent"
            style={{ borderTopColor: stickyPalette.fold }}
          />
        </motion.div>
      )}
    </div>
  );
}

export const DeskCard = memo(DeskCardComponent);
DeskCard.displayName = 'DeskCard';
