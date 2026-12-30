'use client';

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { GraphProject, GraphTicket, TaskGraph, TicketStatus } from '../api';
import { chainOf } from '../lib/graph';
import {
  CARD_SIZE,
  freeSpot,
  layoutBoard,
  linkId,
  pointAt,
  reroute,
  sketchLines,
  toSvgPath,
  unscaleOffset,
  type BoardLayout,
  type BoardStyle,
  type Point,
  type Rect,
} from '../lib/layout';
import {
  STATUS_LABELS,
  formatDate,
  isLoose,
  openBlockers,
  toLayoutInput,
  type BoardFilter,
} from '../lib/model';
import { Icon, People, StatusTag, WaitsFor } from './parts';

export type Selection = { type: 'ticket' | 'project'; id: string } | null;

interface Camera {
  x: number;
  y: number;
  k: number;
}

interface Drag {
  kind: 'pan' | 'card' | 'link';
  id: string;
  startX: number;
  startY: number;
  camera: Camera;
  origin: { x: number; y: number };
  base: BoardLayout;
  linkKey: string | null;
  moved: boolean;
  frame: number;
  /** Frames in which finding the exact lines took too long. After a few, lines are sketched. */
  slowFrames: number;
}

const SLOW_ROUTE_MS = 10;
const SLOW_FRAMES = 3;

/** The board has a layer of its own only while it moves, and this long after, in ms. */
const SETTLE_MS = 180;

/** How far the dots reach past the canvas, at least their widest gap. */
const DOTS_EDGE = 48;

const EVERYWHERE: Rect = [-Infinity, -Infinity, Infinity, Infinity];

const touches = (a: Rect, b: Rect) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

function boxOf(points: Point[]): Rect {
  const box: Rect = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y] of points) {
    if (x < box[0]) box[0] = x;
    if (y < box[1]) box[1] = y;
    if (x > box[2]) box[2] = x;
    if (y > box[3]) box[3] = y;
  }
  // A straight line has no width of its own.
  return [box[0] - 8, box[1] - 8, box[2] + 8, box[3] + 8];
}

/** What changes while a card is being dragged. */
interface Live {
  id: string;
  x: number;
  y: number;
  paths: BoardLayout['paths'];
}

const LINE_COLORS: Record<TicketStatus, string> = {
  todo: 'wire',
  in_progress: 'info',
  in_review: 'warn',
  changes_requested: 'bad',
  done: 'ok',
};

const clampZoom = (k: number) => Math.min(2, Math.max(0.12, k));

function zoomed(camera: Camera, factor: number, x: number, y: number): Camera {
  const k = clampZoom(camera.k * factor);
  const ratio = k / camera.k;
  return { k, x: x - (x - camera.x) * ratio, y: y - (y - camera.y) * ratio };
}

/** Room to keep free around the drawing. A phone has no colour key and no tool bar. */
function marginsOf(width: number) {
  return width < 600 ? { side: 10, top: 12, bottom: 12 } : { side: 20, top: 62, bottom: 78 };
}

function fitCamera(size: BoardLayout['size'], width: number, height: number): Camera {
  const { side, top, bottom } = marginsOf(width);
  const free = height - top - bottom;
  const k = clampZoom(
    Math.min(1, (width - 2 * side) / Math.max(1, size.width), free / Math.max(1, size.height)),
  );
  return {
    k,
    x: (width - size.width * k) / 2,
    y: top + Math.max(0, (free - size.height * k) / 2),
  };
}

/** Like "fit", but never so small that cards cannot be read. */
function homeCamera(size: BoardLayout['size'], width: number, height: number): Camera {
  const { side, top } = marginsOf(width);
  const fit = fitCamera(size, width, height);
  const wide = (width - 2 * side) / Math.max(1, size.width);
  const k = Math.max(fit.k, Math.min(0.8, Math.max(0.6, wide)));
  return k > fit.k ? { k, x: Math.max(side, (width - size.width * k) / 2), y: top + 2 } : fit;
}

