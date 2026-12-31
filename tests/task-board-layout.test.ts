import { describe, expect, it } from 'vitest';
import { chainOf, wouldLoop } from '@/features/task-board/lib/graph';
import {
  CARD_SIZE,
  freeSpot,
  layoutBoard,
  pointAt,
  reroute,
  segmentsOf,
  sketchLines,
  type BoardLayout,
  type BoardStyle,
  type LayoutInput,
} from '@/features/task-board/lib/layout';

/** Repeatable random numbers, so a failure can be reproduced. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

function sampleBoard(style: BoardStyle, count = 60, seed = 7): LayoutInput {
  const random = seeded(seed);
  const departments = ['d1', 'd2', 'd3'].map((id) => ({ id, name: id }));
  const projects = Array.from({ length: 5 }, (_, i) => ({
    id: `p${i}`,
    departmentId: `d${(i % 3) + 1}`,
    phases: ['Plan', 'Build', 'Test'].map((name) => ({ id: `p${i}-${name}`, name })),
  }));
  const tickets = Array.from({ length: count }, (_, i) => {
    const project = projects[Math.floor(random() * projects.length)];
    const waitsFor =
      i > 0 && random() < 0.75
        ? [...new Set([`t${Math.floor(random() * i)}`, `t${Math.floor(random() * i)}`])]
        : [];
    return {
      id: `t${i}`,
      projectId: project.id,
      phaseId: project.phases[Math.floor(random() * 3)].id,
      departmentId: project.departmentId,
      done: random() < 0.4,
      waitsFor,
    };
  });
  return { departments, projects, tickets, offsets: {}, style };
}

function linesThroughCards(board: BoardLayout): string[] {
  const [W, H] = CARD_SIZE[board.style];
  return Object.entries(board.paths).flatMap(([id, points]) =>
    segmentsOf(points).some((s) =>
      Object.values(board.positions).some(
        (c) => s[2] > c.x && s[0] < c.x + W && s[3] > c.y && s[1] < c.y + H,
      ),
    )
      ? [id]
      : [],
  );
}

function overlappingLines(board: BoardLayout): string[] {
  const lines = Object.entries(board.paths).map(([id, p]) => [id, segmentsOf(p)] as const);
  return lines.flatMap(([idA, a], i) =>
    lines.slice(i + 1).flatMap(([idB, b]) => {
      const overlap = a.some((s) =>
        b.some((u) => {
          const bothHorizontal = s[1] === s[3] && u[1] === u[3];
          const bothVertical = s[0] === s[2] && u[0] === u[2];
          if (bothHorizontal && Math.abs(s[1] - u[1]) < 1) {
            return Math.min(s[2], u[2]) - Math.max(s[0], u[0]) > 1;
          }
          if (bothVertical && Math.abs(s[0] - u[0]) < 1) {
            return Math.min(s[3], u[3]) - Math.max(s[1], u[1]) > 1;
          }
          return false;
        }),
      );
      return overlap ? [`${idA} / ${idB}`] : [];
    }),
  );
}

describe('board layout', () => {
  it.each(['flow', 'compact', 'fill'] as const)('keeps %s lines off cards and each other', (style) => {
    const board = layoutBoard(sampleBoard(style));
    expect(Object.keys(board.positions)).toHaveLength(60);
    expect(linesThroughCards(board)).toEqual([]);
    expect(overlappingLines(board)).toEqual([]);
  });

  it('uses only right angles', () => {
    for (const points of Object.values(layoutBoard(sampleBoard('flow')).paths)) {
      points.slice(1).forEach((p, i) => {
        expect(p[0] === points[i][0] || p[1] === points[i][1]).toBe(true);
      });
    }
  });

  it('keeps lines off cards after many random moves', () => {
    const random = seeded(21);
    const input = sampleBoard('flow', 30, 3);
    const board = layoutBoard(input);
    const offsets: Record<string, { dx: number; dy: number }> = {};
    const auto = { ...board.positions };
    for (let move = 0; move < 100; move++) {
      const id = `t${Math.floor(random() * 30)}`;
      const now = board.positions[id];
      const spot = freeSpot(board, id, now.x + random() * 900 - 450, now.y + random() * 900 - 450);
      board.positions[id] = spot;
      offsets[id] = { dx: spot.x - auto[id].x, dy: spot.y - auto[id].y };
    }
    const moved = layoutBoard({ ...input, offsets });
    expect(linesThroughCards(moved)).toEqual([]);
  });

  it('changes only lines that the moved card touches', () => {
    const board = layoutBoard(sampleBoard('flow'));
    const id = Object.keys(board.paths)[0].split('>')[0];
    const positions = {
      ...board.positions,
      [id]: { x: board.positions[id].x - 4000, y: board.positions[id].y },
    };
    const paths = reroute({ ...board, positions }, [id]);
    for (const key of Object.keys(board.paths)) {
      if (!key.split('>').includes(id)) expect(paths[key]).toBe(board.paths[key]);
    }
  });

  it('drops a card beside another one, not on top', () => {
    const board = layoutBoard(sampleBoard('flow'));
    const target = board.positions.t1;
    const spot = freeSpot(board, 't0', target.x, target.y);
    const [W, H] = CARD_SIZE.flow;
    expect(Math.abs(spot.x - target.x) >= W || Math.abs(spot.y - target.y) >= H).toBe(true);
  });

  it('survives links that loop', () => {
    const input = sampleBoard('flow', 2);
    input.tickets[0] = { ...input.tickets[0], waitsFor: ['t1'] };
    input.tickets[1] = { ...input.tickets[0], id: 't1', waitsFor: ['t0'] };
    expect(Object.keys(layoutBoard(input).paths)).toHaveLength(2);
  });

  it('keeps long lines off the cards on a large board', () => {
    const board = layoutBoard(sampleBoard('flow', 200));
    const { x, y } = board.positions.t20;
    const spot = freeSpot(board, 't20', x + 200, y + 150);
    const positions = { ...board.positions, t20: spot };
    const paths = reroute({ ...board, positions }, ['t20']);
    expect(linesThroughCards({ ...board, positions, paths })).toEqual([]);
  });

  it('sketches only the lines of the moving card', () => {
    const board = layoutBoard(sampleBoard('flow'));
    const own = Object.keys(board.paths).filter((id) => id.split('>').includes('t5'));
    const sketched = sketchLines(board, 't5');
    expect(own.length).toBeGreaterThan(0);
    for (const id of Object.keys(board.paths)) {
      expect(sketched[id] === board.paths[id]).toBe(!own.includes(id));
    }
  });

  it('finds the fill point along a line', () => {
    expect(
      pointAt(
        [
          [0, 0],
          [0, 50],
          [50, 50],
        ],
        75,
      ),
    ).toEqual([25, 50]);
  });
});

describe('ticket links', () => {
  const links = [
    { blockerId: 'a', blockedId: 'b' },
    { blockerId: 'b', blockedId: 'c' },
    { blockerId: 'x', blockedId: 'c' },
  ];
  it('finds the whole chain without unrelated tickets', () => {
    expect([...chainOf('b', links)].sort()).toEqual(['a', 'b', 'c']);
  });
  it('spots a loop before it is saved', () => {
    expect(wouldLoop('c', 'a', links)).toBe(true);
    expect(wouldLoop('a', 'a', links)).toBe(true);
    expect(wouldLoop('a', 'x', links)).toBe(false);
  });
});
