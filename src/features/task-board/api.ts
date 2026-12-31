import { z } from 'zod';
import { successEnvelopeSchema } from '@ems/contracts';
import { apiRequest } from '@/lib/api/client';

export const TICKET_STATUSES = [
  'todo',
  'in_progress',
  'in_review',
  'changes_requested',
  'done',
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export const PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;

const named = z.object({ id: z.string(), name: z.string() });
const statusSchema = z.enum(TICKET_STATUSES);
const prioritySchema = z.enum(PRIORITIES);

const ticketSchema = z.object({
  id: z.string(),
  ref: z.string().nullable(),
  title: z.string(),
  priority: prioritySchema,
  status: statusSchema,
  percentDone: z.number(),
  dueDate: z.string().nullable(),
  projectId: z.string().nullable(),
  phaseId: z.string().nullable(),
  department: named,
  assignees: z.array(z.object({ id: z.string(), employeeCode: z.string(), fullName: z.string() })),
  /** May read the description, checklist and comments: the whole department can. */
  canView: z.boolean().optional(),
  canEdit: z.boolean(),
});
export type Ticket = z.infer<typeof ticketSchema>;

const graphTicketSchema = ticketSchema.extend({
  position: z.object({ dx: z.number(), dy: z.number() }).nullable(),
});
export type GraphTicket = z.infer<typeof graphTicketSchema>;

const graphProjectSchema = z.object({
  id: z.string(),
  key: z.string(),
  name: z.string(),
  department: named,
  phases: z.array(named),
  handedOverAt: z.string().nullable(),
  canEdit: z.boolean(),
});
export type GraphProject = z.infer<typeof graphProjectSchema>;

export const graphSchema = z.object({
  projects: z.array(graphProjectSchema),
  tickets: z.array(graphTicketSchema),
  links: z.array(z.object({ blockerId: z.string(), blockedId: z.string() })),
});
export type TaskGraph = z.infer<typeof graphSchema>;

const ticketNameSchema = z.object({
  id: z.string(),
  ref: z.string().nullable(),
  title: z.string(),
});

const kanbanSchema = z.object({
  columns: z.array(
    z.object({
      status: statusSchema,
      total: z.number(),
      tickets: z.array(ticketSchema.extend({ waitingFor: z.array(ticketNameSchema) })),
    }),
  ),
});
export type Kanban = z.infer<typeof kanbanSchema>;
export type KanbanTicket = Kanban['columns'][number]['tickets'][number];

const finishedSchema = z
  .object({ id: z.string(), key: z.string(), name: z.string(), canHandOver: z.boolean() })
  .nullable();
export type FinishedProject = NonNullable<z.infer<typeof finishedSchema>>;

/** What only the ticket's department and the people with it in scope can read. */
const ticketDetailSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  priority: prioritySchema,
  dueDate: z.string().nullable(),
  creator: z.object({ id: z.string() }).nullish(),
  subTasks: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      status: z.enum(['PENDING', 'IN_PROGRESS', 'COMPLETED']),
    }),
  ),
});
export type TicketDetail = z.infer<typeof ticketDetailSchema>;

const projectSchema = z.object({
  id: z.string(),
  key: z.string(),
  name: z.string(),
  handover: z
    .object({ to: z.string().nullable(), note: z.string().nullable(), at: z.string() })
    .nullable(),
});

const personSchema = z.object({
  id: z.string(),
  employeeCode: z.string(),
  fullName: z.string(),
  department: named.nullable().optional(),
});
export type Person = z.infer<typeof personSchema>;

const fileTicketSchema = z.object({ ref: z.string(), title: z.string() });
const importResultSchema = z.object({
  projectId: z.string().nullable(),
  key: z.string(),
  name: z.string(),
  created: z.array(fileTicketSchema),
});
export type ImportResult = z.infer<typeof importResultSchema>;

