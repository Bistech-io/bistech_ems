'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import type { Ticket, TicketStatus } from '../api';
import { STATUS_LABELS } from '../lib/model';

const ICONS: Record<TicketStatus | 'lock', ReactNode> = {
  todo: <circle cx="8" cy="8" r="6" strokeDasharray="2.5 2.5" />,
  in_progress: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 2a6 6 0 0 1 0 12z" fill="currentColor" />
    </>
  ),
  in_review: (
    <>
      <circle cx="8" cy="8" r="6" />
      <circle cx="8" cy="8" r="2" fill="currentColor" />
    </>
  ),
  changes_requested: <path d="M3 6h7a3 3 0 0 1 0 7H7M6 3 3 6l3 3" />,
  done: (
    <>
      <circle cx="8" cy="8" r="6" />
      <path d="m5.3 8.2 1.9 1.9 3.6-4" />
    </>
  ),
  lock: (
    <>
      <rect x="3" y="7" width="10" height="7" rx="1.5" />
      <path d="M5 7V5a3 3 0 0 1 6 0v2" />
    </>
  ),
};

export function Icon({ name }: { name: TicketStatus | 'lock' }) {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      aria-hidden="true"
    >
      {ICONS[name]}
    </svg>
  );
}

export function StatusTag({ status, short }: { status: TicketStatus; short?: boolean }) {
  return (
    <span className={`st ${status}`}>
      <Icon name={status} />
      {short && status === 'changes_requested' ? 'Changes' : STATUS_LABELS[status]}
    </span>
  );
}

export function WaitsFor({ count }: { count: number }) {
  return (
    <span className="lock">
      <Icon name="lock" />
      Waits for {count}
    </span>
  );
}

export function Avatar({ name }: { name?: string }) {
  if (!name) return <span className="av none" />;
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className="av" aria-hidden="true">
      {initials}
    </span>
  );
}

export function People({
  assignees,
  short,
}: {
  assignees: Ticket['assignees'];
  short?: boolean;
}) {
  const first = assignees[0]?.fullName;
  const shown = first ? (short ? first.split(' ')[0] : first) : 'Unassigned';
  return (
    <>
      <Avatar name={first} />
      <span
        className={first ? 'nm' : 'nm no'}
        title={assignees.map((a) => a.fullName).join(', ') || 'Unassigned'}
      >
        {shown}
        {assignees.length > 1 ? ` +${assignees.length - 1}` : ''}
      </span>
    </>
  );
}

export function Modal({
  label,
  wide,
  onClose,
  children,
}: {
  label: string;
  wide?: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={wide ? 'wide' : undefined}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      {children}
    </dialog>
  );
}
