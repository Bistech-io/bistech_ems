'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { formatApiErrorMessage } from '@/lib/api/errors';
import { GUEST_ROLE_NAME, can } from '@/lib/auth/permissions';
import { useAuth } from '@/providers/auth-provider';
import {
  addLink,
  moveTicket,
  removeLink,
  savePositions,
  type FinishedProject,
  type Kanban,
  type PositionChange,
  type TaskGraph,
  type Ticket,
  type TicketStatus,
} from '../api';
import { boardKeys, useDepartments, useGraph, useKanban, usePeople } from '../hooks';
import { wouldLoop } from '../lib/graph';
import type { BoardStyle } from '../lib/layout';
import {
  STATUS_LABELS,
  departmentsOf,
  filterIds,
  labelOf,
  toLayoutInput,
  type BoardFilter,
} from '../lib/model';
import '../task-board.css';
import { AddTicketDialog } from './add-ticket-dialog';
import { BoardCanvas, type Selection } from './board-canvas';
import { FinishDialog } from './finish-dialog';
import { HistoryView } from './history-view';
import { KanbanView } from './kanban-view';
import { ProjectJsonDialog } from './project-json-dialog';
import { ProjectPanel } from './project-panel';
import { TicketPanel, type RunAction } from './ticket-panel';

export type TaskBoardPage = 'board' | 'kanban' | 'history';

const PAGES: Array<{ id: TaskBoardPage; label: string; href: string }> = [
  { id: 'board', label: 'Board', href: '/tasks' },
  { id: 'kanban', label: 'Kanban', href: '/tasks/kanban' },
  { id: 'history', label: 'History', href: '/tasks/history' },
];

const STYLES: Array<{ id: BoardStyle; label: string }> = [
  { id: 'flow', label: 'Flow' },
  { id: 'compact', label: 'Compact' },
  { id: 'fill', label: 'Fill' },
];

const TOAST_MS = 6000;
const UNDO_STEPS = 30;

type Dialog =
  | { type: 'ticket' }
  | { type: 'new-project' }
  | { type: 'edit-project'; projectId: string }
  | { type: 'finish'; projectId: string }
  | null;

type UndoStep = () => Promise<unknown>;

