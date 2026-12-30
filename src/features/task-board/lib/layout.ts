/**
 * Places every ticket on the board: department > project > phase. Projects sit side by side,
 * phases run downward, and tickets in a phase sit side by side and wrap.
 * Every gap between rows and columns is a channel for lines. Each line gets its own track in it,
 * so two lines never run on top of each other, and busy gaps grow to fit.
 */

export type BoardStyle = 'flow' | 'compact' | 'fill';
export type Point = [number, number];
export type Rect = [x0: number, y0: number, x1: number, y1: number];

export const CARD_SIZE: Record<BoardStyle, readonly [number, number]> = {
  flow: [240, 152],
  compact: [290, 46],
  fill: [240, 120],
};

export interface LayoutTicket {
  id: string;
  projectId: string;
  phaseId: string;
  departmentId: string;
  done: boolean;
  /** Tickets that must finish first. */
  waitsFor: string[];
}

export interface LayoutProject {
  id: string;
  departmentId: string;
  phases: Array<{ id: string; name: string }>;
}

export interface LayoutInput {
  departments: Array<{ id: string; name: string }>;
  projects: LayoutProject[];
  tickets: LayoutTicket[];
  /** Saved card moves, measured on flow cards. */
  offsets: Readonly<Record<string, { dx: number; dy: number }>>;
  style: BoardStyle;
}

export interface PhaseBox {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  total: number;
  done: number;
}

export interface ProjectBox {
  projectId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  total: number;
  done: number;
  phases: PhaseBox[];
}

export interface DepartmentBox {
  id: string;
  name: string;
  y: number;
  w: number;
  h: number;
  titleX: number;
  projects: ProjectBox[];
}

export interface BoardLayout {
  style: BoardStyle;
  positions: Record<string, { x: number; y: number }>;
  departments: DepartmentBox[];
  /** Line corners by link id, see linkId(). */
  paths: Record<string, Point[]>;
  /** Titles that lines should go around when they can. */
  labels: Rect[];
  size: { width: number; height: number };
}

export const linkId = (blockerId: string, blockedId: string) => `${blockerId}>${blockedId}`;

const TRACK_GAP = 18;
const ENTRY_OFFSETS = [0, 18, 36, 54, -18, 9, 27, 45];
const EXIT_OFFSETS = [-36, -54, -72, -90, -108, -45, -63, -81, -99];
const TOP_OFFSETS = [72, 90, 108, 63, 81, 99];

/** Offsets are saved for flow cards, so other card sizes scale them. */
export function scaleOffset(offset: { dx: number; dy: number }, style: BoardStyle) {
  const [w, h] = CARD_SIZE[style];
  return { dx: (offset.dx * w) / CARD_SIZE.flow[0], dy: (offset.dy * h) / CARD_SIZE.flow[1] };
}

export function unscaleOffset(offset: { dx: number; dy: number }, style: BoardStyle) {
  const [w, h] = CARD_SIZE[style];
  return { dx: (offset.dx * CARD_SIZE.flow[0]) / w, dy: (offset.dy * CARD_SIZE.flow[1]) / h };
}

/** Tickets per row that bring the project box closest to a square. */
function ticketsPerRow(counts: number[], style: BoardStyle): number {
  const [w, h] = CARD_SIZE[style];
  let best = 1;
  let bestScore = Infinity;
  for (let columns = 1; columns <= Math.max(1, ...counts); columns++) {
    const rows = counts.map((n) => Math.max(1, Math.ceil(n / columns)));
    const wide = Math.max(1, ...counts.map((n, i) => Math.ceil(n / rows[i])));
    const tall = rows.reduce((a, b) => a + b, 0);
    const ratio = Math.log((wide * (w + 108)) / (tall * (h + 92) + 80));
    const score = ratio > 0 && h > 60 ? ratio * 1.6 : Math.abs(ratio);
    if (score < bestScore - 0.001) {
      bestScore = score;
      best = columns;
    }
  }
  return best;
}

