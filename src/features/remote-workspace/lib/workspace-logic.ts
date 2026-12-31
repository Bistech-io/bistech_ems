import { LABELS, type VisualState } from '@/components/remote-workspace-visuals';
import type { OrgZone, RemoteDesk, ShiftConfig, ZoneTreeNode } from '../types';

export const PLAYFUL_BRB_LINES = [
  'Be right back… any second now',
  'Almost back, promise!',
  'On my way back…',
  'Brb (for real this time)',
] as const;

export const SLEEP_GRACE_MINUTES = 30;
export const ACTIVE_LOOP_SECONDS = 12;

export function deterministicHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

/**
 * Maps an employeeId deterministically into [-12, 0) seconds so active work loops stay out of sync.
 */
export function computeAnimationDelaySec(employeeId: string): number {
  const hash = deterministicHash(employeeId);
  const fraction = (hash % 1200) / 100; // [0, 11.99]
  return Number((-fraction).toFixed(2));
}

function getZonedDateParts(
  instant: Date,
  timezone: string,
): { dateStr: string; minutesSinceMidnight: number } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = formatter.formatToParts(instant);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }

  const hour = Number(map.hour ?? 0) % 24;
  const minute = Number(map.minute ?? 0);
  return {
    dateStr: `${map.year}-${map.month}-${map.day}`,
    minutesSinceMidnight: hour * 60 + minute,
  };
}

function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function parseHhMm(hhmm: string): { hour: number; minute: number } {
  const [hStr, mStr] = hhmm.split(':');
  const hour = Number(hStr);
  const minute = Number(mStr ?? 0);
  if (Number.isNaN(hour) || Number.isNaN(minute)) {
    return { hour: 18, minute: 30 };
  }
  return { hour, minute };
}

function zonedDateTimeToUtcMs(isoDate: string, hhmm: string, timezone: string): number {
  const [year, month, day] = isoDate.split('-').map(Number);
  const { hour, minute } = parseHhMm(hhmm);
  const targetMinutes = hour * 60 + minute;

  let instantMs = Date.UTC(year ?? 2026, (month ?? 1) - 1, day ?? 1, hour, minute, 0, 0);

  for (let i = 0; i < 2; i += 1) {
    const parts = getZonedDateParts(new Date(instantMs), timezone);
    let dayDiff = 0;
    if (parts.dateStr > isoDate) dayDiff = 1;
    else if (parts.dateStr < isoDate) dayDiff = -1;
    const actualMinutes = parts.minutesSinceMidnight + dayDiff * 24 * 60;
    const diffMinutes = actualMinutes - targetMinutes;
    if (diffMinutes === 0) break;
    instantMs -= diffMinutes * 60_000;
  }

  return instantMs;
}

/**
 * Computes the first `(shiftEnd + 30 min)` instant strictly after `statusUpdatedAt`.
 * Works for standard daytime shifts as well as shifts that cross midnight.
 */
export function computeSleepAtMs(statusUpdatedAtIso: string, shift: ShiftConfig): number {
  const statusMs = Date.parse(statusUpdatedAtIso);
  if (Number.isNaN(statusMs)) return Number.POSITIVE_INFINITY;

  const tz = shift.timezone || 'Asia/Dhaka';
  const { dateStr: statusDateIso } = getZonedDateParts(new Date(statusMs), tz);

  let dateCursor = statusDateIso;
  let sleepAtMs = zonedDateTimeToUtcMs(dateCursor, shift.end, tz) + SLEEP_GRACE_MINUTES * 60_000;

  let guard = 0;
  while (sleepAtMs <= statusMs && guard < 3) {
    dateCursor = addDaysIso(dateCursor, 1);
    sleepAtMs = zonedDateTimeToUtcMs(dateCursor, shift.end, tz) + SLEEP_GRACE_MINUTES * 60_000;
    guard += 1;
  }

  return sleepAtMs;
}

