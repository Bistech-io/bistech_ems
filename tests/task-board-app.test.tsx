import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TaskBoardApp, type TaskBoardPage } from '@/features/task-board/components/task-board-app';
import * as api from '@/features/task-board/api';
import { toLayoutInput } from '@/features/task-board/lib/model';
import * as employeesApi from '@/features/employees/api';
import * as apiClient from '@/lib/api/client';
import { ApiError } from '@/lib/api/errors';
import { QueryProvider } from '@/providers/query-provider';

const state = vi.hoisted(() => ({ role: 'super_admin', query: '' }));

vi.mock('next/navigation', () => ({
  usePathname: () => '/tasks',
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(state.query),
}));
vi.mock('@/providers/auth-provider', () => ({
  useAuth: () => ({
    user: {
      userId: 'u1',
      employeeId: 'e1',
      roles: [state.role],
      permissions: { 'project.create': 'org', 'task.board.org': 'org' },
    },
    activeRole: state.role,
  }),
}));

const department = { id: 'd1', name: 'Engineering' };
const ticket = (id: string, changes: Partial<api.GraphTicket> = {}): api.GraphTicket => ({
  id,
  ref: id.toUpperCase(),
  title: `Title ${id}`,
  priority: 'medium',
  status: 'todo',
  percentDone: 0,
  dueDate: null,
  projectId: 'p1',
  phaseId: 'f1',
  department,
  assignees: [],
  canEdit: true,
  position: null,
  ...changes,
});
const graph = (): api.TaskGraph => ({
  projects: [
    {
      id: 'p1',
      key: 'POR',
      name: 'Client portal',
      department,
      phases: [{ id: 'f1', name: 'Build' }],
      handedOverAt: null,
      canEdit: true,
    },
  ],
  tickets: [
    ticket('a-1', { status: 'in_progress', percentDone: 40 }),
    ticket('a-2'),
    ticket('loose', { ref: null, projectId: null, phaseId: null }),
  ],
  links: [{ blockerId: 'a-1', blockedId: 'a-2' }],
});
const kanban = (): api.Kanban => ({
  columns: api.TICKET_STATUSES.map((status) => {
    const tickets = graph()
      .tickets.filter((t) => t.status === status)
      .map((t) => ({ ...t, waitingFor: [] }));
    return { status, total: tickets.length, tickets };
  }),
});

const open = (page: TaskBoardPage) =>
  render(
    <QueryProvider>
      <TaskBoardApp page={page} />
    </QueryProvider>,
  );