interface Cell {
  dept: number;
  row: number;
  slot: number;
  projectId: string;
}

type Track = [channel: string, index: number];
type Link = { from: string; to: string; a: Cell; b: Cell; xa: number; xb: number } & (
  | { kind: 'side' | 'down' }
  | { kind: 'over' | 'step'; h1: Track }
  | { kind: 'far'; h1: Track; h2: Track; v: Track }
);

/** Longest chain of tickets before this one inside the same phase. Safe if the links loop. */
function depthsWithin(tickets: LayoutTicket[]): Map<string, number> {
  const byId = new Map(tickets.map((t) => [t.id, t]));
  const depths = new Map<string, number>();
  const visit = (id: string, open: Set<string>): number => {
    const known = depths.get(id);
    if (known !== undefined) return known;
    if (open.has(id)) return 0;
    open.add(id);
    let depth = 0;
    for (const before of byId.get(id)!.waitsFor) {
      if (byId.has(before)) depth = Math.max(depth, visit(before, open) + 1);
    }
    open.delete(id);
    depths.set(id, depth);
    return depth;
  };
  for (const t of tickets) visit(t.id, new Set());
  return depths;
}

export function layoutBoard(input: LayoutInput): BoardLayout {
  const { style, tickets, projects, offsets } = input;
  const [W, H] = CARD_SIZE[style];
  const cells = new Map<string, Cell>();

  interface PlacedPhase {
    id: string;
    name: string;
    row: number;
    rows: number;
    total: number;
    done: number;
  }
  interface PlacedProject {
    id: string;
    slot: number;
    columns: number;
    phases: PlacedPhase[];
    total: number;
    done: number;
  }
  const placed: Array<{
    id: string;
    name: string;
    projects: PlacedProject[];
    rows: number;
    slots: number;
  }> = [];

  // 1. Give every ticket a row and a column.
  const groups = new Map<string, LayoutTicket[]>();
  for (const t of tickets) {
    const key = `${t.departmentId}/${t.projectId}`;
    groups.set(key, [...(groups.get(key) ?? []), t]);
  }
  for (const department of input.departments) {
    const own = projects.filter(
      (p) => p.departmentId === department.id || groups.has(`${department.id}/${p.id}`),
    );
    if (own.length === 0) continue;
    const dept = placed.length;
    const entry = { ...department, projects: [] as PlacedProject[], rows: 1, slots: 0 };
    for (const project of own) {
      const all = groups.get(`${department.id}/${project.id}`) ?? [];
      const byPhase = project.phases.map((ph) => all.filter((t) => t.phaseId === ph.id));
      const perRow = ticketsPerRow(
        byPhase.map((list) => list.length),
        style,
      );
      const item: PlacedProject = {
        id: project.id,
        slot: entry.slots,
        columns: 1,
        phases: [],
        total: all.length,
        done: all.filter((t) => t.done).length,
      };
      let row = 0;
      project.phases.forEach((phase, index) => {
        const depths = depthsWithin(byPhase[index]);
        const list = [...byPhase[index]].sort((a, b) => depths.get(a.id)! - depths.get(b.id)!);
        const rows = Math.max(1, Math.ceil(list.length / perRow));
        const columns = Math.max(1, Math.ceil(list.length / rows));
        list.forEach((t, i) => {
          const column = i % columns;
          item.columns = Math.max(item.columns, column + 1);
          cells.set(t.id, {
            dept,
            row: row + Math.floor(i / columns),
            slot: entry.slots + column,
            projectId: project.id,
          });
        });
        item.phases.push({
          ...phase,
          row,
          rows,
          total: list.length,
          done: list.filter((t) => t.done).length,
        });
        row += rows;
      });
      entry.slots += item.columns;
      entry.rows = Math.max(entry.rows, row);
      entry.projects.push(item);
    }
    placed.push(entry);
  }

  // 2. Choose a path for every line and reserve its tracks.
  const tracks = new Map<string, Array<Array<[number, number]>>>();
  const reserve = (channel: string, a: number, b: number): Track => {
    const list = tracks.get(channel) ?? [];
    tracks.set(channel, list);
    const lo = Math.min(a, b) - 20;
    const hi = Math.max(a, b) + 20;
    let index = list.findIndex((track) => track.every(([x, y]) => hi <= x || lo >= y));
    if (index < 0) index = list.push([]) - 1;
    list[index].push([lo, hi]);
    return [channel, index];
  };
  const counter = (pool: number[]) => {
    const used = new Map<string, number>();
    return (id: string) => {
      const n = used.get(id) ?? 0;
      used.set(id, n + 1);
      return pool[n % pool.length];
    };
  };
  const nextEntry = counter(ENTRY_OFFSETS);
  const nextExit = counter(EXIT_OFFSETS);
  const nextTop = counter(TOP_OFFSETS);

  const pairs = tickets.flatMap((t) =>
    t.waitsFor.flatMap((from) => {
      const a = cells.get(from);
      const b = cells.get(t.id);
      return a && b ? [{ from, to: t.id, a, b }] : [];
    }),
  );
  pairs.sort(
    (x, y) => Math.abs(x.a.slot - x.b.slot) - Math.abs(y.a.slot - y.b.slot) || x.a.slot - y.a.slot,
  );
  const links: Link[] = pairs.map((pair) => {
    const { a, b, from, to } = pair;
    const sameDept = a.dept === b.dept;
    if (sameDept && a.row === b.row && b.slot === a.slot + 1) {
      return { ...pair, kind: 'side', xa: 0, xb: 0 };
    }
    const xb = nextEntry(to);
    if (sameDept && b.row === a.row + 1 && a.slot === b.slot) {
      return { ...pair, kind: 'down', xa: xb, xb };
    }
    const end = b.slot * 1000 + xb;
    const intoB = `h${b.dept}/${b.row}`;
    if (sameDept && a.row === b.row && a.projectId === b.projectId && b.slot > a.slot) {
      const xa = nextTop(from);
      return { ...pair, kind: 'over', xa, xb, h1: reserve(intoB, a.slot * 1000 + xa, end) };
    }
    const xa = nextExit(from);
    const start = a.slot * 1000 + xa;
    const outOfA = `h${a.dept}/${a.row + 1}`;
    if (outOfA === intoB) {
      return { ...pair, kind: 'step', xa, xb, h1: reserve(outOfA, start, end) };
    }
    const gutter = b.slot * 1000 - 300;
    return {
      ...pair,
      kind: 'far',
      xa,
      xb,
      h1: reserve(outOfA, start, gutter),
      h2: reserve(intoB, gutter, end),
      v: reserve(
        `v${b.slot}`,
        (a.dept * 100 + a.row + 1) * 1000,
        (b.dept * 100 + b.row) * 1000,
      ),
    };
  });
  const trackCount = (channel: string) => tracks.get(channel)?.length ?? 0;

  // 3. Sizes follow the number of tracks.
  const columnX: number[] = [];
  const slotCount = Math.max(0, ...placed.map((d) => d.slots));
  for (let i = 0; i < slotCount; i++) {
    columnX[i] = i
      ? columnX[i - 1] + W + Math.max(108, trackCount(`v${i}`) * TRACK_GAP + 34)
      : Math.max(52, trackCount('v0') * TRACK_GAP + 30);
  }
  const channelY = new Map<string, number>();
  const rowY: number[][] = [];
  const departments: DepartmentBox[] = [];
  let y = 0;
  let width = 0;
  placed.forEach((dept, index) => {
    const top = y + 66;
    let cursor = top + 66;
    const rows: number[] = [];
    for (let r = 0; r <= dept.rows; r++) {
      const n = trackCount(`h${index}/${r}`);
      const least = r === 0 ? 10 : r < dept.rows ? 32 : 6;
      const height = Math.max(least, n * TRACK_GAP + 16);
      channelY.set(`h${index}/${r}`, cursor + height / 2 - ((n - 1) * TRACK_GAP) / 2);
      cursor += height;
      if (r < dept.rows) {
        rows[r] = cursor + 44;
        cursor += 44 + H + 16;
      }
    }
    rowY.push(rows);
    const w = columnX[dept.slots - 1] + W + 52;
    const h = cursor + 38 - y;
    width = Math.max(width, w);
    departments.push({
      id: dept.id,
      name: dept.name,
      y,
      w,
      h,
      titleX: columnX[0],
      projects: dept.projects.map((p) => {
        const x = columnX[p.slot] - 28;
        const projectWidth = columnX[p.slot + p.columns - 1] + W + 28 - x;
        return {
          projectId: p.id,
          x,
          y: top,
          w: projectWidth,
          h: cursor + 14 - top,
          total: p.total,
          done: p.done,
          phases: p.phases.map((f) => ({
            id: f.id,
            name: f.name,
            total: f.total,
            done: f.done,
            x: x + 14,
            y: rows[f.row] - 44,
            w: projectWidth - 28,
            h: rows[f.row + f.rows - 1] + H + 16 - (rows[f.row] - 44),
          })),
        };
      }),
    });
    y += h + 80;
  });

  // 4. Real coordinates.
  const positions: BoardLayout['positions'] = {};
  for (const [id, cell] of cells) {
    positions[id] = { x: columnX[cell.slot], y: rowY[cell.dept][cell.row] };
  }
  const trackY = ([channel, n]: Track) => channelY.get(channel)! + n * TRACK_GAP;
  const trackX = ([channel, n]: Track) => columnX[Number(channel.slice(1))] - 21 - n * TRACK_GAP;
  const paths: BoardLayout['paths'] = {};
  for (const link of links) {
    const a = positions[link.from];
    const b = positions[link.to];
    const xa = a.x + W / 2 + link.xa;
    const xb = b.x + W / 2 + link.xb;
    const ya = a.y + H + 2;
    const yb = b.y - 6;
    let points: Point[];
    switch (link.kind) {
      case 'side':
        points = [
          [a.x + W + 2, a.y + H / 2],
          [b.x - 6, b.y + H / 2],
        ];
        break;
      case 'down':
        points = [
          [xb, ya],
          [xb, yb],
        ];
        break;
      case 'over':
      case 'step': {
        const h = trackY(link.h1);
        points = [
          [xa, link.kind === 'over' ? a.y - 2 : ya],
          [xa, h],
          [xb, h],
          [xb, yb],
        ];
        break;
      }
      case 'far': {
        const v = trackX(link.v);
        const h1 = trackY(link.h1);
        const h2 = trackY(link.h2);
        points = [
          [xa, ya],
          [xa, h1],
          [v, h1],
          [v, h2],
          [xb, h2],
          [xb, yb],
        ];
      }
    }
    paths[linkId(link.from, link.to)] = points;
  }

  const moved = Object.keys(offsets).filter((id) => positions[id]);
  for (const id of moved) {
    const { dx, dy } = scaleOffset(offsets[id], style);
    positions[id] = { x: positions[id].x + dx, y: positions[id].y + dy };
  }

  const labels: Rect[] = departments.flatMap((d) => [
    [d.titleX, d.y + 14, d.titleX + 260, d.y + 48] as Rect,
    ...d.projects.flatMap((p) => [
      [p.x + 28, p.y + 12, p.x + p.w - 28, p.y + 58] as Rect,
      ...p.phases.flatMap((f): Rect[] => [
        [f.x + 14, f.y + 6, f.x + 114, f.y + 30],
        [p.x + p.w - 90, f.y + 6, p.x + p.w - 14, f.y + 30],
      ]),
    ]),
  ]);

  const layout: BoardLayout = {
    style,
    positions,
    departments,
    paths,
    labels,
    size: { width, height: Math.max(0, y - 80) },
  };
  if (moved.length > 0) layout.paths = reroute(layout, moved);
  return layout;
}