export function deriveVisualState(
  desk: Pick<RemoteDesk, 'status' | 'statusUpdatedAt'>,
  shift: ShiftConfig,
  correctedNowMs: number,
): VisualState {
  const sleepAtMs = computeSleepAtMs(desk.statusUpdatedAt, shift);
  if (correctedNowMs >= sleepAtMs) {
    return 'sleeping';
  }
  return desk.status;
}

export function computeBrbDisplay(
  employeeId: string,
  brbUntilIso: string | null,
  correctedNowMs: number,
): { remainingMinutes: number | null; signText: string; isPlayful: boolean } {
  if (!brbUntilIso) {
    return { remainingMinutes: null, signText: 'Be right back', isPlayful: false };
  }
  const untilMs = Date.parse(brbUntilIso);
  if (Number.isNaN(untilMs)) {
    return { remainingMinutes: null, signText: 'Be right back', isPlayful: false };
  }

  const remainingMs = untilMs - correctedNowMs;
  if (remainingMs > 0) {
    // Allow up to 2s of HTTP RTT clock-skew jitter so selecting "15 min" never flashes "Back in 16 min".
    const mins = Math.max(1, Math.ceil((remainingMs - 2_000) / 60_000));
    return {
      remainingMinutes: mins,
      signText: `Back in ${mins} min`,
      isPlayful: false,
    };
  }

  const lineIndex = deterministicHash(`${employeeId}:${brbUntilIso}`) % PLAYFUL_BRB_LINES.length;
  return {
    remainingMinutes: 0,
    signText: PLAYFUL_BRB_LINES[lineIndex]!,
    isPlayful: true,
  };
}

export function getActiveTalkText(
  desk: Pick<RemoteDesk, 'talkText' | 'talkUntil'>,
  correctedNowMs: number,
): string | null {
  if (!desk.talkText || !desk.talkUntil) return null;
  const untilMs = Date.parse(desk.talkUntil);
  if (Number.isNaN(untilMs) || correctedNowMs >= untilMs) return null;
  return desk.talkText;
}

export function getActiveNoteText(
  desk: Pick<RemoteDesk, 'note' | 'noteExpiresAt'>,
  correctedNowMs: number,
): string | null {
  if (!desk.note) return null;
  if (!desk.noteExpiresAt) return desk.note;
  const expiresMs = Date.parse(desk.noteExpiresAt);
  if (Number.isNaN(expiresMs) || correctedNowMs >= expiresMs) return null;
  return desk.note;
}

/**
 * Finds the earliest upcoming talk expiry across all desks so a single timeout can expire bubbles cleanly.
 */
export function getEarliestTalkExpiryMs(
  desks: readonly RemoteDesk[],
  correctedNowMs: number,
): number | null {
  let earliest: number | null = null;
  for (const desk of desks) {
    if (!desk.talkText || !desk.talkUntil) continue;
    const untilMs = Date.parse(desk.talkUntil);
    if (Number.isNaN(untilMs) || untilMs <= correctedNowMs) continue;
    if (earliest === null || untilMs < earliest) {
      earliest = untilMs;
    }
  }
  return earliest;
}

/**
 * Builds nested hierarchy zones from `zones` and `desks`, hides empty branches,
 * orders desks within each zone by `reservedAt` ascending, and appends a `General` zone if needed.
 */