const replaceResultSchema = z.object({
  projectId: z.string(),
  key: z.string(),
  name: z.string(),
  projectChanged: z.boolean(),
  projectChanges: z.array(z.string()),
  created: z.array(fileTicketSchema),
  changed: z.array(fileTicketSchema.extend({ fields: z.array(z.string()) })),
  deleted: z.array(fileTicketSchema),
  unlinked: z.array(z.object({ ref: z.string().nullable(), title: z.string() })),
  unchangedCount: z.number(),
  projectFinished: finishedSchema.optional(),
});
export type ReplaceResult = z.infer<typeof replaceResultSchema>;

const exportSchema = z.looseObject({
  project: z.looseObject({ key: z.string(), name: z.string() }),
  tickets: z.array(z.looseObject({ ref: z.string() })),
});
export type ProjectFile = z.infer<typeof exportSchema>;

const historyItemSchema = z.object({
  id: z.string(),
  key: z.string(),
  name: z.string(),
  department: named,
  handedOverTo: z.string(),
  handedOverAt: z.string(),
  closedAt: z.string(),
  closedBy: z.object({ id: z.string(), displayName: z.string() }),
  ticketCount: z.number(),
  doneCount: z.number(),
});
export type HistoryItem = z.infer<typeof historyItemSchema>;

const historyRecordSchema = historyItemSchema.extend({
  phases: z.array(z.string()),
  description: z.string().nullable().optional(),
  handoverNote: z.string().nullable().optional(),
  employees: z.record(z.string(), z.string()),
  tickets: z.array(
    z.object({
      ref: z.string().nullish(),
      title: z.string(),
      phase: z.union([z.string(), z.number()]).nullish(),
      status: z.string(),
      dueDate: z.string().nullish(),
      description: z.string().nullish(),
      people: z.array(z.object({ code: z.string(), status: z.string() })).optional(),
    }),
  ),
});
export type HistoryRecord = z.infer<typeof historyRecordSchema>;

async function send<T extends z.ZodTypeAny>(
  path: string,
  schema: T,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    headers?: Record<string, string>;
  } = {},
): Promise<z.infer<T>> {
  const res = await apiRequest(path, { ...options, schema: successEnvelopeSchema(schema) });
  return (res as { data: z.infer<T> }).data;
}

const done = z.unknown();

export const fetchGraph = () => send('/tasks/graph', graphSchema);

export function fetchKanban(filter: {
  departmentId?: string;
  projectId?: string;
  mine?: boolean;
}): Promise<Kanban> {
  const query = new URLSearchParams();
  if (filter.departmentId) query.set('departmentId', filter.departmentId);
  if (filter.projectId) query.set('projectId', filter.projectId);
  if (filter.mine) query.set('mine', 'true');
  const suffix = query.toString();
  return send(`/tasks/kanban${suffix ? `?${suffix}` : ''}`, kanbanSchema);
}

export const fetchTicket = (id: string) => send(`/tasks/${id}`, ticketDetailSchema);
export const fetchProjects = () => send('/projects', z.array(projectSchema));
export const fetchPeople = () => send('/tasks/assignees', z.array(personSchema));

export const moveTicket = (id: string, status: TicketStatus) =>
  send(
    `/tasks/${id}/status`,
    z.object({ waitingFor: z.array(ticketNameSchema), projectFinished: finishedSchema }),
    { method: 'PATCH', body: { status } },
  );

export const updateTicket = (
  id: string,
  changes: {
    title?: string;
    description?: string | null;
    priority?: Ticket['priority'];
    dueDate?: string | null;
  },
) => send(`/tasks/${id}`, done, { method: 'PATCH', body: changes });

export const deleteTicket = (id: string) => send(`/tasks/${id}`, done, { method: 'DELETE' });

export const assignPerson = (id: string, employeeId: string) =>
  send(`/tasks/${id}/assign`, done, { method: 'POST', body: { assigneeId: employeeId } });

export const removePerson = (id: string, employeeId: string) =>
  send(`/tasks/${id}/assignees/${employeeId}`, done, { method: 'DELETE' });

export const addLink = (blockerId: string, blockedId: string) =>
  send(`/tasks/${blockedId}/dependencies`, done, { method: 'POST', body: { blockerId } });