export function segmentsOf(points: Point[]): Rect[] {
  return points
    .slice(1)
    .map((q, i) => [
      Math.min(points[i][0], q[0]),
      Math.min(points[i][1], q[1]),
      Math.max(points[i][0], q[0]),
      Math.max(points[i][1], q[1]),
    ]);
}

/**
 * New right-angle paths for lines that touch a moved card, or that a moved card now sits on.
 * All other lines keep the path they have.
 */
export function reroute(
  board: Pick<BoardLayout, 'positions' | 'paths' | 'labels' | 'style'>,
  movedIds: readonly string[],
): BoardLayout['paths'] {
  const { positions, style } = board;
  const [W, H] = CARD_SIZE[style];
  const moved = new Set(movedIds);
  const cards = movedIds.flatMap((id) => (positions[id] ? [positions[id]] : []));
  const paths: BoardLayout['paths'] = {};
  const used: Rect[] = [];
  const todo: Array<{ id: string; a: { x: number; y: number }; b: { x: number; y: number } }> = [];

  for (const [id, points] of Object.entries(board.paths)) {
    const [from, to] = id.split('>');
    const segments = segmentsOf(points);
    const covered = segments.some((s) =>
      cards.some(
        (c) => s[2] > c.x - 12 && s[0] < c.x + W + 12 && s[3] > c.y - 12 && s[1] < c.y + H + 12,
      ),
    );
    if (moved.has(from) || moved.has(to) || covered) {
      todo.push({ id, a: positions[from], b: positions[to] });
    } else {
      paths[id] = points;
      used.push(...segments);
    }
  }
  const distance = (l: (typeof todo)[number]) => Math.abs(l.a.x - l.b.x) + Math.abs(l.a.y - l.b.y);
  todo.sort((x, y) => distance(x) - distance(y));
  for (const { id, a, b } of todo) {
    paths[id] = findPath(a, b, used, board);
    used.push(...segmentsOf(paths[id]));
  }
  return paths;
}

