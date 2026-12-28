import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import {
  fetchEmployeeFirstCheckInDate,
  fetchMyFirstCheckInDate,
  fetchOrgFirstCheckInDates,
} from '@/features/attendance/api';

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function ok(data: unknown) {
  return HttpResponse.json({ success: true, message: 'ok', data, meta: null });
}

describe('first check-in dates', () => {
  it('reads the signed-in employee date, including when there is none', async () => {
    server.use(
      http.get('/api/v1/attendance/me/first-check-in', () => ok({ firstCheckInDate: '2026-11-01' })),
    );
    expect(await fetchMyFirstCheckInDate()).toBe('2026-11-01');

    server.use(
      http.get('/api/v1/attendance/me/first-check-in', () => ok({ firstCheckInDate: null })),
    );
    expect(await fetchMyFirstCheckInDate()).toBeNull();
  });

  it('maps dates by employee and filters to one employee', async () => {
    const rows = [
      { employeeId: 'emp-1', firstCheckInDate: '2026-11-01' },
      { employeeId: 'emp-2', firstCheckInDate: '2026-11-15' },
    ];
    server.use(
      http.get('/api/v1/attendance/first-check-ins', ({ request }) => {
        const id = new URL(request.url).searchParams.get('employeeId');
        return ok(id ? rows.filter((row) => row.employeeId === id) : rows);
      }),
    );

    expect(await fetchOrgFirstCheckInDates()).toEqual({
      'emp-1': '2026-11-01',
      'emp-2': '2026-11-15',
    });
    expect(await fetchEmployeeFirstCheckInDate('emp-2')).toBe('2026-11-15');
    expect(await fetchEmployeeFirstCheckInDate('emp-3')).toBeNull();
  });
});
