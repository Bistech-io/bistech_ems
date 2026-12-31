'use client';

import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { BangladeshDateInput } from '@/components/ui/bangladesh-date-input';
import {
  PRIORITIES,
  TICKET_STATUSES,
  addComment,
  addStep,
  assignPerson,
  deleteTicket,
  fetchComments,
  removePerson,
  setStepStatus,
  updateTicket,
  type GraphTicket,
  type Person,
  type TaskGraph,
  type TicketDetail,
  type TicketStatus,
} from '../api';
import { boardKeys, useTicketDetail } from '../hooks';
import { wouldLoop } from '../lib/graph';
import { STATUS_LABELS, formatDate, labelOf } from '../lib/model';
import { Avatar, Icon, StatusTag } from './parts';

/** Runs a change, reports problems and refreshes the board. Resolves to false when it failed. */
export type RunAction = (work: () => Promise<unknown>, message?: string) => Promise<boolean>;

export interface TicketPanelProps {
  ticket: GraphTicket;
  graph: TaskGraph;
  people: Person[];
  canDelete: boolean;
  userId?: string;
  /** May change the details of every ticket in scope, also without having created it. */
  isManager: boolean;
  run: RunAction;
  onClose: () => void;
  onOpen: (id: string) => void;
  onOpenProject: (id: string) => void;
  onMove: (ticket: GraphTicket, status: TicketStatus) => void;
  onLink: (blockerId: string, blockedId: string) => void;
  onUnlink: (blockerId: string, blockedId: string) => void;
}