/** Cost of a turn, in pixels of extra length. */
const TURN = 38;
const DX = [1, 0, -1, 0];
const DY = [0, 1, 0, -1];

interface Port {
  side: number;
  /** On the card edge. */
  ex: number;
  ey: number;
  /** One step away from the card, on the search grid. */
  x: number;
  y: number;
  cost: number;
}

/** Two plain lists instead of pairs: millions of pushes would keep the garbage collector busy. */
class MinHeap {
  private readonly priorities: number[] = [];
  private readonly keys: number[] = [];
  get size() {
    return this.keys.length;
  }
  get lowest() {
    return this.priorities[0];
  }
  push(priority: number, key: number) {
    const { priorities, keys } = this;
    let i = keys.length;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (priorities[parent] <= priority) break;
      priorities[i] = priorities[parent];
      keys[i] = keys[parent];
      i = parent;
    }
    priorities[i] = priority;
    keys[i] = key;
  }
  /** Removes the entry with the lowest priority and returns its key. */
  pop(): number {
    const { priorities, keys } = this;
    const top = keys[0];
    const priority = priorities.pop()!;
    const key = keys.pop()!;
    const size = keys.length;
    if (size > 0) {
      let i = 0;
      for (;;) {
        let child = 2 * i + 1;
        if (child >= size) break;
        if (child + 1 < size && priorities[child + 1] < priorities[child]) child++;
        if (priority <= priorities[child]) break;
        priorities[i] = priorities[child];
        keys[i] = keys[child];
        i = child;
      }
      priorities[i] = priority;
      keys[i] = key;
    }
    return top;
  }
}

