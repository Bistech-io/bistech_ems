'use client';

import { useState } from 'react';
import { handOverProject, moveProjectToHistory, type GraphProject } from '../api';
import { useProjects } from '../hooks';
import { plural } from '../lib/model';
import type { RunAction } from './ticket-panel';
import { Modal } from './parts';

export interface FinishDialogProps {
  project: GraphProject;
  ticketCount: number;
  run: RunAction;
  onClose: () => void;
  onMoved: () => void;
}

/** First the handover, then the move to history. */
export function FinishDialog({ project, ticketCount, run, onClose, onMoved }: FinishDialogProps) {
  const [saving, setSaving] = useState(false);
  const handedOver = Boolean(project.handedOverAt);
  const projects = useProjects(handedOver);
  const to = projects.data?.find((p) => p.id === project.id)?.handover?.to;
  const act = async (work: () => Promise<unknown>, message: string) => {
    setSaving(true);
    const ok = await run(work, message);
    setSaving(false);
    return ok;
  };

  if (!handedOver) {
    return (
      <Modal label={`Hand over ${project.name}`} onClose={onClose}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const receiver = String(data.get('to')).trim();
            const note = String(data.get('note')).trim();
            if (!receiver) return;
            void act(
              () => handOverProject(project.id, receiver, note),
              `${project.name} handed over to ${receiver}`,
            );
          }}
        >
          <h2>Hand over {project.name}?</h2>
          <p>
            All {plural(ticketCount, 'ticket')} {ticketCount === 1 ? 'is' : 'are'} done.
          </p>
          <label>
            Handed over to
            <input name="to" maxLength={120} required placeholder="Client or team name" />
          </label>
          <label>
            Note (optional)
            <input name="note" maxLength={500} />
          </label>
          <div className="btns">
            <button type="submit" className="btn main" disabled={saving}>
              Hand over
            </button>
            <button type="button" className="btn" onClick={onClose}>
              Not yet
            </button>
          </div>
        </form>
      </Modal>
    );
  }
  return (
    <Modal label={`Move ${project.name} to history`} onClose={onClose}>
      <h2>Move {project.name} to history?</h2>
      <p style={{ marginTop: 10 }}>
        {to ? `Handed over to ${to}. ` : ''}The project leaves the board and its{' '}
        {plural(ticketCount, 'ticket')} {ticketCount === 1 ? 'is' : 'are'} deleted. One compact
        record stays in History.
      </p>
      <p className="note" style={{ margin: '10px 0 16px' }}>
        This cannot be undone.
      </p>
      <div className="btns">
        <button
          type="button"
          className="btn main"
          disabled={saving}
          onClick={async () => {
            const moved = await act(
              () => moveProjectToHistory(project.id),
              `${project.name} moved to history`,
            );
            if (moved) onMoved();
          }}
        >
          Delete and keep in history
        </button>
        <button type="button" className="btn" onClick={onClose}>
          Keep on the board
        </button>
      </div>
    </Modal>
  );
}
