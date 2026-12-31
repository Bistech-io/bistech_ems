'use client';

import type { GraphProject, TaskGraph } from '../api';
import { plural } from '../lib/model';

export interface ProjectPanelProps {
  project: GraphProject;
  graph: TaskGraph;
  readOnly: boolean;
  onClose: () => void;
  onEditJson: () => void;
  onFinish: () => void;
}

export function ProjectPanel(props: ProjectPanelProps) {
  const { project, graph, readOnly } = props;
  const tickets = graph.tickets.filter((t) => t.projectId === project.id);
  const done = tickets.filter((t) => t.status === 'done').length;
  const open = tickets.length - done;
  const finished = tickets.length > 0 && open === 0;
  const hasPart = !readOnly && (project.canEdit || tickets.some((t) => t.canEdit));

  return (
    <aside className="side" aria-label="Project details">
      <div className="row">
        <span className="key">{project.key}</span>
        <button type="button" className="btn x" onClick={props.onClose}>
          Close
        </button>
      </div>
      <h2 style={{ marginTop: 10 }}>{project.name}</h2>
      <p className="note" style={{ marginTop: 4 }}>
        {project.department.name}, {done} of {tickets.length} tickets done
      </p>
      <section>
        {hasPart ? (
          <>
            <h3>Change tickets</h3>
            <p className="note">
              Copy the tickets as JSON, let your agent change them, then paste the answer back.
              {project.canEdit ? '' : ' You get only the tickets in your scope.'}
            </p>
            <div className="btns">
              <button type="button" className="btn" onClick={props.onEditJson}>
                Edit with JSON
              </button>
            </div>
          </>
        ) : (
          <p className="note">You can only view this project.</p>
        )}
      </section>
      {project.canEdit && (
        <section>
          <h3>Finish project</h3>
          <p className="note">
            {project.handedOverAt
              ? 'Handed over. It can now move to history.'
              : finished
                ? 'Every ticket is done. The project is ready to hand over.'
                : tickets.length === 0
                  ? 'This project has no tickets yet.'
                  : `${plural(open, 'ticket')} still open. Finish them to hand over the project.`}
          </p>
          <div className="btns">
            <button
              type="button"
              className={finished ? 'btn main' : 'btn'}
              disabled={!finished}
              onClick={props.onFinish}
            >
              {project.handedOverAt ? 'Move to history' : 'Hand over project'}
            </button>
          </div>
        </section>
      )}
      <section>
        <h3>Phases</h3>
        {project.phases.map((phase) => {
          const own = tickets.filter((t) => t.phaseId === phase.id);
          return (
            <div className="row" key={phase.id}>
              <span>{phase.name}</span>
              <span className="gap note">
                {own.filter((t) => t.status === 'done').length} of {own.length}
              </span>
            </div>
          );
        })}
      </section>
    </aside>
  );
}