/**
 * Shortest right-angle path (A*) around every card. Turns cost extra, and running beside
 * another line costs a lot.
 */
function findPath(
  a: { x: number; y: number },
  b: { x: number; y: number },
  used: Rect[],
  board: Pick<BoardLayout, 'positions' | 'labels' | 'style'>,
): Point[] {
  const [W, H] = CARD_SIZE[board.style];
  const sideOffsets = H > 60 ? [0, 18, -18, 36, -36] : [0, 14, -14];
  const flatOffsets = [0, 18, -18, 36, -36, 54, -54, 72, -72, 90, -90];
  const clash = (x0: number, y0: number, x1: number, y1: number) =>
    used.some(
      (u) =>
        x1 > u[0] - 13 &&
        x0 < u[2] + 13 &&
        y1 > u[1] - 13 &&
        y0 < u[3] + 13 &&
        (x0 === x1) === (u[0] === u[2]),
    );
  const portsOf = (card: { x: number; y: number }, gap: number, penalty: number[]): Port[] =>
    [0, 1, 2, 3].flatMap((side) =>
      (side % 2 ? flatOffsets : sideOffsets).map((o) => {
        const ex = side === 0 ? card.x + W + gap : side === 2 ? card.x - gap : card.x + W / 2 + o;
        const ey = side === 1 ? card.y + H + gap : side === 3 ? card.y - gap : card.y + H / 2 + o;
        const x = ex + DX[side] * (17 - gap);
        const y = ey + DY[side] * (17 - gap);
        const blocked = clash(Math.min(x, ex), Math.min(y, ey), Math.max(x, ex), Math.max(y, ey));
        return {
          side,
          ex,
          ey,
          x,
          y,
          cost: penalty[side] + Math.abs(o) * 0.6 + (blocked ? 900 : 0),
        };
      }),
    );
  const exits = portsOf(a, 2, [0, 0, 50, 70]);
  const entries = portsOf(b, 6, [50, 70, 0, 0]);

  // Far apart, a wider grid is enough, and it still fits between two cards.
  const step = Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 2400 ? 40 : 20;

  for (const margin of [260, 900]) {
    const x0 = Math.min(a.x, b.x) - margin;
    const x1 = Math.max(a.x, b.x) + W + margin;
    const y0 = Math.min(a.y, b.y) - margin;
    const y1 = Math.max(a.y, b.y) + H + margin;
    const gridLine = (lo: number, hi: number, extra: number[]) => {
      const values = new Set(extra);
      for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) values.add(v);
      return [...values].sort((p, q) => p - q);
    };
    const ports = [...exits, ...entries];
    const xs = gridLine(
      x0,
      x1,
      ports.map((p) => p.x),
    );
    const ys = gridLine(
      y0,
      y1,
      ports.map((p) => p.y),
    );
    const nx = xs.length;
    const ny = ys.length;
    const count = nx * ny;
    const wall = new Uint8Array(count);
    const besideHorizontal = new Uint8Array(count);
    const besideVertical = new Uint8Array(count);
    const overLabel = new Uint8Array(count);
    const fill = (grid: Uint8Array, r: Rect) => {
      for (let j = 0; j < ny; j++) {
        if (ys[j] <= r[1] || ys[j] >= r[3]) continue;
        for (let i = 0; i < nx; i++) if (xs[i] > r[0] && xs[i] < r[2]) grid[j * nx + i] = 1;
      }
    };
    const near = (r: Rect) => r[0] < x1 && r[2] > x0 && r[1] < y1 && r[3] > y0;
    const grow = (r: Rect, by: number): Rect => [r[0] - by, r[1] - by, r[2] + by, r[3] + by];
    for (const c of Object.values(board.positions)) {
      const card: Rect = [c.x, c.y, c.x + W, c.y + H];
      if (near(card)) fill(wall, grow(card, 15));
    }
    for (const label of board.labels) if (near(label)) fill(overLabel, grow(label, 4));
    for (const u of used) {
      if (near(u)) fill(u[1] === u[3] ? besideHorizontal : besideVertical, grow(u, 14));
    }

    const columnOf = new Map(xs.map((v, i) => [v, i]));
    const rowOf = new Map(ys.map((v, i) => [v, i]));
    const nodeOf = (p: Port) => rowOf.get(p.y)! * nx + columnOf.get(p.x)!;
    // A state is a grid node plus the direction the line arrives in.
    const best = new Float64Array(count * 4).fill(Infinity);
    const cameFrom = new Int32Array(count * 4).fill(-1);
    const heap = new MinHeap();
    /**
     * The least this line can still cost: the distance left and the turns it cannot avoid.
     * Without the turns, the search would visit nearly every point between the two cards.
     */
    const estimate = (x: number, y: number, direction: number) => {
      const right = b.x - 17 - x;
      const left = x - b.x - W - 17;
      const down = b.y - 17 - y;
      const up = y - b.y - H - 17;
      const flat = Math.max(0, right, left);
      const tall = Math.max(0, down, up);
      if (flat === 0 && tall === 0) return 0;
      const ahead = [right, down, left, up][direction] > 0;
      const behind = [left, up, right, down][direction] > 0;
      const aside = direction % 2 ? flat > 0 : tall > 0;
      const turns = behind ? 2 : aside ? 1 : ahead ? 0 : 1;
      return flat + tall + turns * TURN;
    };
    const starts = new Map<number, Port>();
    const ends = new Map<number, Port[]>();
    for (const p of exits) {
      const node = nodeOf(p);
      if (wall[node]) continue;
      const state = node * 4 + p.side;
      if (p.cost < best[state]) {
        best[state] = p.cost;
        starts.set(state, p);
        heap.push(p.cost + estimate(p.x, p.y, p.side), state);
      }
    }
    for (const p of entries) {
      const node = nodeOf(p);
      if (!wall[node]) ends.set(node, [...(ends.get(node) ?? []), p]);
    }

    let bestCost = Infinity;
    let hit: { state: number; port: Port } | null = null;
    while (heap.size > 0) {
      const priority = heap.lowest;
      const state = heap.pop();
      if (priority >= bestCost) break;
      const node = state >> 2;
      const direction = state & 3;
      const i = node % nx;
      const j = (node - i) / nx;
      const cost = best[state];
      if (priority > cost + estimate(xs[i], ys[j], direction) + 1e-6) continue;
      for (const port of ends.get(node) ?? []) {
        if (direction === port.side) continue;
        const total = cost + port.cost + (direction === (port.side + 2) % 4 ? 0 : TURN);
        if (total < bestCost) {
          bestCost = total;
          hit = { state, port };
        }
      }
      for (let turn = 0; turn < 4; turn++) {
        if (turn === (direction + 2) % 4) continue;
        const ni = i + DX[turn];
        const nj = j + DY[turn];
        if (ni < 0 || nj < 0 || ni >= nx || nj >= ny) continue;
        const next = nj * nx + ni;
        if (wall[next]) continue;
        const length = Math.abs(xs[ni] - xs[i]) + Math.abs(ys[nj] - ys[j]);
        const along = turn % 2 ? besideVertical : besideHorizontal;
        const across = turn % 2 ? besideHorizontal : besideVertical;
        const total =
          cost +
          length +
          (turn === direction ? 0 : TURN) +
          (along[next] && along[node] ? 70 + length * 8 : 0) +
          (across[next] ? 3 : 0) +
          (overLabel[next] ? 30 : 0);
        const nextState = next * 4 + turn;
        if (total < best[nextState] - 1e-6) {
          best[nextState] = total;
          cameFrom[nextState] = state;
          starts.delete(nextState);
          heap.push(total + estimate(xs[ni], ys[nj], turn), nextState);
        }
      }
    }
    if (!hit) continue;

    const points: Point[] = [[hit.port.ex, hit.port.ey]];
    for (let state = hit.state; ; state = cameFrom[state]) {
      const node = state >> 2;
      points.push([xs[node % nx], ys[Math.floor(node / nx)]]);
      const start = starts.get(state);
      if (start) {
        points.push([start.ex, start.ey]);
        break;
      }
    }
    points.reverse();
    return points.filter((p, i) => {
      if (i === 0 || i === points.length - 1) return true;
      const before = points[i - 1];
      const after = points[i + 1];
      const straight =
        (before[0] === p[0] && p[0] === after[0]) || (before[1] === p[1] && p[1] === after[1]);
      return !straight;
    });
  }

  // Fully walled in, for example by overlapping cards: go straight there.
  return straightThere(a, b, board.style);
}

