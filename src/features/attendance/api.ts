import { z } from 'zod';
import { successEnvelopeSchema } from '@ems/contracts';
import { apiRequest } from '@/lib/api/client';
import { REFERENCE_STALE_MS } from '@/lib/api/stale-times';
import type { OrganizationShiftSettings } from './types';
export type { OrganizationShiftSettings };

export const attendanceRecordDtoSchema = z.object({
  id: z.string().nullable(),
  workDate: z.string(),
  checkInAt: z.string().nullable(),
  checkOutAt: z.string().nullable().optional(),
  status: z.enum(['present', 'late', 'first_day', 'absent']),
  source: z.enum(['web', 'hr_correction']).nullable(),
  lateMinutes: z.number(),
  note: z.string().nullable(),
  isDerived: z.boolean(),
});

export type AttendanceRecordDto = z.infer<typeof attendanceRecordDtoSchema>;

export const todayAttendanceDtoSchema = z.object({
  workDate: z.string(),
  status: z.enum(['present', 'late', 'first_day', 'absent', 'not_checked_in']),
  checkInAt: z.string().nullable(),
  checkOutAt: z.string().nullable().optional(),
  lateMinutes: z.number(),
  source: z.enum(['web', 'hr_correction']).nullable(),
});

export const monthlySummaryDtoSchema = z.object({
  presentDays: z.number(),
  lateDays: z.number(),
  absentDays: z.number(),
  expectedWorkingDays: z.number(),
  attendanceRatePercent: z.number(),
});

export const attendanceNetworkStatusSchema = z.object({
  isRestricted: z.boolean(),
  isAllowed: z.boolean(),
});

export const attendanceBoardDataSchema = z.object({
  timezone: z.string(),
  workStart: z.string(),
  graceMinutes: z.number(),
  workEnd: z.string(),
  from: z.string(),
  to: z.string(),
  networkStatus: attendanceNetworkStatusSchema.optional(),
  today: todayAttendanceDtoSchema,
  summary: monthlySummaryDtoSchema,
  records: z.array(attendanceRecordDtoSchema),
});

export type AttendanceBoardData = z.infer<typeof attendanceBoardDataSchema>;

export const attendanceBoardResponseSchema = successEnvelopeSchema(attendanceBoardDataSchema);
export const checkInResponseSchema = successEnvelopeSchema(attendanceRecordDtoSchema);
export const checkOutResponseSchema = successEnvelopeSchema(attendanceRecordDtoSchema);

export const organizationSettingsDataSchema = z.object({
  timezone: z.string().default('Asia/Dhaka'),
  workStart: z.string().default('10:00'),
  workEnd: z.string().default('18:30'),
  graceMinutes: z.number().default(15),
  weekendDays: z.array(z.number()).default([5, 6]),
  dayOverrides: z.record(z.string(), z.enum(['working', 'weekend'])).default({}),
  allowedOfficeIps: z.array(z.string()).default([]),
  ipRestrictionEnabled: z.boolean().default(false),
  currentIp: z.string().nullable().default(null),
});

export const DEFAULT_WEEKEND_DAYS: readonly number[] = [5, 6];

export function isOrgWeekendDateKey(
  dateKey: string,
  settings?: Pick<OrganizationShiftSettings, 'weekendDays' | 'dayOverrides'> | null,
): boolean {
  const override = settings?.dayOverrides?.[dateKey];
  if (override === 'weekend') return true;
  if (override === 'working') return false;
  const [y, m, d] = dateKey.split('-').map(Number);
  const weekday = new Date(y, (m || 1) - 1, d || 1).getDay();
  const weekendDays =
    settings?.weekendDays && settings.weekendDays.length > 0
      ? settings.weekendDays
      : DEFAULT_WEEKEND_DAYS;
  return weekendDays.includes(weekday);
}

export const organizationSettingsResponseSchema = successEnvelopeSchema(
  organizationSettingsDataSchema,
);

export async function fetchMyAttendanceBoard(params?: {
  from?: string;
  to?: string;
}): Promise<AttendanceBoardData> {
  const search = new URLSearchParams();
  if (params?.from) search.set('from', params.from);
  if (params?.to) search.set('to', params.to);
  const qs = search.toString();
  const path = qs ? `/attendance/me?${qs}` : '/attendance/me';

  const res = await apiRequest(path, {
    method: 'GET',
    schema: attendanceBoardResponseSchema,
  });
  return res.data;
}

const myFirstCheckInResponseSchema = successEnvelopeSchema(
  z.object({ firstCheckInDate: z.string().nullable() }),
);

