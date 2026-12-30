export interface TicketLink {
  blockerId: string;
  blockedId: string;
}

function neighbours(links: readonly TicketLink[], direction: 'before' | 'after') {
  const map = new Map<string, string[]>();
  for (const { blockerId, blockedId } of links) {
    const [from, to] = direction === 'after' ? [blockerId, blockedId] : [blockedId, blockerId];
    map.set(from, [...(map.get(from) ?? []), to]);
  }
  return map;
}

function walk(start: string, next: Map<string, string[]>): Set<string> {
  const seen = new Set([start]);
  const queue = [start];
  while (queue.length > 0) {
    for (const id of next.get(queue.pop()!) ?? []) {
      if (!seen.has(id)) {
        seen.add(id);
        queue.push(id);
      }
    }
  }
  return seen;
}

/** The ticket, everything it waits for and everything that waits for it. */
export function chainOf(id: string, links: readonly TicketLink[]): Set<string> {
  return new Set([
    ...walk(id, neighbours(links, 'before')),
    ...walk(id, neighbours(links, 'after')),
  ]);
}

/** True when "blocked waits for blocker" would make tickets wait for each other. */
export function wouldLoop(
  blockerId: string,
  blockedId: string,
  links: readonly TicketLink[],
): boolean {
  return walk(blockedId, neighbours(links, 'after')).has(blockerId);
}