export function buildZoneTree(
  zones: readonly OrgZone[],
  desks: readonly RemoteDesk[],
): { roots: ZoneTreeNode[]; unitPathByZoneId: Map<string, string> } {
  const zoneById = new Map<string, OrgZone>();
  for (const z of zones) {
    zoneById.set(z.id, z);
  }

  const unitPathByZoneId = new Map<string, string>();
  const resolvePath = (id: string): string => {
    const cached = unitPathByZoneId.get(id);
    if (cached) return cached;
    const parts: string[] = [];
    const seen = new Set<string>();
    let cursor: OrgZone | undefined = zoneById.get(id);
    while (cursor && !seen.has(cursor.id)) {
      seen.add(cursor.id);
      parts.unshift(cursor.name);
      cursor = cursor.parentId ? zoneById.get(cursor.parentId) : undefined;
    }
    const label = parts.join(' › ');
    unitPathByZoneId.set(id, label);
    return label;
  };
  for (const z of zones) {
    resolvePath(z.id);
  }

  const sortedDesks = [...desks].sort((a, b) => {
    const diff = Date.parse(a.reservedAt) - Date.parse(b.reservedAt);
    if (diff !== 0) return diff;
    return a.employeeId.localeCompare(b.employeeId);
  });

  const desksByZone = new Map<string, RemoteDesk[]>();
  const generalDesks: RemoteDesk[] = [];

  for (const desk of sortedDesks) {
    if (desk.orgUnitId && zoneById.has(desk.orgUnitId)) {
      const list = desksByZone.get(desk.orgUnitId) ?? [];
      list.push(desk);
      desksByZone.set(desk.orgUnitId, list);
    } else {
      generalDesks.push(desk);
    }
  }

  const childrenByParent = new Map<string | null, OrgZone[]>();
  for (const zone of zones) {
    const parentKey = zone.parentId && zoneById.has(zone.parentId) ? zone.parentId : null;
    const list = childrenByParent.get(parentKey) ?? [];
    list.push(zone);
    childrenByParent.set(parentKey, list);
  }

  const sortZones = (items: OrgZone[]): OrgZone[] =>
    [...items].sort((a, b) => {
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.name.localeCompare(b.name);
    });

  const buildNode = (zone: OrgZone): ZoneTreeNode | null => {
    const ownDesks = desksByZone.get(zone.id) ?? [];
    const childZones = sortZones(childrenByParent.get(zone.id) ?? []);
    const builtChildren = childZones
      .map(buildNode)
      .filter((child): child is ZoneTreeNode => child !== null);

    const totalDeskCount =
      ownDesks.length + builtChildren.reduce((sum, child) => sum + child.totalDeskCount, 0);

    if (totalDeskCount === 0) {
      return null;
    }

    return {
      id: zone.id,
      name: zone.name,
      parentId: zone.parentId,
      sortOrder: zone.sortOrder,
      desks: ownDesks,
      children: builtChildren,
      totalDeskCount,
    };
  };

  const roots = sortZones(childrenByParent.get(null) ?? [])
    .map(buildNode)
    .filter((node): node is ZoneTreeNode => node !== null);

  if (generalDesks.length > 0) {
    roots.push({
      id: '__general__',
      name: 'General',
      parentId: null,
      sortOrder: Number.MAX_SAFE_INTEGER,
      isGeneral: true,
      desks: generalDesks,
      children: [],
      totalDeskCount: generalDesks.length,
    });
  }

  return { roots, unitPathByZoneId };
}

export function buildDeskAriaLabel(params: {
  desk: RemoteDesk;
  visualState: VisualState;
  unitPath: string;
  brbMinutes: number | null;
  brbSignText?: string;
  talkText: string | null;
  noteText: string | null;
}): string {
  const { desk, visualState, unitPath, brbMinutes, brbSignText, talkText, noteText } = params;
  const parts: string[] = [desk.displayName];
  if (desk.designation) parts.push(desk.designation);
  if (unitPath) parts.push(unitPath);

  if (visualState === 'brb') {
    if (brbMinutes !== null && brbMinutes > 0) {
      parts.push(`Be right back, back in ${brbMinutes} ${brbMinutes === 1 ? 'minute' : 'minutes'}`);
    } else if (brbSignText) {
      parts.push(`Be right back, ${brbSignText}`);
    } else {
      parts.push('Be right back');
    }
  } else {
    parts.push(LABELS[visualState]);
  }

  let label = `${parts.join(', ')}.`;
  if (talkText) label += ` Saying: ${talkText}`;
  if (noteText) label += ` Note: ${noteText}`;
  return label;
}