interface CardProps {
  ticket: GraphTicket;
  x: number;
  y: number;
  boardStyle: BoardStyle;
  waits: number;
  state: 'sel' | 'dim' | 'lift' | '';
  onOpen: (id: string) => void;
}

const Card = memo(function Card({ ticket, x, y, boardStyle, waits, state, onOpen }: CardProps) {
  const [width, height] = CARD_SIZE[boardStyle];
  const { status, percentDone } = ticket;
  const percent =
    percentDone > 0 && percentDone < 100 ? <span className="st">{percentDone}%</span> : null;
  const key = ticket.ref ? <span className="key">{ticket.ref}</span> : null;
  const title = <div className="t">{ticket.title}</div>;
  const lock = waits > 0 && status === 'todo' ? <WaitsFor count={waits} /> : null;

  return (
    <div
      className={`card ${status} ${state} ${ticket.canEdit ? 'can-move' : ''}`}
      role="button"
      tabIndex={0}
      aria-label={`${ticket.ref ?? ''} ${ticket.title}, ${STATUS_LABELS[status]}`.trim()}
      data-ticket={ticket.id}
      style={{
        width,
        height,
        // Not a transform: the browser would sort hundreds of them again on every move.
        left: x,
        top: y,
        ['--p' as string]: `${percentDone}%`,
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(ticket.id);
        }
      }}
    >
      {boardStyle === 'compact' ? (
        <>
          <span className="st" title={STATUS_LABELS[status]}>
            <Icon name={status} />
          </span>
          {title}
          {percent}
          <People assignees={ticket.assignees} short />
        </>
      ) : boardStyle === 'fill' ? (
        <>
          <div className="row">
            {key}
            <span className="gap" />
            {lock ?? <StatusTag status={status} short />}
            {percent}
          </div>
          {title}
          <div className="row" style={{ marginTop: 5 }}>
            <People assignees={ticket.assignees} />
          </div>
        </>
      ) : (
        <>
          <div className="h row">
            <StatusTag status={status} short />
            {percent}
            <span className="gap" />
            {key}
          </div>
          <div className="b">{title}</div>
          <div className="f row">
            <People assignees={ticket.assignees} />
          </div>
          <div className="f row" style={{ paddingTop: 5 }}>
            <span>{formatDate(ticket.dueDate)}</span>
            <span className="gap" />
            {lock}
          </div>
        </>
      )}
      <span className="port" data-port={ticket.id} title="Drag to the ticket that waits for this" />
    </div>
  );
});

interface LineProps {
  id: string;
  points: Point[];
  percent: number;
  status: TicketStatus;
  dim: boolean;
}

/** Filled as far as the ticket that must finish first is done. */
const Line = memo(function Line({ id, points, percent, status, dim }: LineProps) {
  const d = toSvgPath(points);
  const color = LINE_COLORS[status];
  const dot = percent > 0 && percent < 100 ? pointAt(points, percent) : null;
  return (
    <g data-link={id} className={dim ? 'dim' : undefined}>
      {percent < 100 && (
        <path
          className="base"
          d={d}
          stroke="var(--wire)"
          strokeWidth="2"
          strokeDasharray="3 6"
          markerEnd="url(#tb-wire)"
        />
      )}
      {percent > 0 && (
        <path
          d={d}
          pathLength={100}
          stroke={`var(--${color})`}
          strokeWidth="2.5"
          strokeDasharray={percent < 100 ? `${percent} 200` : undefined}
          markerEnd={percent < 100 ? undefined : 'url(#tb-ok)'}
        />
      )}
      <path className="hit" d={d} />
      {dot && <circle cx={dot[0]} cy={dot[1]} r="4.5" style={{ fill: `var(--${color})` }} />}
    </g>
  );
});

