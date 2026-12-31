'use client';

import { useRef, useState } from 'react';
import { TICKET_STATUSES, type Kanban, type KanbanTicket, type TicketStatus } from '../api';
import { STATUS_LABELS, formatDate } from '../lib/model';
import { Icon, People, StatusTag, WaitsFor } from './parts';

export interface KanbanViewProps {
  kanban: Kanban;
  mine: boolean;
  onMine: (mine: boolean) => void;
  /** Project and phase names by phase id. */
  places: ReadonlyMap<string, string>;
  readOnly: boolean;
  onOpen: (id: string) => void;
  onMove: (ticket: KanbanTicket, status: TicketStatus) => void;
}

export function KanbanView(props: KanbanViewProps) {
  const { kanban, places, readOnly, onOpen, onMove } = props;
  const [over, setOver] = useState<TicketStatus | null>(null);
  const [dragged, setDragged] = useState<KanbanTicket | null>(null);
  const colsRef = useRef<HTMLDivElement>(null);
  const [current, setCurrent] = useState<TicketStatus>(TICKET_STATUSES[0]);
  const total = kanban.columns.reduce((sum, c) => sum + c.total, 0);

  /** On a phone the columns sit side by side and one fills the screen. */
  const showColumn = (index: number) => {
    const cols = colsRef.current;
    const column = cols?.children[index] as HTMLElement | undefined;
    if (cols && column) cols.scrollLeft = column.offsetLeft - cols.offsetLeft;
  };
  const trackColumn = () => {
    const cols = colsRef.current;
    if (!cols) return;
    const step = cols.scrollWidth / TICKET_STATUSES.length;
    const index = Math.min(TICKET_STATUSES.length - 1, Math.round(cols.scrollLeft / step));
    setCurrent(TICKET_STATUSES[index]);
  };

  return (
    <div className="view kanban">
      <div className="row">
        <h2>Tickets in your scope</h2>
        <span className="note">{total} in total</span>
        <label className="chk gap">
          <input
            type="checkbox"
            checked={props.mine}
            onChange={(e) => props.onMine(e.target.checked)}
          />
          Only mine
        </label>
      </div>
      <div className="jump" role="group" aria-label="Go to a column">
        {TICKET_STATUSES.map((status, index) => {
          const count = kanban.columns.find((c) => c.status === status)?.total ?? 0;
          return (
            <button
              key={status}
              type="button"
              className={status}
              aria-label={`${STATUS_LABELS[status]} ${count}`}
              aria-current={status === current ? 'true' : undefined}
              onClick={() => showColumn(index)}
            >
              <Icon name={status} />
              {status === current && (
                <span>{status === 'changes_requested' ? 'Changes' : STATUS_LABELS[status]}</span>
              )}{' '}
              <b>{count}</b>
            </button>
          );
        })}
      </div>
      <div className="cols" ref={colsRef} onScroll={trackColumn}>
        {TICKET_STATUSES.map((status) => {
          const column = kanban.columns.find((c) => c.status === status);
          const tickets = column?.tickets ?? [];
          return (
            <section
              key={status}
              className={over === status ? 'col over' : 'col'}
              aria-label={STATUS_LABELS[status]}
              onDragOver={(e) => {
                if (!dragged) return;
                e.preventDefault();
                setOver(status);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragged && dragged.status !== status) onMove(dragged, status);
                setDragged(null);
                setOver(null);
              }}
            >
              <h3>
                <StatusTag status={status} />
                <span className="key">{column?.total ?? 0}</span>
              </h3>
              {tickets.map((t) => (
                <article
                  key={t.id}
                  className={`kc ${t.status}`}
                  draggable={!readOnly && t.canEdit}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', t.id);
                    e.dataTransfer.effectAllowed = 'move';
                    setDragged(t);
                  }}
                  onDragEnd={() => {
                    setDragged(null);
                    setOver(null);
                  }}
                >
                  <div className="row">
                    <span className="key">{t.ref}</span>
                    <span className="gap" />
                    {t.waitingFor.length > 0 && t.status !== 'done' && (
                      <WaitsFor count={t.waitingFor.length} />
                    )}
                  </div>
                  <button type="button" className="t open" onClick={() => onOpen(t.id)}>
                    {t.title}
                  </button>
                  {t.percentDone > 0 && t.percentDone < 100 && (
                    <div className="bar" style={{ ['--p' as string]: `${t.percentDone}%` }} />
                  )}
                  <div className="row">
                    <People assignees={t.assignees} />
                  </div>
                  <div className="row note">
                    <span>{(t.phaseId && places.get(t.phaseId)) || t.department.name}</span>
                    <span className="gap" style={{ whiteSpace: 'nowrap' }}>
                      {formatDate(t.dueDate)}
                    </span>
                  </div>
                  {!readOnly && t.canEdit && (
                    <select
                      aria-label={`Move ${t.ref ?? t.title} to`}
                      value={t.status}
                      onChange={(e) => onMove(t, e.target.value as TicketStatus)}
                    >
                      {TICKET_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s === t.status ? STATUS_LABELS[s] : `Move to ${STATUS_LABELS[s]}`}
                        </option>
                      ))}
                    </select>
                  )}
                </article>
              ))}
              {tickets.length === 0 && <p className="note empty">No tickets here</p>}
              {column && column.total > tickets.length && (
                <p className="note">
                  Showing {tickets.length} of {column.total}. Filter by project to see the rest.
                </p>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