export function TicketPanel(props: TicketPanelProps) {
  const { ticket, graph, people, run, onLink, onUnlink } = props;
  const mine = ticket.canEdit;
  const visible = mine || Boolean(ticket.canView);
  const detail = useTicketDetail(ticket.id, visible);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const project = graph.projects.find((p) => p.id === ticket.projectId);
  const phase = project?.phases.find((p) => p.id === ticket.phaseId);
  const mayEditDetails =
    props.isManager || project?.canEdit || detail.data?.creator?.id === props.userId;
  const byId = new Map(graph.tickets.map((t) => [t.id, t]));
  const related = (ids: string[]) => ids.flatMap((id) => byId.get(id) ?? []);
  const waitsFor = related(
    graph.links.filter((l) => l.blockedId === ticket.id).map((l) => l.blockerId),
  );
  const blocks = related(
    graph.links.filter((l) => l.blockerId === ticket.id).map((l) => l.blockedId),
  );
  const free = people.filter((p) => !ticket.assignees.some((a) => a.id === p.id));

  return (
    <aside className="side" aria-label="Ticket details">
      <div className="row">
        <span className="key">{ticket.ref}</span>
        <StatusTag status={ticket.status} />
        <button type="button" className="btn x" onClick={props.onClose}>
          Close
        </button>
      </div>
      <h2 style={{ marginTop: 10, overflowWrap: 'anywhere' }}>{ticket.title}</h2>
      {project && (
        <p style={{ marginTop: 8 }}>
          <button type="button" className="lnk" onClick={() => props.onOpenProject(project.id)}>
            {project.name}
          </button>
          {phase ? `, ${phase.name} phase` : ''}
        </p>
      )}
      <p className="note" style={{ marginTop: 4 }}>
        {ticket.department.name}, {ticket.priority} priority,{' '}
        {ticket.dueDate ? `due ${formatDate(ticket.dueDate)}` : 'no due date'}
      </p>

      {visible ? (
        <>
          {detail.isPending && <p className="note">Loading details…</p>}
          {detail.isError && <p className="err">The details could not be loaded.</p>}
          {detail.data?.description && (
            <p style={{ marginTop: 10, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {detail.data.description}
            </p>
          )}
          {!mine && (
            <p className="note" style={{ marginTop: 10 }}>
              You can read this ticket. Only the people on it, its creator and the department head
              can change it.
            </p>
          )}
          {mine && detail.data && mayEditDetails && <EditDetails key={ticket.id} detail={detail.data} run={run} />}

          {mine && (
            <section>
              <h3>Move to</h3>
              <div className="btns">
                {TICKET_STATUSES.filter((s) => s !== ticket.status).map((s) => (
                  <button
                    type="button"
                    key={s}
                    className="btn"
                    onClick={() => props.onMove(ticket, s)}
                  >
                    {STATUS_LABELS[s]}
                  </button>
                ))}
              </div>
            </section>
          )}

          <section>
            <h3>Assigned to</h3>
            {ticket.assignees.map((a) => (
              <div className="asg" key={a.id}>
                <Avatar name={a.fullName} />
                <span>{a.fullName}</span>
                {mine && (
                  <button
                    type="button"
                    className="btn"
                    aria-label={`Remove ${a.fullName}`}
                    onClick={() =>
                      void run(() => removePerson(ticket.id, a.id), `${a.fullName} removed`)
                    }
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            {ticket.assignees.length === 0 && <span className="note">Nobody yet</span>}
            {mine && (
              <select
                aria-label="Assign an employee"
                value=""
                onChange={(e) => {
                  const person = people.find((p) => p.id === e.target.value);
                  if (person) {
                    void run(
                      () => assignPerson(ticket.id, person.id),
                      `${labelOf(ticket)} assigned to ${person.fullName}`,
                    );
                  }
                }}
              >
                <option value="">Assign an employee</option>
                {free.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName}
                  </option>
                ))}
              </select>
            )}
          </section>

          {detail.data && <Checklist detail={detail.data} readOnly={!mine} run={run} />}
        </>
      ) : (
        <section>
          <p className="note">
            This ticket belongs to another department. You can see its title, status, people, date
            and links, but not its description, checklist or comments.
          </p>
        </section>
      )}

      <section>
        <h3>Waits for</h3>
        {waitsFor.map((t) => (
          <RelatedTicket
            key={t.id}
            ticket={t}
            onOpen={props.onOpen}
            onRemove={mine ? () => onUnlink(t.id, ticket.id) : null}
          />
        ))}
        {waitsFor.length === 0 && (
          <span className="note">Nothing. It can start any time.</span>
        )}
        {mine && (
          <LinkPicker
            label="Add a ticket to wait for"
            options={graph.tickets.filter(
              (t) =>
                !waitsFor.includes(t) && !wouldLoop(t.id, ticket.id, graph.links),
            )}
            onPick={(id) => onLink(id, ticket.id)}
          />
        )}
      </section>
      <section>
        <h3>Blocks</h3>
        {blocks.map((t) => (
          <RelatedTicket
            key={t.id}
            ticket={t}
            onOpen={props.onOpen}
            onRemove={t.canEdit ? () => onUnlink(ticket.id, t.id) : null}
          />
        ))}
        {blocks.length === 0 && <span className="note">Nothing waits for this.</span>}
        {mine && (
          <LinkPicker
            label="Add a ticket that waits for this"
            options={graph.tickets.filter(
              (t) =>
                t.canEdit && !blocks.includes(t) && !wouldLoop(ticket.id, t.id, graph.links),
            )}
            onPick={(id) => onLink(ticket.id, id)}
          />
        )}
      </section>

      {visible && <Comments ticketId={ticket.id} readOnly={!mine} run={run} />}

      {props.canDelete && (
        <section>
          {confirmDelete ? (
            <>
              <p>Delete this ticket, its checklist and comments? This cannot be undone.</p>
              <div className="btns">
                <button
                  type="button"
                  className="btn danger"
                  onClick={() => {
                    // Close first, so the refresh does not ask for a ticket that is gone.
                    props.onClose();
                    void run(() => deleteTicket(ticket.id), `${labelOf(ticket)} deleted`);
                  }}
                >
                  Delete ticket
                </button>
                <button type="button" className="btn" onClick={() => setConfirmDelete(false)}>
                  Keep it
                </button>
              </div>
            </>
          ) : (
            <div className="btns">
              <button type="button" className="btn danger" onClick={() => setConfirmDelete(true)}>
                Delete ticket
              </button>
            </div>
          )}
        </section>
      )}
    </aside>
  );
}

function RelatedTicket({
  ticket,
  onOpen,
  onRemove,
}: {
  ticket: GraphTicket;
  onOpen: (id: string) => void;
  onRemove: (() => void) | null;
}) {
  return (
    <div className="row">
      <button type="button" className="link" onClick={() => onOpen(ticket.id)}>
        <span className={`st ${ticket.status}`}>
          <Icon name={ticket.status} />
        </span>
        <span className="t">{ticket.title}</span>
        <span className="key">{ticket.ref}</span>
      </button>
      {onRemove && (
        <button
          type="button"
          className="btn"
          aria-label={`Remove link with ${labelOf(ticket)}`}
          onClick={onRemove}
        >
          ×
        </button>
      )}
    </div>
  );
}

function LinkPicker({
  label,
  options,
  onPick,
}: {
  label: string;
  options: GraphTicket[];
  onPick: (id: string) => void;
}) {
  return (
    <select aria-label={label} value="" onChange={(e) => e.target.value && onPick(e.target.value)}>
      <option value="">{label}</option>
      {options.map((t) => (
        <option key={t.id} value={t.id}>
          {t.ref ? `${t.ref} ` : ''}
          {t.title}
        </option>
      ))}
    </select>
  );
}

function EditDetails({ detail, run }: { detail: TicketDetail; run: RunAction }) {
  const [open, setOpen] = useState(false);
  const [dueDate, setDueDate] = useState(detail.dueDate ?? '');
  if (!open) {
    return (
      <div className="btns" style={{ marginTop: 10 }}>
        <button
          type="button"
          className="btn"
          onClick={() => {
            setDueDate(detail.dueDate ?? '');
            setOpen(true);
          }}
        >
          Edit details
        </button>
      </div>
    );
  }
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const next = {
      title: String(data.get('title')).trim(),
      description: String(data.get('description')).trim() || null,
      priority: data.get('priority') as TicketDetail['priority'],
      dueDate: dueDate || null,
    };
    const changes = Object.fromEntries(
      Object.entries(next).filter(([key, value]) => detail[key as keyof typeof next] !== value),
    );
    if (Object.keys(changes).length === 0) return setOpen(false);
    if (await run(() => updateTicket(detail.id, changes), 'Ticket saved')) setOpen(false);
  };
  return (
    <form onSubmit={submit} style={{ marginTop: 12 }}>
      <label>
        Title
        <input name="title" defaultValue={detail.title} maxLength={150} required />
      </label>
      <label>
        Description
        <textarea
          name="description"
          rows={4}
          defaultValue={detail.description ?? ''}
          maxLength={4000}
        />
      </label>
      <label>
        Priority
        <select name="priority" defaultValue={detail.priority}>
          {PRIORITIES.map((p) => (
            <option key={p}>{p}</option>
          ))}
        </select>
      </label>
      <label>
        Due date
        <BangladeshDateInput value={dueDate} onChange={setDueDate} />
      </label>
      <div className="btns">
        <button type="submit" className="btn main">
          Save
        </button>
        <button type="button" className="btn" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function Checklist({
  detail,
  readOnly,
  run,
}: {
  detail: TicketDetail;
  readOnly: boolean;
  run: RunAction;
}) {
  const client = useQueryClient();
  if (readOnly && detail.subTasks.length === 0) return null;
  return (
    <section>
      <h3>Checklist</h3>
      {detail.subTasks.map((item) => (
        <label className="chk" key={item.id}>
          <input
            type="checkbox"
            checked={item.status === 'COMPLETED'}
            disabled={readOnly}
            onChange={(e) => {
              const status = e.target.checked ? ('COMPLETED' as const) : ('PENDING' as const);
              // Tick it at once. The refresh after the request puts it right if that failed.
              void client.cancelQueries({ queryKey: boardKeys.ticket(detail.id) });
              client.setQueryData<TicketDetail>(boardKeys.ticket(detail.id), {
                ...detail,
                subTasks: detail.subTasks.map((s) => (s.id === item.id ? { ...s, status } : s)),
              });
              void run(() => setStepStatus(detail.id, item.id, status));
            }}
          />
          {item.title}
        </label>
      ))}
      {!readOnly && (
        <form
          className="add-line"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const title = String(new FormData(form).get('step')).trim();
            if (title && (await run(() => addStep(detail.id, title)))) form.reset();
          }}
        >
          <input name="step" aria-label="New step" placeholder="Add a step" maxLength={150} />
          <button type="submit" className="btn">
            Add
          </button>
        </form>
      )}
    </section>
  );
}

function Comments({
  ticketId,
  readOnly,
  run,
}: {
  ticketId: string;
  readOnly: boolean;
  run: RunAction;
}) {
  const comments = useQuery({
    queryKey: [...boardKeys.ticket(ticketId), 'comments'],
    queryFn: () => fetchComments(ticketId),
    retry: false,
  });
  return (
    <section>
      <h3>Comments</h3>
      {comments.isError && <p className="err">The comments could not be loaded.</p>}
      {comments.data?.length === 0 && <span className="note">No comments yet</span>}
      {comments.data?.map((c) => (
        <div className="comment" key={c.id}>
          <b>{c.author?.displayName ?? 'Team member'}</b> <span className="note">{formatDate(c.createdAt)}</span>
          <p style={{ whiteSpace: 'pre-wrap' }}>{c.body}</p>
        </div>
      ))}
      {!readOnly && (
        <form
          className="add-line"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const body = String(new FormData(form).get('body')).trim();
            if (body && (await run(() => addComment(ticketId, body)))) {
              form.reset();
            }
          }}
        >
          <input
            name="body"
            aria-label="New comment"
            placeholder="Write a comment"
            maxLength={2000}
          />
          <button type="submit" className="btn">
            Send
          </button>
        </form>
      )}
    </section>
  );
}