export const removeLink = (blockerId: string, blockedId: string) =>
  send(`/tasks/${blockedId}/dependencies/${blockerId}`, done, { method: 'DELETE' });

const commentSchema = z.object({
  id: z.string(),
  body: z.string(),
  createdAt: z.string(),
  author: z.object({ displayName: z.string().optional() }).nullish(),
});

/** The latest 50, oldest first. The server sends them newest first. */
export const fetchComments = async (id: string) =>
  (await send(`/tasks/${id}/comments?limit=50`, z.array(commentSchema))).reverse();

export const addComment = (id: string, body: string) =>
  send(`/tasks/${id}/comments`, done, { method: 'POST', body: { kind: 'comment', body } });

export const addStep = (id: string, title: string) =>
  send(`/tasks/${id}/sub-tasks`, done, { method: 'POST', body: { title } });

export const setStepStatus = (id: string, stepId: string, status: 'PENDING' | 'COMPLETED') =>
  send(`/tasks/${id}/sub-tasks/${stepId}`, done, { method: 'PATCH', body: { status } });

export type PositionChange = { taskId: string; offset: { dx: number; dy: number } | null };

/** The server takes at most 500 cards at a time. */
export async function savePositions(positions: PositionChange[]): Promise<void> {
  for (let i = 0; i < positions.length; i += 500) {
    await send('/tasks/graph/positions', done, {
      method: 'PUT',
      body: { positions: positions.slice(i, i + 500) },
    });
  }
}

export interface NewTicket {
  title: string;
  phaseId: string;
  departmentId: string;
  assigneeIds: string[];
  priority: Ticket['priority'];
  dueDate?: string;
  description?: string;
  dependsOn: string[];
  blocks: string[];
}

export const createTicket = ({ assigneeIds, ...ticket }: NewTicket, key: string) =>
  send('/tasks', z.object({ id: z.string(), ref: z.string().nullable() }), {
    method: 'POST',
    headers: { 'Idempotency-Key': key },
    body: {
      ...ticket,
      ...(assigneeIds.length > 0
        ? { assignmentType: 'individual', assigneeIds }
        : { assignmentType: 'unassigned' }),
    },
  });

export const fetchInstructions = (departmentId: string) =>
  send(
    `/projects/import-template?departmentId=${departmentId}`,
    z.object({ department: named, instructions: z.string() }),
  );

export const importProject = (file: unknown, options: { dryRun: boolean; key?: string }) =>
  send(`/projects/import?dryRun=${options.dryRun}`, importResultSchema, {
    method: 'POST',
    body: file,
    headers: options.key ? { 'Idempotency-Key': options.key } : undefined,
  });

export const exportProject = (id: string) => send(`/projects/${id}/export`, exportSchema);

export const replaceTickets = (
  id: string,
  file: unknown,
  options: { dryRun: boolean; force?: boolean },
) =>
  send(
    `/projects/${id}/tickets?dryRun=${options.dryRun}&force=${options.force ?? false}`,
    replaceResultSchema,
    { method: 'PUT', body: file },
  );

export const handOverProject = (id: string, handedOverTo: string, note: string) =>
  send(`/projects/${id}/handover`, done, {
    method: 'POST',
    body: { handedOverTo, ...(note ? { note } : {}) },
  });

export const moveProjectToHistory = (id: string) =>
  send(`/projects/${id}`, done, { method: 'DELETE' });

export async function fetchHistory(page: number, departmentId?: string) {
  const query = new URLSearchParams({ page: String(page), limit: '20' });
  if (departmentId) query.set('departmentId', departmentId);
  const res = await apiRequest(`/projects/history?${query}`, {
    schema: successEnvelopeSchema(z.array(historyItemSchema)),
  });
  return { items: res.data, totalPages: Number(res.meta?.totalPages ?? 1) };
}

export const fetchHistoryRecord = (id: string) =>
  send(`/projects/history/${id}`, historyRecordSchema);
