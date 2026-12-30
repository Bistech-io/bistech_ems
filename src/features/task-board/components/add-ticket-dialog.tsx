'use client';

import { useState, type FormEvent } from 'react';
import { BangladeshDateInput } from '@/components/ui/bangladesh-date-input';
import {
  PRIORITIES,
  createTicket,
  type GraphTicket,
  type Person,
  type TaskGraph,
  type Ticket,
} from '../api';
import { newKey, type Named } from '../lib/model';
import type { RunAction } from './ticket-panel';
import { Modal } from './parts';

export interface AddTicketDialogProps {
  graph: TaskGraph;
  departments: Named[];
  people: Person[];
  initialProjectId?: string;
  run: RunAction;
  onClose: () => void;
}

export function AddTicketDialog(props: AddTicketDialogProps) {
  const { graph, departments, people, run, onClose } = props;
  // Whoever has a project, or one of its tickets, in scope can add to it.
  const projects = graph.projects.filter(
    (p) => p.canEdit || graph.tickets.some((t) => t.projectId === p.id && t.canEdit),
  );
  const [projectId, setProjectId] = useState(
    projects.find((p) => p.id === props.initialProjectId)?.id ?? projects[0]?.id ?? '',
  );
  const project = projects.find((p) => p.id === projectId);
  const [departmentId, setDepartmentId] = useState(project?.department.id ?? '');
  const [dueDate, setDueDate] = useState('');
  const [waits, setWaits] = useState<string[]>([]);
  const [blocks, setBlocks] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  // One key per dialog, so a second try cannot create the ticket twice.
  const [key] = useState(newKey);

  const pickProject = (id: string) => {
    setProjectId(id);
    setDepartmentId(projects.find((p) => p.id === id)?.department.id ?? '');
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const title = String(data.get('title')).trim();
    const assignee = String(data.get('assignee'));
    const description = String(data.get('description')).trim();
    setSaving(true);
    const ok = await run(
      () =>
        createTicket(
          {
            title,
            phaseId: String(data.get('phase')),
            departmentId,
            assigneeIds: assignee ? [assignee] : [],
            priority: data.get('priority') as Ticket['priority'],
            ...(dueDate ? { dueDate } : {}),
            ...(description ? { description } : {}),
            dependsOn: waits,
            blocks,
          },
          key,
        ),
      `${title} added`,
    );
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal label="Add ticket" onClose={onClose}>
      <form onSubmit={submit}>
        <h2>Add ticket</h2>
        <label>
          Title
          <input name="title" maxLength={150} required />
        </label>
        <div className="two">
          <label>
            Project
            <select value={projectId} onChange={(e) => pickProject(e.target.value)} required>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Phase
            <select name="phase" key={projectId} required>
              {project?.phases.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Department
            <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Assignee
            <select name="assignee">
              <option value="">Unassigned</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.fullName}
                </option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <select name="priority" defaultValue="medium">
              {PRIORITIES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label>
            Due date
            <BangladeshDateInput value={dueDate} onChange={setDueDate} />
          </label>
        </div>
        <label>
          Description (optional)
          <textarea name="description" rows={3} maxLength={4000} />
        </label>
        <TicketPicks
          legend="Waits for (must finish first)"
          tickets={graph.tickets}
          picked={waits}
          excluded={blocks}
          onChange={setWaits}
        />
        <TicketPicks
          legend="Blocks (cannot start until this is done)"
          tickets={graph.tickets.filter((t) => t.canEdit)}
          picked={blocks}
          excluded={waits}
          onChange={setBlocks}
        />
        <div className="btns">
          <button type="submit" className="btn main" disabled={saving || !project}>
            {saving ? 'Adding…' : 'Add to board'}
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}

function TicketPicks({
  legend,
  tickets,
  picked,
  excluded,
  onChange,
}: {
  legend: string;
  tickets: GraphTicket[];
  picked: string[];
  excluded: string[];
  onChange: (ids: string[]) => void;
}) {
  return (
    <fieldset>
      <legend className="note">{legend}</legend>
      <div className="pick">
        {tickets
          .filter((t) => !excluded.includes(t.id))
          .map((t) => (
            <div key={t.id}>
              <label className="chk">
                <input
                  type="checkbox"
                  checked={picked.includes(t.id)}
                  onChange={(e) =>
                    onChange(
                      e.target.checked ? [...picked, t.id] : picked.filter((id) => id !== t.id),
                    )
                  }
                />
                {t.ref ? `${t.ref} ` : ''}
                {t.title}
              </label>
            </div>
          ))}
      </div>
    </fieldset>
  );
}