export function TaskBoardApp({ page }: { page: TaskBoardPage }) {
  const { user, activeRole } = useAuth();
  const readOnly = activeRole === GUEST_ROLE_NAME;
  const client = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const [boardStyle, setBoardStyle] = useState<BoardStyle>('flow');
  const [mine, setMine] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState<{ text: string; undo: boolean } | null>(null);
  const [undoSteps, setUndoSteps] = useState<UndoStep[]>([]);
  const savingCards = useRef(0);

  const graphQuery = useGraph();
  // The server refuses every change from a guest, so do not offer any.
  const graph = useMemo<TaskGraph | undefined>(() => {
    const data = graphQuery.data;
    if (!data || !readOnly) return data;
    return {
      ...data,
      projects: data.projects.map((p) => ({ ...p, canEdit: false })),
      tickets: data.tickets.map((t) => ({ ...t, canView: false, canEdit: false })),
    };
  }, [graphQuery.data, readOnly]);

  const wanted = params.get('show') ?? 'all';
  const filter = useMemo<BoardFilter>(() => {
    if (!graph) return wanted;
    const { departmentId, projectId } = filterIds(wanted);
    const known = projectId
      ? graph.projects.some((p) => p.id === projectId)
      : departmentId
        ? departmentsOf(graph).some((d) => d.id === departmentId)
        : false;
    return known || (page === 'history' && departmentId) ? wanted : 'all';
  }, [graph, wanted, page]);

  const kanban = useKanban(filter, mine, page === 'kanban');
  const people = usePeople(!readOnly).data ?? [];
  const departments = useDepartments().data ?? [];

  const taskId = params.get('taskId');
  const projectId = params.get('projectId');
  const ticket = taskId ? graph?.tickets.find((t) => t.id === taskId) : undefined;
  const project = projectId ? graph?.projects.find((p) => p.id === projectId) : undefined;
  const selection: Selection = ticket
    ? { type: 'ticket', id: ticket.id }
    : project
      ? { type: 'project', id: project.id }
      : null;

  /** The filter and the open ticket live in the address, so a link shows the same thing. */
  const setAddress = useCallback(
    (changes: Record<string, string | null>) => {
      const next = new URLSearchParams(window.location.search);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      const query = next.toString();
      window.history.replaceState(null, '', query ? `${pathname}?${query}` : pathname);
    },
    [pathname],
  );
  const select = useCallback(
    (next: Selection) =>
      setAddress({
        taskId: next?.type === 'ticket' ? next.id : null,
        projectId: next?.type === 'project' ? next.id : null,
      }),
    [setAddress],
  );
  const openTicket = useCallback((id: string) => select({ type: 'ticket', id }), [select]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const say = (text: string, undo = false) => setToast({ text, undo });
  const refresh = () => client.invalidateQueries({ queryKey: boardKeys.all });
  const remember = (step: UndoStep) =>
    setUndoSteps((steps) => [...steps.slice(1 - UNDO_STEPS), step]);

  const run: RunAction = async (work, message) => {
    try {
      await work();
      if (message) say(message);
      return true;
    } catch (err) {
      say(formatApiErrorMessage(err));
      return false;
    } finally {
      void refresh();
    }
  };

  const undo = async () => {
    const step = undoSteps.at(-1);
    if (!step) return;
    setUndoSteps((steps) => steps.slice(0, -1));
    await run(step, 'Undone');
  };

  const patchGraph = (change: (graph: TaskGraph) => TaskGraph) => {
    void client.cancelQueries({ queryKey: boardKeys.graph });
    client.setQueryData<TaskGraph>(boardKeys.graph, (old) => old && change(old));
  };

  /** Shows the new places at once and saves them behind it. */
  const placeCards = async (changes: PositionChange[]) => {
    const offsets = new Map(changes.map((c) => [c.taskId, c.offset]));
    patchGraph((g) => ({
      ...g,
      tickets: g.tickets.map((t) =>
        offsets.has(t.id) ? { ...t, position: offsets.get(t.id) ?? null } : t,
      ),
    }));
    savingCards.current += 1;
    try {
      await savePositions(changes);
    } finally {
      savingCards.current -= 1;
    }
  };
  const moveCards = async (changes: PositionChange[], message?: string) => {
    const before = changes.map(({ taskId: id }) => ({
      taskId: id,
      offset: graph?.tickets.find((t) => t.id === id)?.position ?? null,
    }));
    try {
      await placeCards(changes);
      remember(() => placeCards(before));
      if (message) say(message, true);
    } catch (err) {
      say(formatApiErrorMessage(err));
    }
    // An answer read while another card is still being saved would move that card back.
    if (savingCards.current === 0) void client.invalidateQueries({ queryKey: boardKeys.graph });
  };
  const tidyUp = () => {
    if (!graph) return;
    const shown = new Set(toLayoutInput(graph, filter, boardStyle).tickets.map((t) => t.id));
    const moved = graph.tickets.filter((t) => shown.has(t.id) && t.position && t.canEdit);
    if (moved.length === 0) return say('Every card you can move is already in its place');
    void moveCards(
      moved.map((t) => ({ taskId: t.id, offset: null })),
      'Cards tidied up',
    );
  };

  const finished = (done: FinishedProject | null) => {
    if (!done) return;
    if (done.canHandOver) setDialog({ type: 'finish', projectId: done.id });
    else say(`All tickets in ${done.name} are done. The department head can hand it over.`);
  };

  const moveTo = async (moved: Ticket, status: TicketStatus) => {
    if (moved.status === status) return;
    const patch = <T extends Ticket>(t: T): T => ({
      ...t,
      status,
      percentDone: status === 'done' ? 100 : t.percentDone === 100 ? 0 : t.percentDone,
    });
    patchGraph((g) => ({
      ...g,
      tickets: g.tickets.map((t) => (t.id === moved.id ? patch(t) : t)),
    }));
    const boards = { queryKey: [...boardKeys.all, 'kanban'] };
    void client.cancelQueries(boards);
    client.setQueriesData<Kanban>(boards, (old) => old && moveInKanban(old, moved.id, patch));
    try {
      const result = await moveTicket(moved.id, status);
      // One status covers everyone on the ticket, so going back is exact only for one person.
      const canUndo = moved.assignees.length <= 1;
      if (canUndo) remember(() => moveTicket(moved.id, moved.status));
      const waits = result.waitingFor.map(labelOf).join(', ');
      say(
        `${labelOf(moved)} moved to ${STATUS_LABELS[status]}` +
          (waits && status !== 'todo' ? `. It still waits for ${waits}` : ''),
        canUndo,
      );
      finished(result.projectFinished);
    } catch (err) {
      say(formatApiErrorMessage(err));
    } finally {
      void refresh();
    }
  };

  const link = async (blockerId: string, blockedId: string) => {
    if (!graph || blockerId === blockedId) return;
    const blocker = graph.tickets.find((t) => t.id === blockerId);
    const blocked = graph.tickets.find((t) => t.id === blockedId);
    if (!blocker || !blocked) return;
    if (!blocked.canEdit) return say(`${labelOf(blocked)} is outside your scope`);
    if (graph.links.some((l) => l.blockerId === blockerId && l.blockedId === blockedId)) {
      return say('Those tickets are already linked');
    }
    if (wouldLoop(blockerId, blockedId, graph.links)) {
      return say('That link would make the tickets wait for each other');
    }
    if (await run(() => addLink(blockerId, blockedId))) {
      remember(() => removeLink(blockerId, blockedId));
      say(`${labelOf(blocked)} now waits for ${labelOf(blocker)}`, true);
    }
  };
  const unlink = async (blockerId: string, blockedId: string) => {
    const blocker = graph?.tickets.find((t) => t.id === blockerId);
    const blocked = graph?.tickets.find((t) => t.id === blockedId);
    if (!blocker || !blocked) return;
    if (!blocked.canEdit) return say(`${labelOf(blocked)} is outside your scope`);
    if (await run(() => removeLink(blockerId, blockedId))) {
      remember(() => addLink(blockerId, blockedId));
      say(`${labelOf(blocked)} no longer waits for ${labelOf(blocker)}`, true);
    }
  };

  const { departmentId: filterDepartment, projectId: filterProject } = filterIds(filter);
  const canCreate = !readOnly && can(user, 'project.create', 'own') && departments.length > 0;
  const ownDepartment = people.find((p) => p.id === user?.employeeId)?.department?.id;
  const canAddTicket =
    !readOnly &&
    Boolean(
      graph?.projects.some(
        (p) => p.canEdit || graph.tickets.some((t) => t.projectId === p.id && t.canEdit),
      ),
    );
  const places = useMemo(
    () =>
      new Map(
        graph?.projects.flatMap((p) => p.phases.map((f) => [f.id, `${p.name}, ${f.name}`] as const)),
      ),
    [graph],
  );
  const shown = useMemo(
    () =>
      graph?.tickets.filter(
        (t) =>
          (!filterDepartment || t.department.id === filterDepartment) &&
          (!filterProject || t.projectId === filterProject),
      ) ?? [],
    [graph, filterDepartment, filterProject],
  );
  const dialogProject =
    dialog && 'projectId' in dialog
      ? graph?.projects.find((p) => p.id === dialog.projectId)
      : undefined;
  const show = params.get('show');

  return (
    <div className="tb">
      <header className="bar-top">
        <h1>Task board</h1>
        <nav className="seg" aria-label="Task board pages">
          {PAGES.map((p) => (
            <Link
              key={p.id}
              href={`${p.href}${show ? `?show=${encodeURIComponent(show)}` : ''}`}
              aria-current={p.id === page ? 'page' : undefined}
            >
              {p.label}
            </Link>
          ))}
        </nav>
        {page === 'board' && (
          <div className="seg" role="group" aria-label="Card style">
            {STYLES.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={boardStyle === s.id}
                onClick={() => setBoardStyle(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
        <label className="inl">
          <span>Show</span>
          <select
            value={filter}
            onChange={(e) =>
              setAddress({ show: e.target.value === 'all' ? null : e.target.value })
            }
          >
            <option value="all">All departments</option>
            {graph && page !== 'history' && <FilterOptions graph={graph} />}
            {page === 'history' &&
              departments.map((d) => (
                <option key={d.id} value={`d:${d.id}`}>
                  {d.name}
                </option>
              ))}
          </select>
        </label>
        {page !== 'history' && graph && (
          <span className="note count">
            {shown.filter((t) => t.status === 'done').length} of {shown.length} tickets done
          </span>
        )}
      </header>

      {graph && page !== 'history' && ((taskId && !ticket) || (projectId && !taskId && !project)) && (
        <p className="row" role="alert">
          <span>
            This {taskId ? 'ticket' : 'project'} is no longer on the board. It may be deleted,
            cancelled or moved to history.
          </span>
          <button type="button" className="btn" onClick={() => select(null)}>
            OK
          </button>
        </p>
      )}

      <div className="stage">
        {page === 'history' ? (
          <HistoryView key={filterDepartment ?? 'all'} departmentId={filterDepartment} />
        ) : !graph ? (
          <div className="center" role="status">
            {graphQuery.isError ? (
              <>
                <h2>The board could not be loaded</h2>
                <p className="note">{formatApiErrorMessage(graphQuery.error)}</p>
                <button type="button" className="btn" onClick={() => void graphQuery.refetch()}>
                  Try again
                </button>
              </>
            ) : (
              <p className="note">Loading the board…</p>
            )}
          </div>
        ) : page === 'board' ? (
          <BoardCanvas
            // A new style or filter is a new drawing, so it also gets a new first view.
            key={`${boardStyle} ${filter}`}
            graph={graph}
            filter={filter}
            boardStyle={boardStyle}
            selection={selection}
            onSelect={select}
            onProjectButton={(id) => {
              const target = graph.projects.find((p) => p.id === id);
              const own = graph.tickets.filter((t) => t.projectId === id);
              const ready = own.length > 0 && own.every((t) => t.status === 'done');
              if (target?.canEdit && ready) setDialog({ type: 'finish', projectId: id });
              else select({ type: 'project', id });
            }}
            onMoveCard={(id, offset) => void moveCards([{ taskId: id, offset }])}
            onLink={(a, b) => void link(a, b)}
            onUnlink={(a, b) => void unlink(a, b)}
            onTidy={readOnly ? null : tidyUp}
            onUndo={() => void undo()}
            canUndo={undoSteps.length > 0}
            onAddTicket={canAddTicket ? () => setDialog({ type: 'ticket' }) : null}
            onAddProject={canCreate ? () => setDialog({ type: 'new-project' }) : null}
          />
        ) : kanban.data ? (
          <KanbanView
            kanban={kanban.data}
            mine={mine}
            onMine={setMine}
            places={places}
            readOnly={readOnly}
            onOpen={openTicket}
            onMove={(t, status) => void moveTo(t, status)}
          />
        ) : (
          <div className="center" role="status">
            <p className={kanban.isError ? 'err' : 'note'}>
              {kanban.isError ? formatApiErrorMessage(kanban.error) : 'Loading tickets…'}
            </p>
          </div>
        )}

        {page !== 'history' && graph && ticket && (
          <TicketPanel
            key={ticket.id}
            ticket={ticket}
            graph={graph}
            people={people}
            canDelete={!readOnly && Boolean(user?.roles.includes('super_admin'))}
            userId={user?.userId}
            isManager={can(user, 'task.manage', 'department')}
            run={run}
            onClose={() => select(null)}
            onOpen={openTicket}
            onOpenProject={(id) => select({ type: 'project', id })}
            onMove={(t, status) => void moveTo(t, status)}
            onLink={(a, b) => void link(a, b)}
            onUnlink={(a, b) => void unlink(a, b)}
          />
        )}
        {page !== 'history' && graph && !ticket && project && (
          <ProjectPanel
            project={project}
            graph={graph}
            readOnly={readOnly}
            onClose={() => select(null)}
            onEditJson={() => setDialog({ type: 'edit-project', projectId: project.id })}
            onFinish={() => setDialog({ type: 'finish', projectId: project.id })}
          />
        )}
      </div>

      {graph && dialog?.type === 'ticket' && (
        <AddTicketDialog
          graph={graph}
          departments={departments.length > 0 ? departments : departmentsOf(graph)}
          people={people}
          initialProjectId={project?.id ?? ticket?.projectId ?? filterProject}
          run={run}
          onClose={() => setDialog(null)}
        />
      )}
      {(dialog?.type === 'new-project' || (dialog?.type === 'edit-project' && dialogProject)) && (
        <ProjectJsonDialog
          project={dialogProject ?? null}
          departments={departments}
          initialDepartmentId={filterDepartment ?? ownDepartment}
          people={people}
          onClose={() => setDialog(null)}
          onSaved={(id, message, done) => {
            const created = dialog.type === 'new-project';
            setDialog(null);
            say(message);
            void refresh();
            // The filter accepts a project only once the board knows it, which refresh takes care of.
            setAddress({
              taskId: null,
              projectId: id || null,
              ...(created && id ? { show: `p:${id}` } : {}),
            });
            finished(done);
          }}
        />
      )}
      {dialog?.type === 'finish' && dialogProject && (
        <FinishDialog
          project={dialogProject}
          ticketCount={graph?.tickets.filter((t) => t.projectId === dialogProject.id).length ?? 0}
          run={run}
          onClose={() => setDialog(null)}
          onMoved={() => {
            setDialog(null);
            // Undo steps may point to tickets that no longer exist.
            setUndoSteps([]);
            router.push('/tasks/history');
          }}
        />
      )}

      <div role="status">
        {toast && (
          <Toast key={toast.text}>
            {toast.text}
            {toast.undo && undoSteps.length > 0 && (
              <button type="button" onClick={() => void undo()}>
                Undo
              </button>
            )}
          </Toast>
        )}
      </div>
    </div>
  );
}

/** A popover, because anything else would be hidden behind an open dialog. */
function Toast({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.showPopover?.(), []);
  return (
    <div ref={ref} className="toast" popover="manual">
      {children}
    </div>
  );
}

function FilterOptions({ graph }: { graph: TaskGraph }) {
  return departmentsOf(graph).map((d) => (
    <optgroup key={d.id} label={d.name}>
      <option value={`d:${d.id}`}>All of {d.name}</option>
      {graph.projects
        .filter((p) => p.department.id === d.id)
        .map((p) => (
          <option key={p.id} value={`p:${p.id}`}>
            {p.name}
          </option>
        ))}
    </optgroup>
  ));
}

function moveInKanban(
  board: Kanban,
  id: string,
  patch: <T extends Ticket>(ticket: T) => T,
): Kanban {
  const from = board.columns.find((c) => c.tickets.some((t) => t.id === id));
  const ticket = from?.tickets.find((t) => t.id === id);
  if (!from || !ticket) return board;
  const next = patch(ticket);
  if (next.status === from.status) return board;
  return {
    columns: board.columns.map((c) =>
      c === from
        ? { ...c, total: c.total - 1, tickets: c.tickets.filter((t) => t.id !== id) }
        : c.status === next.status
          ? { ...c, total: c.total + 1, tickets: [next, ...c.tickets] }
          : c,
    ),
  };
}