const Areas = memo(function Areas({
  layout,
  projects,
  unfinished,
}: {
  layout: BoardLayout;
  projects: ReadonlyMap<string, GraphProject>;
  /** Projects with an open ticket in any department, not only in the box that is drawn. */
  unfinished: ReadonlySet<string | null>;
}) {
  return layout.departments.map((d) => (
    <div key={d.id}>
      <div
        className="dept"
        style={{ top: d.y, width: d.w, height: d.h, ['--x' as string]: `${d.titleX}px` }}
      >
        <div>
          <b>{d.name}</b>
          <span>
            {d.projects.filter((p) => !isLoose(p.projectId)).length || 'No'}{' '}
            {d.projects.filter((p) => !isLoose(p.projectId)).length === 1 ? 'project' : 'projects'}
          </span>
        </div>
      </div>
      {d.projects.map((box) => {
        const project = projects.get(box.projectId);
        const finished = box.total > 0 && !unfinished.has(box.projectId);
        return (
          <div key={box.projectId}>
            <div
              className="proj"
              style={{
                left: box.x,
                top: box.y,
                width: box.w,
                height: box.h,
                ['--p' as string]: `${box.total ? (box.done / box.total) * 100 : 0}%`,
              }}
            >
              <div className="ph">
                <b title={project?.name}>{project?.name ?? 'No project'}</b>
                {project ? (
                  <button
                    type="button"
                    data-project={project.id}
                    className={finished && project.canEdit ? 'go' : undefined}
                    aria-label={`Open project ${project.name}`}
                  >
                    {finished && project.canEdit
                      ? project.handedOverAt
                        ? 'Move to history'
                        : 'Hand over'
                      : 'Open'}
                  </button>
                ) : (
                  <span />
                )}
                <i />
                <span>
                  {box.done} of {box.total} done
                </span>
              </div>
            </div>
            {box.phases.map((f) => {
              const complete = f.total > 0 && f.done === f.total;
              return (
                <div
                  key={f.id}
                  className={complete ? 'phase fin' : 'phase'}
                  style={{ left: f.x, top: f.y, width: f.w, height: f.h }}
                >
                  <div>
                    <b title={f.name}>{f.name}</b>
                    <span>{complete ? 'Complete' : f.total ? `${f.done}/${f.total}` : ''}</span>
                  </div>
                  {f.total === 0 && <p>No tickets yet</p>}
                </div>
              );
            })}
          </div>
        );
      })}
    </div>
  ));
});

interface WorldProps {
  graph: TaskGraph;
  boardStyle: BoardStyle;
  layout: BoardLayout;
  live: Live | null;
  newLink: { from: Point; to: Point } | null;
  tickets: ReadonlyMap<string, GraphTicket>;
  selectedTicket: string | null;
  /** Part of the board to draw. Null until the size of the canvas is known. */
  area: Rect | null;
  onOpen: (id: string) => void;
}

