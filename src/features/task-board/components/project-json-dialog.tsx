'use client';

import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ApiError, formatApiErrorMessage } from '@/lib/api/errors';
import {
  exportProject,
  fetchInstructions,
  importProject,
  replaceTickets,
  type FinishedProject,
  type GraphProject,
  type ImportResult,
  type Person,
  type ReplaceResult,
} from '../api';
import { editInstructions, newKey, plural, readJson, type Named } from '../lib/model';
import { Modal } from './parts';

export interface ProjectJsonDialogProps {
  /** The project to change, or null to add a new one. */
  project: GraphProject | null;
  departments: Named[];
  initialDepartmentId?: string;
  people: Person[];
  onClose: () => void;
  onSaved: (projectId: string, message: string, finished: FinishedProject | null) => void;
}

type Preview =
  | { kind: 'new'; result: ImportResult }
  | { kind: 'edit'; result: ReplaceResult };

const TYPING_PAUSE_MS = 500;

export function ProjectJsonDialog(props: ProjectJsonDialogProps) {
  const { project, departments, people, onClose, onSaved } = props;
  const [departmentId, setDepartmentId] = useState(
    departments.find((d) => d.id === props.initialDepartmentId)?.id ?? departments[0]?.id ?? '',
  );
  const [text, setText] = useState('');
  const [checked, setChecked] = useState({ text: '', key: '' });
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<unknown>(null);
  const [copyLabel, setCopyLabel] = useState('');
  const outRef = useRef<HTMLTextAreaElement>(null);

  const source = useQuery({
    queryKey: ['task-json-source', project?.id ?? null, project ? null : departmentId],
    queryFn: async () => {
      if (!project) return (await fetchInstructions(departmentId)).instructions;
      const file = await exportProject(project.id);
      return editInstructions(
        file,
        departments.map((d) => d.name),
        people,
      );
    },
    enabled: Boolean(project || departmentId),
    staleTime: 0,
    gcTime: 0,
    // The text must not change under the user's hands. "Copy again" loads it anew.
    refetchOnReconnect: false,
    retry: false,
  });

  useEffect(() => {
    // A new key for every new text; the same key when the same text is sent twice.
    const timer = setTimeout(() => setChecked({ text: text.trim(), key: newKey() }), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);

  const parsed = checked.text ? readJson(checked.text) : null;
  const file = parsed && 'value' in parsed ? parsed.value : null;
  const preview = useQuery({
    queryKey: ['task-json-preview', project?.id ?? null, checked.key],
    queryFn: async (): Promise<Preview> =>
      project
        ? { kind: 'edit', result: await replaceTickets(project.id, file, { dryRun: true }) }
        : { kind: 'new', result: await importProject(file, { dryRun: true }) },
    enabled: Boolean(file),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });

  const waiting = text.trim() !== checked.text || (Boolean(file) && preview.isPending);
  const ready = !waiting && file ? preview.data : undefined;
  const edit = ready?.kind === 'edit' ? ready.result : null;
  const nothing =
    edit &&
    edit.created.length + edit.changed.length + edit.deleted.length + edit.projectChanges.length ===
      0;
  const stale =
    Boolean(edit?.projectChanged) ||
    (saveError instanceof ApiError && String(saveError.code) === 'PROJECT_CHANGED');
  const canSave =
    Boolean(ready) && !nothing && !saving && (!edit?.deleted.length || agreed);

  const change = (value: string) => {
    setText(value);
    setAgreed(false);
    setSaveError(null);
  };

  const copy = async () => {
    // Always copy the newest tickets, so the revision in the file is the current one.
    const fresh = project ? (await source.refetch()).data : source.data;
    if (!fresh) return;
    try {
      await navigator.clipboard.writeText(fresh);
      setCopyLabel('Copied');
    } catch {
      outRef.current?.select();
      setCopyLabel('Selected. Press Ctrl+C');
    }
  };

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    setSaveError(null);
    try {
      if (project) {
        const r = await replaceTickets(project.id, file, { dryRun: false, force: stale });
        const message = `${r.name} updated: ${r.created.length} new, ${r.changed.length} changed, ${r.deleted.length} deleted`;
        onSaved(project.id, message, r.projectFinished ?? null);
      } else {
        const r = await importProject(file, { dryRun: false, key: checked.key });
        const message = `${r.name} is ready with ${plural(r.created.length, 'ticket')}`;
        onSaved(r.projectId ?? '', message, null);
      }
    } catch (err) {
      setSaveError(err);
      setSaving(false);
    }
  };

  const problems =
    parsed && 'error' in parsed
      ? [parsed.error]
      : saveError
        ? problemsOf(saveError)
        : preview.error
          ? problemsOf(preview.error)
          : [];

  return (
    <Modal
      label={project ? `Change tickets in ${project.name}` : 'Add project'}
      wide
      onClose={onClose}
    >
      <div className="row">
        <h2>{project ? `Change tickets in ${project.name}` : 'Add project'}</h2>
        <button type="button" className="btn gap" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="note">
        {project
          ? 'The file you paste replaces these tickets. You see every change before anything is saved.'
          : 'Your agent turns the project into tickets. You paste its answer here.'}
      </p>
      {!project && (
        <label className="fld">
          Which department is this project for?
          <select
            value={departmentId}
            onChange={(e) => {
              setDepartmentId(e.target.value);
              setCopyLabel('');
            }}
          >
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="imp">
        <div>
          <h3 id="tb-json-out">
            {project ? '1. Copy the current tickets for your agent' : '1. Copy this for your agent'}
          </h3>
          <textarea
            ref={outRef}
            readOnly
            aria-labelledby="tb-json-out"
            value={
              source.isError
                ? formatApiErrorMessage(source.error)
                : (source.data ?? 'Loading…')
            }
          />
          <div className="btns">
            <button
              type="button"
              className="btn"
              disabled={!source.data || source.isFetching}
              onClick={() => void copy()}
            >
              {copyLabel || (project ? 'Copy tickets' : 'Copy instructions')}
            </button>
          </div>
        </div>
        <div>
          <h3 id="tb-json-in">2. Paste the agent&apos;s answer</h3>
          <textarea
            spellCheck={false}
            aria-labelledby="tb-json-in"
            value={text}
            onChange={(e) => change(e.target.value)}
          />
        </div>
      </div>

      <div className="res" aria-live="polite">
        {!text.trim() ? (
          <p className="note">
            {project
              ? 'The changes will be listed here.'
              : 'The project summary will be shown here.'}
          </p>
        ) : waiting ? (
          <p className="note">Checking…</p>
        ) : (
          <>
            {problems.length > 0 && (
              <>
                <h3 className="err">
                  {plural(problems.length, 'problem')} to fix. Nothing was saved.
                </h3>
                <ul>
                  {problems.slice(0, 20).map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
                {problems.length > 20 && (
                  <p className="note">And {problems.length - 20} more.</p>
                )}
              </>
            )}
            {ready?.kind === 'new' && (
              <>
                <h3 className="good">
                  Ready: {ready.result.name} ({ready.result.key})
                </h3>
                <p>{plural(ready.result.created.length, 'ticket')} will be created.</p>
              </>
            )}
            {edit && <Changes result={edit} stale={stale} nothing={Boolean(nothing)} />}
            {edit && edit.deleted.length > 0 && (
              <label className="chk">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                />
                Delete {plural(edit.deleted.length, 'ticket')}, including checklists and comments
              </label>
            )}
          </>
        )}
      </div>
      <div className="btns">
        <button
          type="button"
          className="btn main"
          disabled={!canSave}
          onClick={() => void save()}
        >
          {saving
            ? 'Saving…'
            : project
              ? stale
                ? 'Replace anyway'
                : 'Replace tickets'
              : 'Create project'}
        </button>
      </div>
    </Modal>
  );
}

function problemsOf(err: unknown): string[] {
  if (err instanceof ApiError && err.details.length > 0) {
    return err.details.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message));
  }
  return [formatApiErrorMessage(err)];
}

function Changes({
  result,
  stale,
  nothing,
}: {
  result: ReplaceResult;
  stale: boolean;
  nothing: boolean;
}) {
  const { created, changed, deleted, unlinked, projectChanges } = result;
  return (
    <>
      {stale && (
        <p className="err">
          This project changed after you copied it. Replacing now can overwrite newer work. To be
          safe, copy the tickets again.
        </p>
      )}
      <div className="nums">
        <div>
          <b>{created.length}</b>new
        </div>
        <div>
          <b>{changed.length}</b>changed
        </div>
        <div>
          <b className={deleted.length ? 'err' : undefined}>{deleted.length}</b>deleted
        </div>
      </div>
      {nothing && <p className="note">Nothing is different from the board.</p>}
      {projectChanges.length > 0 && <p>Project changes: {projectChanges.join(', ')}</p>}
      {deleted.length > 0 && (
        <>
          <h3 className="err">Will be deleted</h3>
          <ul>
            {deleted.map((t) => (
              <li key={t.ref}>
                {t.ref} {t.title}
              </li>
            ))}
          </ul>
        </>
      )}
      {unlinked.length > 0 && (
        <p className="note">
          These tickets will stop waiting for deleted ones:{' '}
          {unlinked.map((t) => t.ref ?? t.title).join(', ')}
        </p>
      )}
      {changed.length > 0 && (
        <>
          <h3>Changed</h3>
          <ul>
            {changed.map((t) => (
              <li key={t.ref}>
                {t.ref} {t.title}: {t.fields.join(', ')}
              </li>
            ))}
          </ul>
        </>
      )}
      {created.length > 0 && (
        <>
          <h3>New</h3>
          <ul>
            {created.map((t) => (
              <li key={t.ref}>
                {t.ref} {t.title}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