beforeEach(() => {
  state.role = 'super_admin';
  state.query = '';
  // jsdom has neither of these.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private report: () => void) {}
      // A browser also reports the first size.
      observe() {
        this.report();
      }
      disconnect() {}
    },
  );
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
  vi.spyOn(api, 'fetchGraph').mockImplementation(async () => graph());
  vi.spyOn(api, 'fetchKanban').mockImplementation(async () => kanban());
  vi.spyOn(api, 'fetchPeople').mockResolvedValue([]);
  vi.spyOn(employeesApi, 'fetchDepartments').mockResolvedValue([department] as never);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('task board', () => {
  it('puts tickets without a project in a box of their own', () => {
    const input = toLayoutInput(graph(), 'all', 'flow');
    expect(input.tickets.map((t) => t.projectId)).toEqual(['p1', 'p1', 'none:d1']);
    expect(input.tickets[1].waitsFor).toEqual(['a-1']);
    expect(toLayoutInput(graph(), 'p:p1', 'flow').tickets).toHaveLength(2);
  });

  it('shows the cards, the links and what a ticket waits for', async () => {
    const { container } = open('board');
    expect(await screen.findByLabelText('A-1 Title a-1, In progress')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-link]')).toHaveLength(1);
    expect(screen.getByText('Waits for 1')).toBeInTheDocument();
  });

  it('offers the handover only when every department has finished its part', async () => {
    const data = graph();
    const marketing = { id: 'd2', name: 'Marketing' };
    data.tickets = [ticket('a-1', { status: 'done' }), ticket('a-2', { department: marketing })];
    vi.spyOn(api, 'fetchGraph').mockResolvedValue(data);
    open('board');
    const buttons = await screen.findAllByRole('button', { name: 'Open project Client portal' });
    expect(buttons.map((b) => b.textContent)).toEqual(['Open', 'Open']);
  });

  it('offers a guest nothing that changes data', async () => {
    state.role = 'guest';
    state.query = 'taskId=a-1';
    open('board');
    const panel = await screen.findByLabelText('Ticket details');
    expect(within(panel).queryByText('Move to')).toBeNull();
    for (const name of ['Add ticket', 'Add project', 'Tidy up']) {
      expect(screen.queryByRole('button', { name })).toBeNull();
    }
  });

  it('lists comments oldest first', async () => {
    vi.spyOn(apiClient, 'apiRequest').mockResolvedValue({
      data: [
        { id: 'c2', body: 'newer', createdAt: '2027-01-02T00:00:00Z' },
        { id: 'c1', body: 'older', createdAt: '2027-01-01T00:00:00Z' },
      ],
    } as never);
    expect((await api.fetchComments('a-1')).map((c) => c.body)).toEqual(['older', 'newer']);
  });

  it('moves a ticket on the Kanban board and says what it still waits for', async () => {
    const move = vi.spyOn(api, 'moveTicket').mockResolvedValue({
      waitingFor: [{ id: 'a-1', ref: 'A-1', title: 'Title a-1' }],
      projectFinished: null,
    });
    open('kanban');
    fireEvent.change(await screen.findByLabelText('Move A-2 to'), {
      target: { value: 'in_progress' },
    });
    expect(
      await screen.findByText(/A-2 moved to In progress. It still waits for A-1/),
    ).toBeInTheDocument();
    expect(move).toHaveBeenCalledWith('a-2', 'in_progress');
  });

  it('draws only the part of a large board that is near the view', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
    const data = graph();
    data.links = [];
    data.tickets = Array.from({ length: 200 }, (_, i) => ticket(`n-${i}`));
    vi.spyOn(api, 'fetchGraph').mockResolvedValue(data);
    const { container } = open('board');
    await waitFor(() => expect(container.querySelector('.card')).not.toBeNull());
    const near = container.querySelectorAll('.card').length;
    expect(near).toBeLessThan(100);

    fireEvent.click(screen.getByRole('button', { name: 'Fit all' }));
    await waitFor(() => expect(container.querySelectorAll('.card')).toHaveLength(200));
  });

  it('moves the board without drawing the cards again', async () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600);
    const { container } = open('board');
    await waitFor(() => expect(container.querySelector('.card')).not.toBeNull());
    const world = container.querySelector<HTMLElement>('.world')!;
    const before = world.style.transform;
    const changes = vi.fn();
    const observer = new MutationObserver(changes);
    observer.observe(world, { childList: true, subtree: true, attributes: false });
    fireEvent.wheel(container.querySelector('.board')!, { deltaY: 40 });
    await waitFor(() => expect(world.style.transform).not.toBe(before));
    observer.disconnect();
    expect(changes).not.toHaveBeenCalled();
  });

  it('opens the board tools from one button and closes them after a choice', async () => {
    open('board');
    const toggle = await screen.findByRole('button', { name: 'Open board tools' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    // Zooming takes several taps, so the tools stay open for it.
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }));
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(screen.getByRole('button', { name: 'Add ticket' }));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(document.querySelector('dialog[open]')).not.toBeNull();
  });

  it('jumps between the Kanban columns and marks the one that is shown', async () => {
    const { container } = open('kanban');
    const strip = await screen.findByRole('group', { name: 'Go to a column' });
    const todo = within(strip).getByRole('button', { name: 'To do 2' });
    const active = within(strip).getByRole('button', { name: 'In progress 1' });
    expect(todo).toHaveAttribute('aria-current', 'true');

    const cols = container.querySelector<HTMLElement>('.cols')!;
    Object.defineProperty(cols, 'scrollWidth', { value: 1500 });
    Object.defineProperty(cols.children[1], 'offsetLeft', { value: 300 });
    fireEvent.click(active);
    expect(cols.scrollLeft).toBe(300);
    fireEvent.scroll(cols);
    expect(active).toHaveAttribute('aria-current', 'true');
    expect(todo).not.toHaveAttribute('aria-current');
  });

  it('says when a linked ticket is no longer on the board', async () => {
    state.query = 'taskId=gone';
    open('board');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This ticket is no longer on the board',
    );
  });

  it('puts the ticket back and shows the reason when a move is refused', async () => {
    vi.spyOn(api, 'moveTicket').mockRejectedValue(
      new ApiError('FORBIDDEN', 403, [], 'request', 'Not your ticket'),
    );
    open('kanban');
    fireEvent.change(await screen.findByLabelText('Move A-2 to'), { target: { value: 'done' } });
    expect(await screen.findByText(/Not your ticket/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Move A-2 to')).toHaveValue('todo'));
  });

  it.each([
    ['u1', true],
    ['someone-else', false],
  ])('offers an employee Edit details when %s created the ticket: %s', async (creator, offered) => {
    state.role = 'employee';
    state.query = 'taskId=a-1';
    const data = graph();
    data.projects[0].canEdit = false;
    vi.spyOn(api, 'fetchGraph').mockResolvedValue(data);
    vi.spyOn(api, 'fetchComments').mockResolvedValue([]);
    vi.spyOn(api, 'fetchTicket').mockResolvedValue({
      id: 'a-1',
      title: 'Title a-1',
      description: null,
      priority: 'medium',
      dueDate: null,
      creator: { id: creator },
      subTasks: [],
    });
    open('board');
    await screen.findByLabelText('New step');
    expect(screen.queryAllByRole('button', { name: 'Edit details' })).toHaveLength(offered ? 1 : 0);
  });

  it('lets a teammate read a ticket of their department without changing it', async () => {
    state.role = 'employee';
    state.query = 'taskId=a-1';
    const teammate = { canView: true, canEdit: false };
    const data = graph();
    data.projects[0].canEdit = false;
    data.tickets = data.tickets.map((t) => ({ ...t, ...teammate }));
    vi.spyOn(api, 'fetchGraph').mockResolvedValue(data);
    vi.spyOn(api, 'fetchKanban').mockResolvedValue({
      columns: kanban().columns.map((c) => ({
        ...c,
        tickets: c.tickets.map((t) => ({ ...t, ...teammate })),
      })),
    });
    vi.spyOn(api, 'fetchComments').mockResolvedValue([]);
    vi.spyOn(api, 'fetchTicket').mockResolvedValue({
      id: 'a-1',
      title: 'Title a-1',
      description: 'Shared with the department',
      priority: 'medium',
      dueDate: null,
      creator: { id: 'someone-else' },
      subTasks: [{ id: 's1', title: 'First step', status: 'PENDING' }],
    });
    const { container } = open('kanban');
    const panel = within(await screen.findByLabelText('Ticket details'));
    expect(await panel.findByText('Shared with the department')).toBeInTheDocument();
    expect(panel.getByLabelText('First step')).toBeDisabled();
    expect(await panel.findByText('No comments yet')).toBeInTheDocument();
    for (const name of ['New step', 'New comment', 'Assign an employee', 'Add a ticket to wait for']) {
      expect(panel.queryByLabelText(name)).toBeNull();
    }
    expect(panel.queryByText('Move to')).toBeNull();
    expect(screen.queryByLabelText('Move A-2 to')).toBeNull();
    expect(container.querySelector('.kc')).toHaveAttribute('draggable', 'false');
  });

  it('keeps the text of another department private', async () => {
    state.role = 'employee';
    state.query = 'taskId=a-1';
    const data = graph();
    data.tickets = data.tickets.map((t) => ({ ...t, canView: false, canEdit: false }));
    vi.spyOn(api, 'fetchGraph').mockResolvedValue(data);
    const detail = vi.spyOn(api, 'fetchTicket');
    open('board');
    expect(await screen.findByText(/belongs to another department/)).toBeInTheDocument();
    expect(detail).not.toHaveBeenCalled();
  });

  it('deletes tickets through JSON only after a separate yes', async () => {
    state.query = 'projectId=p1';
    vi.spyOn(api, 'exportProject').mockResolvedValue({
      project: { key: 'POR', name: 'Client portal' },
      tickets: [],
    });
    const replace = vi.spyOn(api, 'replaceTickets').mockResolvedValue({
      projectId: 'p1',
      key: 'POR',
      name: 'Client portal',
      projectChanged: false,
      projectChanges: [],
      created: [],
      changed: [],
      deleted: [{ ref: 'A-2', title: 'Title a-2' }],
      unlinked: [],
      unchangedCount: 1,
    });
    open('board');
    fireEvent.click(await screen.findByRole('button', { name: 'Edit with JSON' }));
    fireEvent.change(await screen.findByLabelText("2. Paste the agent's answer"), {
      target: { value: 'Here it is: {"tickets": []}' },
    });
    const agree = await screen.findByLabelText(/Delete 1 ticket/, {}, { timeout: 3000 });
    const save = screen.getByRole('button', { name: 'Replace tickets' });
    expect(save).toBeDisabled();
    expect(replace).toHaveBeenLastCalledWith('p1', { tickets: [] }, { dryRun: true });
    fireEvent.click(agree);
    fireEvent.click(save);
    await waitFor(() =>
      expect(replace).toHaveBeenLastCalledWith(
        'p1',
        { tickets: [] },
        { dryRun: false, force: false },
      ),
    );
  });
});