export async function fetchMyFirstCheckInDate(): Promise<string | null> {
  const res = await apiRequest('/attendance/me/first-check-in', {
    method: 'GET',
    schema: myFirstCheckInResponseSchema,
  });
  return res.data.firstCheckInDate;
}

export async function queryHasUserEverCheckedIn(): Promise<boolean> {
  const firstDate = await fetchMyFirstCheckInDate();
  return firstDate !== null;
}


export async function postCheckIn(note?: string): Promise<AttendanceRecordDto> {
  const res = await apiRequest('/attendance/check-in', {
    method: 'POST',
    body: note ? { note } : {},
    schema: checkInResponseSchema,
  });
  return res.data;
}

export async function postCheckOut(note?: string): Promise<AttendanceRecordDto> {
  const res = await apiRequest('/attendance/check-out', {
    method: 'POST',
    body: note ? { note } : {},
    schema: checkOutResponseSchema,
  });
  return res.data;
}

export const orgAttendanceListItemSchema = z.object({
  id: z.string().nullable().optional(),
  workDate: z.string(),
  checkInAt: z.string().nullable().optional(),
  checkOutAt: z.string().nullable().optional(),
  status: z.enum(['present', 'late', 'first_day', 'absent']),
  source: z.enum(['web', 'hr_correction']).nullable().optional(),
  lateMinutes: z.number().default(0),
  note: z.string().nullable().optional(),
  isDerived: z.boolean().default(false),
  employee: z
    .object({
      id: z.string(),
      employeeCode: z.string(),
      fullName: z.string(),
      department: z.object({ id: z.string(), name: z.string() }),
      designation: z.object({ id: z.string(), title: z.string() }),
    })
    .optional(),
  employeeId: z.string().optional(),
});

export type OrgAttendanceListItem = z.infer<typeof orgAttendanceListItemSchema>;
const orgAttendanceRangeResponseSchema = successEnvelopeSchema(
  z.array(orgAttendanceListItemSchema),
);

export async function fetchOrgAttendanceRange(params: {
  from: string;
  to: string;
  employeeId?: string;
  departmentId?: string;
  status?: 'present' | 'late' | 'first_day' | 'absent';
  limit?: number;
}): Promise<OrgAttendanceListItem[]> {
  const search = new URLSearchParams();
  search.set('from', params.from);
  search.set('to', params.to);
  if (params.employeeId) search.set('employeeId', params.employeeId);
  if (params.departmentId) search.set('departmentId', params.departmentId);
  if (params.status) search.set('status', params.status);
  search.set('limit', String(params.limit ?? 100));

  const res = await apiRequest(`/attendance?${search.toString()}`, {
    method: 'GET',
    schema: orgAttendanceRangeResponseSchema,
  });
  return res.data;
}

const firstCheckInsResponseSchema = successEnvelopeSchema(
  z.array(z.object({ employeeId: z.string(), firstCheckInDate: z.string() })),
);

export async function fetchEmployeeFirstCheckInDate(employeeId: string): Promise<string | null> {
  const res = await apiRequest(
    `/attendance/first-check-ins?employeeId=${encodeURIComponent(employeeId)}`,
    { method: 'GET', schema: firstCheckInsResponseSchema },
  );
  return res.data[0]?.firstCheckInDate ?? null;
}

/** First ever check-in date by employee id, for every employee the user may see. */
export async function fetchOrgFirstCheckInDates(): Promise<Record<string, string>> {
  const res = await apiRequest('/attendance/first-check-ins', {
    method: 'GET',
    schema: firstCheckInsResponseSchema,
  });
  return Object.fromEntries(res.data.map((row) => [row.employeeId, row.firstCheckInDate]));
}

export async function fetchOrganizationSettings(): Promise<OrganizationShiftSettings> {
  const res = await apiRequest('/organization/settings', {
    method: 'GET',
    staleTimeMs: REFERENCE_STALE_MS,
    schema: organizationSettingsResponseSchema,
  });
  return res.data;
}

export type OrganizationSettingsPatchPayload = Omit<
  Partial<OrganizationShiftSettings>,
  'dayOverrides'
> & {
  dayOverrides?: Record<string, 'working' | 'weekend' | null>;
};

export async function patchOrganizationSettings(
  payload: OrganizationSettingsPatchPayload,
): Promise<OrganizationShiftSettings> {
  const res = await apiRequest('/organization/settings', {
    method: 'PATCH',
    body: payload,
    schema: organizationSettingsResponseSchema,
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ems:shift-updated', { detail: res.data }));
  }
  return res.data;
}
