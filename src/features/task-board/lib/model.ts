import type { GraphTicket, TaskGraph, Ticket, TicketStatus } from '../api';
import type { BoardStyle, LayoutInput } from './layout';

export const STATUS_LABELS: Record<TicketStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  in_review: 'In review',
  changes_requested: 'Changes requested',
  done: 'Done',
};

/** "all", "d:<department id>" or "p:<project id>", as kept in the address. */
export type BoardFilter = string;

export function filterIds(filter: BoardFilter): { departmentId?: string; projectId?: string } {
  if (filter.startsWith('d:')) return { departmentId: filter.slice(2) };
  if (filter.startsWith('p:')) return { projectId: filter.slice(2) };
  return {};
}

export interface Named {
  id: string;
  name: string;
}

export function departmentsOf(graph: TaskGraph): Named[] {
  const map = new Map<string, Named>();
  for (const { department } of [...graph.projects, ...graph.tickets]) {
    map.set(department.id, department);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/** Older tasks have no project. Each department shows them in a box of their own. */
export const looseProjectId = (departmentId: string) => `none:${departmentId}`;
export const isLoose = (projectId: string) => projectId.startsWith('none:');
const LOOSE_PHASE = 'none';

export function toLayoutInput(
  graph: TaskGraph,
  filter: BoardFilter,
  style: BoardStyle,
): LayoutInput {
  const { departmentId, projectId } = filterIds(filter);
  const tickets = graph.tickets.filter(
    (t) =>
      (!departmentId || t.department.id === departmentId) &&
      (!projectId || t.projectId === projectId),
  );
  const projects = graph.projects
    .filter((p) => !projectId || p.id === projectId)
    .map((p) => ({ id: p.id, departmentId: p.department.id, phases: p.phases }));
  const looseDepartments = new Set(
    tickets.filter((t) => !t.projectId || !t.phaseId).map((t) => t.department.id),
  );
  for (const id of looseDepartments) {
    projects.push({
      id: looseProjectId(id),
      departmentId: id,
      phases: [{ id: LOOSE_PHASE, name: 'Tasks' }],
    });
  }
  const blockers = new Map<string, string[]>();
  for (const l of graph.links) {
    blockers.set(l.blockedId, [...(blockers.get(l.blockedId) ?? []), l.blockerId]);
  }
  return {
    style,
    departments: departmentsOf(graph).filter((d) => !departmentId || d.id === departmentId),
    projects,
    tickets: tickets.map((t) => ({
      id: t.id,
      projectId: t.projectId && t.phaseId ? t.projectId : looseProjectId(t.department.id),
      phaseId: t.projectId && t.phaseId ? t.phaseId : LOOSE_PHASE,
      departmentId: t.department.id,
      done: t.status === 'done',
      waitsFor: blockers.get(t.id) ?? [],
    })),
    offsets: Object.fromEntries(
      tickets.flatMap((t) => (t.position ? [[t.id, t.position] as const] : [])),
    ),
  };
}

/** Open tickets that each ticket still waits for. */
export function openBlockers(graph: TaskGraph): Map<string, GraphTicket[]> {
  const byId = new Map(graph.tickets.map((t) => [t.id, t]));
  const map = new Map<string, GraphTicket[]>();
  for (const { blockerId, blockedId } of graph.links) {
    const blocker = byId.get(blockerId);
    if (blocker && blocker.status !== 'done') {
      map.set(blockedId, [...(map.get(blockedId) ?? []), blocker]);
    }
  }
  return map;
}

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const DATE_WITH_YEAR = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });

export function formatDate(value: string | null | undefined, format = DATE): string {
  if (!value) return 'No date';
  const date = new Date(value.length === 10 ? `${value}T00:00:00Z` : value);
  return Number.isNaN(date.getTime()) ? value : format.format(date);
}

/** History goes back more than a year, so its dates need the year. */
export const formatFullDate = (value: string) => formatDate(value, DATE_WITH_YEAR);

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const labelOf = (t: Pick<Ticket, 'ref' | 'title'>) => t.ref ?? t.title;

/** Finds the JSON in an agent's answer, also when it sits inside a text block. */
export function readJson(text: string): { value: unknown } | { error: string } {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end < start) return { error: 'There is no JSON in this text.' };
  try {
    return { value: JSON.parse(text.slice(start, end + 1)) };
  } catch (err) {
    return {
      error: `This is not valid JSON: ${err instanceof Error ? err.message : 'unknown error'}`,
    };
  }
}

/** The export plus the rules an agent needs to change it. */
export function editInstructions(
  file: unknown,
  departments: string[],
  people: Array<{ employeeCode: string; fullName: string }>,
): string {
  return `Here are the current tickets of a project. Make the change described at the end, then return the full JSON.

${JSON.stringify(file, null, 2)}

Rules:
- Return only the JSON. Add no other fields.
- Keep the ref of every existing ticket. Give new tickets a new ref: the project key, a dash and a number.
- Return every ticket, also the unchanged ones. A ticket you leave out is deleted.
- Keep project.key, project.department and project.revision as they are.
- phase: exactly one of project.phases.
- department: only when another department does that ticket. One of: ${departments.join(', ')}.
- assignees: employee codes, or [] if unknown. Never invent a code. People: ${people.map((p) => `${p.employeeCode} ${p.fullName}`).join(', ')}.
- status: todo, in_progress, in_review, changes_requested or done.
- priority: low, medium, high or urgent. dueDate: YYYY-MM-DD, or leave it out.
- dependsOn: refs that must be finished first. Never create a loop.

Change to make:
(write what should change here)`;
}

/** A UUID for the Idempotency-Key header. randomUUID is missing on plain http pages. */
export function newKey(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
}