/** Everything that moves with the camera. Moving the camera does not render it again. */
const World = memo(function World(props: WorldProps) {
  const { graph, boardStyle, layout, live, newLink, tickets, selectedTicket, area, onOpen } = props;
  const projects = useMemo(() => new Map(graph.projects.map((p) => [p.id, p])), [graph]);
  const unfinished = useMemo(
    () => new Set(graph.tickets.filter((t) => t.status !== 'done').map((t) => t.projectId)),
    [graph],
  );
  const waiting = useMemo(() => openBlockers(graph), [graph]);
  const chain = useMemo(
    () => (selectedTicket ? chainOf(selectedTicket, graph.links) : null),
    [selectedTicket, graph],
  );
  if (!area) return null;

  const [cardWidth, cardHeight] = CARD_SIZE[boardStyle];
  const paths = live?.paths ?? layout.paths;
  // The drawing gets exactly the size of its lines. If they just ran over its edge, the browser
  // would sort every card and line again each time the board moves.
  const frame: Rect = newLink ? boxOf([newLink.from, newLink.to]) : [0, 0, 1, 1];
  const lines = graph.links.flatMap(({ blockerId, blockedId }) => {
    const id = linkId(blockerId, blockedId);
    const blocker = tickets.get(blockerId);
    const points = paths[id];
    if (!blocker || !points) return [];
    const box = boxOf(points);
    if (!touches(box, area)) return [];
    frame[0] = Math.min(frame[0], box[0]);
    frame[1] = Math.min(frame[1], box[1]);
    frame[2] = Math.max(frame[2], box[2]);
    frame[3] = Math.max(frame[3], box[3]);
    return [
      <Line
        key={id}
        id={id}
        points={points}
        percent={blocker.percentDone}
        status={blocker.status}
        dim={Boolean(chain && !(chain.has(blockerId) && chain.has(blockedId)))}
      />,
    ];
  });
  const cards = graph.tickets.flatMap((ticket) => {
    const held = live?.id === ticket.id;
    const place = held ? live : layout.positions[ticket.id];
    if (!place) return [];
    const { x, y } = place;
    if (!held && !touches([x, y, x + cardWidth, y + cardHeight], area)) return [];
    const state = held
      ? 'lift'
      : selectedTicket === ticket.id
        ? 'sel'
        : chain && !chain.has(ticket.id)
          ? 'dim'
          : '';
    return [
      <Card
        key={ticket.id}
        ticket={ticket}
        x={x}
        y={y}
        boardStyle={boardStyle}
        waits={waiting.get(ticket.id)?.length ?? 0}
        state={state}
        onOpen={onOpen}
      />,
    ];
  });

  return (
    <>
      <Areas layout={layout} projects={projects} unfinished={unfinished} />
      <svg
        className="wires"
        aria-hidden="true"
        viewBox={`${frame[0]} ${frame[1]} ${frame[2] - frame[0]} ${frame[3] - frame[1]}`}
        style={{
          left: frame[0],
          top: frame[1],
          width: frame[2] - frame[0],
          height: frame[3] - frame[1],
        }}
      >
        <defs>
          {['ok', 'wire'].map((color) => (
            <marker
              key={color}
              id={`tb-${color}`}
              viewBox="0 0 8 8"
              refX="6"
              refY="4"
              markerWidth="8"
              markerHeight="8"
              markerUnits="userSpaceOnUse"
              orient="auto"
            >
              <path d="M1 1 7 4 1 7z" style={{ fill: `var(--${color})`, stroke: 'none' }} />
            </marker>
          ))}
        </defs>
        {lines}
        {newLink && (
          <path
            d={`M${newLink.from}L${newLink.to}`}
            stroke="var(--pril)"
            strokeWidth="3"
            strokeDasharray="6 6"
          />
        )}
      </svg>
      {cards}
    </>
  );
});

export interface BoardCanvasProps {
  graph: TaskGraph;
  filter: BoardFilter;
  boardStyle: BoardStyle;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  onProjectButton: (projectId: string) => void;
  onMoveCard: (id: string, offset: { dx: number; dy: number }) => void;
  onLink: (blockerId: string, blockedId: string) => void;
  onUnlink: (blockerId: string, blockedId: string) => void;
  onTidy: (() => void) | null;
  onUndo: () => void;
  canUndo: boolean;
  onAddTicket: (() => void) | null;
  onAddProject: (() => void) | null;
}

