export type AttendancePopupMode = 'check-in' | 'check-out';

export interface AttendancePopupWindowInput {
  now: Date;
  timezone: string;
  workStart: string; // HH:mm
  workEnd: string; // HH:mm
  hasCheckedIn: boolean;
  hasCheckedOut: boolean;
  isWeekendToday?: boolean;
}

const WEEKEND_SHORT_NAMES = new Set(['Fri', 'Sat']);

export function parseTimeToMinutes(hhmm: string): number | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(hhmm.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (Number.isNaN(hours) || Number.isNaN(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }
  return hours * 60 + minutes;
}

export function format24hTo12h(hhmm: string): string {
  const mins = parseTimeToMinutes(hhmm);
  if (mins === null) return hhmm;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

export function getZonedClockParts(
  now: Date,
  timezone: string,
): { minutesOfDay: number; weekdayShort: string; formattedTime: string } {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);

    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const hour = Number(map.hour ?? 0) % 24;
    const minute = Number(map.minute ?? 0);
    const weekdayShort = map.weekday ?? '';
    const formattedTime = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(now);

    return {
      minutesOfDay: hour * 60 + minute,
      weekdayShort,
      formattedTime,
    };
  } catch {
    const hour = now.getHours();
    const minute = now.getMinutes();
    const weekdayShort = new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(now);
    const formattedTime = new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(now);

    return {
      minutesOfDay: hour * 60 + minute,
      weekdayShort,
      formattedTime,
    };
  }
}

/**
 * Returns true once the current wall-clock time in the organization timezone
 * has reached or passed `workStart` (HH:mm). Before office hours start,
 * employees who have not checked in yet should not be labeled "Not Checked In".
 */
export function hasOfficeHoursStarted(
  now: Date,
  timezone: string,
  workStart: string,
): boolean {
  const startMin = parseTimeToMinutes(workStart);
  if (startMin === null) return true;
  const { minutesOfDay } = getZonedClockParts(now, timezone);
  return minutesOfDay >= startMin;
}

/**
 * Determines whether the Check-In or Check-Out popup should appear right now:
 * - Check-In: from 30 minutes before workStart until workEnd, ONLY if not checked in yet (and not weekend).
 * - Check-Out: from workEnd until 60 minutes after workEnd, ONLY if checked in and not checked out yet.
 */
export function evaluateAttendancePopupMode(
  input: AttendancePopupWindowInput,
): AttendancePopupMode | null {
  const startMin = parseTimeToMinutes(input.workStart);
  const endMin = parseTimeToMinutes(input.workEnd);
  if (startMin === null || endMin === null) return null;

  const { minutesOfDay, weekdayShort } = getZonedClockParts(input.now, input.timezone);
  const isWeekend = input.isWeekendToday ?? WEEKEND_SHORT_NAMES.has(weekdayShort);

  // Check-In and Check-Out popups are disabled on weekends
  if (isWeekend) {
    return null;
  }

  // Check-Out window: [workEnd, workEnd + 60 min] when already checked in and not checked out
  if (input.hasCheckedIn && !input.hasCheckedOut) {
    const checkOutWindowEnd = endMin + 60;
    if (minutesOfDay >= endMin && minutesOfDay <= checkOutWindowEnd) {
      return 'check-out';
    }
    return null;
  }

  // Already checked in & checked out -> never show popup
  if (input.hasCheckedIn) {
    return null;
  }

  // Check-In window: [workStart - 30 min, workEnd] when not checked in yet
  const checkInWindowStart = Math.max(0, startMin - 30);
  if (minutesOfDay >= checkInWindowStart && minutesOfDay <= endMin) {
    return 'check-in';
  }

  return null;
}
