import { describe, expect, it } from 'vitest';
import {
  deriveEmployeeLiveStatus,
  LIVE_STATUS_STYLES,
} from '@/features/employees/components/employees-dashboard';

describe('deriveEmployeeLiveStatus', () => {
  const duringWorkHours = new Date('2026-12-07T14:00:00');
  const afterWorkHours = new Date('2026-12-07T19:30:00');

  it('marks an employee as unavailable immediately after checkout during work hours', () => {
    const status = deriveEmployeeLiveStatus({
      employmentStatus: 'active',
      attendance: {
        status: 'present',
        checkOutAt: '2026-12-07T13:15:00.000Z',
      },
      now: duringWorkHours,
      workEnd: '18:30',
    });

    expect(status).toBe('unavailable');
    expect(LIVE_STATUS_STYLES[status].label).toBe('Unavailable');
  });

  it('keeps an employee unavailable after checkout even after shift end', () => {
    const status = deriveEmployeeLiveStatus({
      employmentStatus: 'active',
      attendance: {
        status: 'late',
        checkOutAt: '2026-12-07T12:30:00.000Z',
      },
      now: afterWorkHours,
      workEnd: '18:30',
    });

    expect(status).toBe('unavailable');
  });

  it('marks an employee as available when checked in without checkout during work hours', () => {
    const status = deriveEmployeeLiveStatus({
      employmentStatus: 'active',
      attendance: {
        status: 'present',
        checkOutAt: null,
      },
      now: duringWorkHours,
      workEnd: '18:30',
    });

    expect(status).toBe('available');
  });

  it('marks an employee as arriving before check-in during work hours, and absent after shift end', () => {
    expect(
      deriveEmployeeLiveStatus({
        employmentStatus: 'active',
        attendance: null,
        now: duringWorkHours,
        workEnd: '18:30',
      }),
    ).toBe('arriving');

    expect(
      deriveEmployeeLiveStatus({
        employmentStatus: 'active',
        attendance: null,
        now: afterWorkHours,
        workEnd: '18:30',
      }),
    ).toBe('absent');
  });
});