export function BoardCanvas(props: BoardCanvasProps) {
  const { graph, filter, boardStyle, selection, onSelect, onProjectButton } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const dotsRef = useRef<HTMLDivElement>(null);
  /**
   * Moves many times a second, so it is written to the page directly. React only hears about
   * the zoom level, and about a new area to draw when the view leaves the current one.
   */
  const cameraRef = useRef<Camera | null>(null);
  const frameRef = useRef(0);
  const settleRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const areaRef = useRef<Rect | null>(null);
  const [area, setArea] = useState<Rect | null>(null);
  const [zoom, setZoom] = useState(70);
  const [panning, setPanning] = useState(false);
  const [held, setHeld] = useState<BoardLayout | null>(null);
  const [live, setLive] = useState<Live | null>(null);
  /** Only a phone hides the tools behind a button; elsewhere they are always there. */
  const [toolsOpen, setToolsOpen] = useState(false);
  const [newLink, setNewLink] = useState<{ from: Point; to: Point } | null>(null);

  const fresh = useMemo(
    () => layoutBoard(toLayoutInput(graph, filter, boardStyle)),
    [graph, filter, boardStyle],
  );
  // The board stands still during a drag, also when new data comes in.
  const layout = held ?? fresh;
  const tickets = useMemo(() => new Map(graph.tickets.map((t) => [t.id, t])), [graph]);
  const selectedTicket = selection?.type === 'ticket' ? selection.id : null;

  const draw = useCallback(() => {
    frameRef.current = 0;
    const el = rootRef.current;
    const world = worldRef.current;
    const dots = dotsRef.current;
    const camera = cameraRef.current;
    if (!el || !world || !dots || !camera) return;
    const { x, y, k } = camera;
    world.style.transform = `translate(${x}px,${y}px) scale(${k})`;

    // Keep the dots apart when zoomed out; thousands of them are slow and only look like noise.
    let gap = 24 * k;
    while (gap < 14) gap *= 2;
    const shift = (v: number) => (((v + DOTS_EDGE) % gap) + gap) % gap;
    dots.style.backgroundSize = `${gap}px ${gap}px`;
    dots.style.transform = `translate(${shift(x)}px,${shift(y)}px)`;
    setZoom(Math.round(k * 100));

    const width = el.clientWidth;
    const height = el.clientHeight;
    const view: Rect = [-x / k, -y / k, (width - x) / k, (height - y) / k];
    const drawn = areaRef.current;
    const covered =
      drawn &&
      view[0] >= drawn[0] &&
      view[1] >= drawn[1] &&
      view[2] <= drawn[2] &&
      view[3] <= drawn[3];
    // After zooming in, the old area holds far more than is needed.
    if (covered && drawn[2] - drawn[0] < 4 * (view[2] - view[0])) return;
    const spareX = width / 2 / k;
    const spareY = height / 2 / k;
    areaRef.current = [view[0] - spareX, view[1] - spareY, view[2] + spareX, view[3] + spareY];
    setArea(areaRef.current);
  }, []);

  const moveCamera = useCallback(
    (camera: Camera) => {
      cameraRef.current = camera;
      if (!frameRef.current) frameRef.current = requestAnimationFrame(draw);
      const world = worldRef.current;
      if (!world) return;
      // Its own layer makes moving cheap, but costs memory and blurs text, so not at rest.
      world.style.willChange = 'transform';
      clearTimeout(settleRef.current);
      settleRef.current = setTimeout(() => {
        world.style.willChange = '';
      }, SETTLE_MS);
    },
    [draw],
  );
  useEffect(
    () => () => {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
      clearTimeout(settleRef.current);
    },
    [],
  );

  // First view, as soon as the size of the canvas is known.
  const { size } = fresh;
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (!el.clientWidth) return setArea(EVERYWHERE);
      cameraRef.current ??= homeCamera(size, el.clientWidth, el.clientHeight);
      draw();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [size, draw]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    // React's own wheel listener is passive, so it could not stop the page from scrolling.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const c = cameraRef.current;
      if (!c) return;
      if (e.ctrlKey || e.metaKey) {
        const box = el.getBoundingClientRect();
        const factor = Math.exp(-e.deltaY * 0.004);
        moveCamera(zoomed(c, factor, e.clientX - box.left, e.clientY - box.top));
        return;
      }
      moveCamera({
        ...c,
        x: c.x - (e.shiftKey ? e.deltaY : e.deltaX),
        y: c.y - (e.shiftKey ? 0 : e.deltaY),
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [moveCamera]);

  const openTicket = useCallback((id: string) => onSelect({ type: 'ticket', id }), [onSelect]);

  const toWorld = (e: ReactPointerEvent, c: Camera): Point => {
    const box = rootRef.current!.getBoundingClientRect();
    return [(e.clientX - box.left - c.x) / c.k, (e.clientY - box.top - c.y) / c.k];
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const target = e.target as Element;
    const camera = cameraRef.current;
    if (!camera || e.button > 0 || dragRef.current) return;
    if (target.closest('.tools,.fab,.key-box,[data-project]')) return;
    setToolsOpen(false);
    const port = target.closest<HTMLElement>('[data-port]');
    const card = target.closest<HTMLElement>('[data-ticket]');
    const id = port?.dataset.port ?? card?.dataset.ticket ?? '';
    e.currentTarget.setPointerCapture(e.pointerId);
    // On a touch screen a finger on a card pans; cards move with a mouse or pen.
    const canMove = Boolean(tickets.get(id)?.canEdit) && e.pointerType !== 'touch';
    const kind = port && e.pointerType !== 'touch' ? 'link' : canMove ? 'card' : 'pan';
    dragRef.current = {
      kind,
      id,
      startX: e.clientX,
      startY: e.clientY,
      camera,
      origin: fresh.positions[id] ?? { x: 0, y: 0 },
      base: fresh,
      linkKey: target.closest<SVGGElement>('[data-link]')?.dataset.link ?? null,
      moved: false,
      frame: 0,
      slowFrames: 0,
    };
    if (kind === 'pan') setPanning(true);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    if (drag.kind === 'pan') {
      moveCamera({ ...drag.camera, x: drag.camera.x + dx, y: drag.camera.y + dy });
      return;
    }
    if (drag.kind === 'link') {
      const [w, h] = CARD_SIZE[boardStyle];
      setNewLink({
        from: [drag.origin.x + w / 2, drag.origin.y + h],
        to: toWorld(e, drag.camera),
      });
      return;
    }
    const x = drag.origin.x + dx / drag.camera.k;
    const y = drag.origin.y + dy / drag.camera.k;
    cancelAnimationFrame(drag.frame);
    drag.frame = requestAnimationFrame(() => {
      const board = { ...drag.base, positions: { ...drag.base.positions, [drag.id]: { x, y } } };
      const start = performance.now();
      const sketch = drag.slowFrames >= SLOW_FRAMES;
      const paths = sketch ? sketchLines(board, drag.id) : reroute(board, [drag.id]);
      if (!sketch && performance.now() - start > SLOW_ROUTE_MS) drag.slowFrames += 1;
      setHeld(drag.base);
      setLive({ id: drag.id, x, y, paths });
    });
  };

  const release = () => {
    setHeld(null);
    setLive(null);
  };

  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    setPanning(false);
    setNewLink(null);
    if (!drag) return;
    cancelAnimationFrame(drag.frame);
    if (e.type === 'pointercancel') return release();

    if (drag.kind === 'link') {
      const over = document
        .elementsFromPoint(e.clientX, e.clientY)
        .map((el) => el.closest<HTMLElement>('[data-ticket]')?.dataset.ticket)
        .find(Boolean);
      if (over && over !== drag.id) props.onLink(drag.id, over);
      return;
    }
    if (drag.kind === 'card' && drag.moved) {
      const x = drag.origin.x + (e.clientX - drag.startX) / drag.camera.k;
      const y = drag.origin.y + (e.clientY - drag.startY) / drag.camera.k;
      const spot = freeSpot(drag.base, drag.id, x, y);
      const delta = unscaleOffset(
        { dx: spot.x - drag.origin.x, dy: spot.y - drag.origin.y },
        boardStyle,
      );
      const before = tickets.get(drag.id)?.position ?? { dx: 0, dy: 0 };
      props.onMoveCard(drag.id, { dx: before.dx + delta.dx, dy: before.dy + delta.dy });
      // The query cache tells its readers in a timeout, so let go of the card just after it.
      setTimeout(release, 0);
      return;
    }
    if (drag.moved) return;
    if (drag.id) onSelect(selectedTicket === drag.id ? null : { type: 'ticket', id: drag.id });
    else if (drag.linkKey) {
      const [blockerId, blockedId] = drag.linkKey.split('>');
      props.onUnlink(blockerId, blockedId);
    } else onSelect(null);
  };

  const zoomBy = (change: (k: number) => number) => {
    const el = rootRef.current;
    const c = cameraRef.current;
    if (el && c) moveCamera(zoomed(c, change(c.k), el.clientWidth / 2, el.clientHeight / 2));
  };
  const fit = () => {
    const el = rootRef.current;
    if (el) moveCamera(fitCamera(fresh.size, el.clientWidth, el.clientHeight));
  };

  return (
    <div
      ref={rootRef}
      className={`view board ${boardStyle} ${panning ? 'pan' : ''}`}
      role="region"
      aria-label="Dependency board"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClick={(e) => {
        const id = (e.target as Element).closest<HTMLElement>('[data-project]')?.dataset.project;
        if (id) onProjectButton(id);
      }}
    >
      <div ref={dotsRef} className="dots" />
      <div ref={worldRef} className="world">
        <World
          graph={graph}
          boardStyle={boardStyle}
          layout={layout}
          live={live}
          newLink={newLink}
          tickets={tickets}
          selectedTicket={selectedTicket}
          area={area}
          onOpen={openTicket}
        />
      </div>

      {graph.tickets.length === 0 && graph.projects.length === 0 && (
        <div className="center">
          <h2>No projects yet</h2>
          <p className="note">Add a project to see its tickets and how they depend on each other.</p>
        </div>
      )}

      <div className="key-box">
        <span>
          <svg>
            <path d="M2 4H32" stroke="var(--ok)" strokeWidth="3" />
          </svg>
          Finished
        </span>
        <span>
          <svg>
            <path d="M2 4H32" stroke="var(--wire)" strokeWidth="2" strokeDasharray="3 5" />
            <path d="M2 4H18" stroke="var(--info)" strokeWidth="3" />
          </svg>
          Filled to % done
        </span>
        <span>
          <svg>
            <path d="M2 4H32" stroke="var(--wire)" strokeWidth="2" strokeDasharray="3 5" />
          </svg>
          Not started
        </span>
      </div>

      <button
        type="button"
        className="fab"
        aria-label={toolsOpen ? 'Close board tools' : 'Open board tools'}
        aria-expanded={toolsOpen}
        aria-controls="tb-tools"
        onClick={() => setToolsOpen((open) => !open)}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path d="M8 2.5v11M2.5 8h11" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </button>
      <div
        id="tb-tools"
        className={toolsOpen ? 'tools open' : 'tools'}
        role="toolbar"
        aria-label="Board tools"
        // Zoom and Undo are often used a few times in a row, so they leave the tools open.
        onClick={(e) => {
          if ((e.target as Element).closest('[data-close]')) setToolsOpen(false);
        }}
      >
        {props.onAddTicket && (
          <button type="button" className="btn main wide" data-close onClick={props.onAddTicket}>
            Add ticket
          </button>
        )}
        {props.onAddProject && (
          <button type="button" className="btn wide" data-close onClick={props.onAddProject}>
            Add project
          </button>
        )}
        <button type="button" className="btn" aria-label="Zoom out" onClick={() => zoomBy(() => 1 / 1.2)}>
          −
        </button>
        <button
          type="button"
          className="btn zoom"
          aria-label="Reset zoom to 100%"
          onClick={() => zoomBy((k) => 1 / k)}
        >
          {zoom}%
        </button>
        <button type="button" className="btn" aria-label="Zoom in" onClick={() => zoomBy(() => 1.2)}>
          +
        </button>
        <button type="button" className="btn wide" data-close onClick={fit}>
          Fit all
        </button>
        {props.onTidy && (
          <>
            <button type="button" className="btn wide" data-close onClick={props.onTidy}>
              Tidy up
            </button>
            <button
              type="button"
              className="btn wide"
              disabled={!props.canUndo}
              onClick={props.onUndo}
            >
              Undo
            </button>
          </>
        )}
      </div>
    </div>
  );
}