type Place = { x: number; y: number };

function straightThere(a: Place, b: Place, style: BoardStyle): Point[] {
  const [W, H] = CARD_SIZE[style];
  const xa = a.x + W / 2;
  const xb = b.x + W / 2;
  const middle = (a.y + H + b.y) / 2;
  return [
    [xa, a.y + H + 2],
    [xa, middle],
    [xb, middle],
    [xb, b.y - 6],
  ];
}

/** Rough lines for one card that is still moving, when reroute cannot keep up. */
export function sketchLines(
  board: Pick<BoardLayout, 'positions' | 'paths' | 'style'>,
  movedId: string,
): BoardLayout['paths'] {
  return Object.fromEntries(
    Object.entries(board.paths).map(([id, points]) => {
      const [from, to] = id.split('>');
      if (from !== movedId && to !== movedId) return [id, points];
      return [id, straightThere(board.positions[from], board.positions[to], board.style)];
    }),
  );
}

/** SVG path with rounded corners. */
export function toSvgPath(points: Point[]): string {
  let d = `M${points[0]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [a, b, c] = [points[i - 1], points[i], points[i + 1]];
    const before = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const after = Math.hypot(c[0] - b[0], c[1] - b[1]);
    if (!before || !after) continue;
    const r = Math.min(7, before / 2, after / 2);
    d += `L${b[0] + ((a[0] - b[0]) / before) * r},${b[1] + ((a[1] - b[1]) / before) * r}`;
    d += `Q${b} ${b[0] + ((c[0] - b[0]) / after) * r},${b[1] + ((c[1] - b[1]) / after) * r}`;
  }
  return `${d}L${points[points.length - 1]}`;
}

/** The point at a percentage of the line. */
export function pointAt(points: Point[], percent: number): Point {
  const lengths = points
    .slice(1)
    .map((q, i) => Math.abs(q[0] - points[i][0]) + Math.abs(q[1] - points[i][1]));
  let left = (lengths.reduce((a, b) => a + b, 0) * percent) / 100;
  for (let i = 0; i < lengths.length; i++) {
    if (left <= lengths[i] && lengths[i] > 0) {
      const f = left / lengths[i];
      const [a, b] = [points[i], points[i + 1]];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    left -= lengths[i];
  }
  return points[points.length - 1];
}

/** Where a card lands: the drop point, or the nearest free place when another card is there. */
export function freeSpot(
  board: Pick<BoardLayout, 'positions' | 'style'>,
  id: string,
  x: number,
  y: number,
): { x: number; y: number } {
  const [W, H] = CARD_SIZE[board.style];
  const others = Object.entries(board.positions).filter(([other]) => other !== id);
  const taken = (cx: number, cy: number) =>
    others.some(([, p]) => Math.abs(cx - p.x) < W + 34 && Math.abs(cy - p.y) < H + 36);
  if (!taken(x, y)) return { x, y };
  for (let distance = 12; distance < 4000; distance += 12) {
    for (let k = 0; k < 32; k++) {
      const cx = x + Math.cos((k * Math.PI) / 16) * distance;
      const cy = y + Math.sin((k * Math.PI) / 16) * distance;
      if (!taken(cx, cy)) return { x: cx, y: cy };
    }
  }
  return { x, y };
}
