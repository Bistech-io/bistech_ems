import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as attendanceApi from '@/features/attendance/api';
import { AttendanceQuickPopup } from '@/features/attendance/components/attendance-quick-popup';
import {
  evaluateAttendancePopupMode,
  hasOfficeHoursStarted,
} from '@/features/attendance/lib/attendance-popup-window';
import * as authProvider from '@/providers/auth-provider';

vi.mock('@/providers/auth-provider', () => ({
  useAuth: vi.fn(),
}));

vi.mock('@/features/attendance/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/attendance/api')>();
  return {
    ...actual,
    fetchMyAttendanceBoard: vi.fn(),
    postCheckIn: vi.fn(),
    postCheckOut: vi.fn(),
  };
});

// Helper: creates a Date representing a wall-clock time in Asia/Dhaka (+06:00) on a Tuesday (2026-12-01)
function dhakaTime(hhmm: string, date = '2026-12-01'): Date {
  return new Date(`${date}T${hhmm}:00+06:00`);
}

describe('evaluateAttendancePopupMode timing windows', () => {
  const base = {
    timezone: 'Asia/Dhaka',
    workStart: '10:00',
    workEnd: '18:30',
  };

  it('does NOT appear before 30 minutes prior to shift start', () => {
    expect(
      evaluateAttendancePopupMode({
        ...base,
        now: dhakaTime('09:29'),
        hasCheckedIn: false,
        hasCheckedOut: false,
      }),
    ).toBeNull();
  });

  it('appears as check-in starting exactly 30 minutes before shift start', () => {
    expect(
      evaluateAttendancePopupMode({
        ...base,
        now: dhakaTime('09:30'),
        hasCheckedIn: false,
        hasCheckedOut: false,
      }),
    ).toBe('check-in');

    expect(
      evaluateAttendancePopupMode({
        ...base,
        now: dhakaTime('10:15'),
        hasCheckedIn: false,
        hasCheckedOut: false,
      }),
    ).toBe('check-in');
  });

  it('does NOT appear if already checked in during the work day', () => {
    expect(
      evaluateAttendancePopupMode({
        ...base,
        now: dhakaTime('09:50'),
        hasCheckedIn: true,
        hasCheckedOut: false,
      }),
    ).toBeNull();

    expect(
      evaluateAttendancePopupMode({
        ...base,
        now: dhakaTime('18:29'),
        hasCheckedIn: true,
        hasCheckedOut: false,
      }),
    ).toBeNull();
  });

  it('appears as check-out from workEnd until +1 hour after workEnd when checked in', () => {
    expect(
      evaluateAttendancePopupMode({
        ...base,
        now: dhakaTime('18:30'),
        hasCheckedIn: true,
        hasCheckedOut: false,
      }),
    ).toBe('check-out');

    expect(
      evaluateAttendancePopupMode({
        ...base,
        now: dhakaTime('19:30'),
        hasCheckedIn: true,
        hasCheckedOut: false,
      }),
    ).toBe('check-out');

    // 1 minute past the 1-hour checkout window -> hidden
    expect(
      evaluateAttendancePopupMode({
        ...base,
        now: dhakaTime('19:31'),
        hasCheckedIn: true,
        hasCheckedOut: false,
      }),
    ).toBeNull();
  });

  it('does NOT appear once already checked out', () => {
    expect(
      evaluateAttendancePopupMode({
        ...base,
        now: dhakaTime('18:45'),
        hasCheckedIn: true,
        hasCheckedOut: true,
      }),
    ).toBeNull();
  });

  it('does NOT show automatic check-in popup on Friday/Saturday weekends', () => {
    // 2026-12-04 is a Friday
    expect(
      evaluateAttendancePopupMode({
        ...base,
        now: dhakaTime('09:45', '2026-12-04'),
        hasCheckedIn: false,
        hasCheckedOut: false,
      }),
    ).toBeNull();
  });

  it('reports hasOfficeHoursStarted only at or after workStart', () => {
    expect(hasOfficeHoursStarted(dhakaTime('09:59'), 'Asia/Dhaka', '10:00')).toBe(false);
    expect(hasOfficeHoursStarted(dhakaTime('10:00'), 'Asia/Dhaka', '10:00')).toBe(true);
    expect(hasOfficeHoursStarted(dhakaTime('10:30'), 'Asia/Dhaka', '10:00')).toBe(true);
  });
});

describe('AttendanceQuickPopup component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();

    vi.mocked(authProvider.useAuth).mockReturnValue({
      user: {
        userId: 'u-emp',
        name: 'Saad Ferozee',
        email: 'saad@bistech.io',
        roles: ['employee'],
        permissions: {
          'attendance.self': 'own',
        },
      },
      session: {
        user: { id: 'u-emp', name: 'Saad Ferozee', email: 'saad@bistech.io' },
        employeeId: 'emp-1',
      },
      activeRole: 'employee',
      isLoading: false,
    } as unknown as ReturnType<typeof authProvider.useAuth>);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('opens check-in squircle popup 30m before shift start, prevents mistouch on short tap, and calls postCheckIn after 2.5s hold', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(dhakaTime('09:35'));

    vi.mocked(attendanceApi.fetchMyAttendanceBoard).mockResolvedValue({
      timezone: 'Asia/Dhaka',
      workStart: '10:00',
      workEnd: '18:30',
      graceMinutes: 15,
      from: '2026-12-01',
      to: '2026-12-31',
      today: {
        workDate: '2026-12-01',
        status: 'not_checked_in',
        checkInAt: null,
        checkOutAt: null,
        lateMinutes: 0,
        source: null,
      },
      summary: {
        presentDays: 0,
        lateDays: 0,
        absentDays: 0,
        expectedWorkingDays: 22,
        attendanceRatePercent: 0,
      },
      records: [],
    });

    vi.mocked(attendanceApi.postCheckIn).mockResolvedValue({
      id: 'att-1',
      workDate: '2026-12-01',
      checkInAt: '2026-12-01T03:35:00.000Z',
      checkOutAt: null,
      status: 'present',
      source: 'web',
      lateMinutes: 0,
      note: null,
      isDerived: false,
    });

    render(<AttendanceQuickPopup />);

    const checkInBtn = await screen.findByRole('button', {
      name: /Check In Now \(hold for 2\.5 seconds\)/i,
    });
    expect(checkInBtn).toBeInTheDocument();

    // Quick mistouch (< 2.5s) -> must NOT call postCheckIn and should show hold hint
    fireEvent.pointerDown(checkInBtn, { button: 0, pointerType: 'touch' });
    await act(async () => {
      vi.advanceTimersByTime(600);
    });
    fireEvent.pointerUp(checkInBtn);
    expect(attendanceApi.postCheckIn).not.toHaveBeenCalled();
    expect(screen.getByText(/Keep holding for 2\.5s to confirm/i)).toBeInTheDocument();

    // Full 2.5s hold -> triggers postCheckIn
    fireEvent.pointerDown(checkInBtn, { button: 0, pointerType: 'touch' });
    await act(async () => {
      vi.advanceTimersByTime(2600);
    });

    await waitFor(() => {
      expect(attendanceApi.postCheckIn).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/You’re Checked In!/i)).toBeInTheDocument();
    });
  });

  it('does NOT open popup when employee is already checked in during work hours', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(dhakaTime('10:05'));

    vi.mocked(attendanceApi.fetchMyAttendanceBoard).mockResolvedValue({
      timezone: 'Asia/Dhaka',
      workStart: '10:00',
      workEnd: '18:30',
      graceMinutes: 15,
      from: '2026-12-01',
      to: '2026-12-31',
      today: {
        workDate: '2026-12-01',
        status: 'present',
        checkInAt: '2026-12-01T03:50:00.000Z',
        checkOutAt: null,
        lateMinutes: 0,
        source: 'web',
      },
      summary: {
        presentDays: 1,
        lateDays: 0,
        absentDays: 0,
        expectedWorkingDays: 22,
        attendanceRatePercent: 100,
      },
      records: [],
    });

    render(<AttendanceQuickPopup />);

    await waitFor(() => {
      expect(attendanceApi.fetchMyAttendanceBoard).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens check-out squircle popup within 1 hour after shift end and calls postCheckOut on click', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(dhakaTime('18:45'));

    vi.mocked(attendanceApi.fetchMyAttendanceBoard).mockResolvedValue({
      timezone: 'Asia/Dhaka',
      workStart: '10:00',
      workEnd: '18:30',
      graceMinutes: 15,
      from: '2026-12-01',
      to: '2026-12-31',
      today: {
        workDate: '2026-12-01',
        status: 'present',
        checkInAt: '2026-12-01T03:55:00.000Z',
        checkOutAt: null,
        lateMinutes: 0,
        source: 'web',
      },
      summary: {
        presentDays: 1,
        lateDays: 0,
        absentDays: 0,
        expectedWorkingDays: 22,
        attendanceRatePercent: 100,
      },
      records: [],
    });

    vi.mocked(attendanceApi.postCheckOut).mockResolvedValue({
      id: 'att-1',
      workDate: '2026-12-01',
      checkInAt: '2026-12-01T03:55:00.000Z',
      checkOutAt: '2026-12-01T12:45:00.000Z',
      status: 'present',
      source: 'web',
      lateMinutes: 0,
      note: null,
      isDerived: false,
    });

    render(<AttendanceQuickPopup />);

    const checkOutBtn = await screen.findByRole('button', {
      name: /Check Out Now \(hold for 2\.5 seconds\)/i,
    });
    expect(checkOutBtn).toBeInTheDocument();

    fireEvent.pointerDown(checkOutBtn, { button: 0, pointerType: 'touch' });
    await act(async () => {
      vi.advanceTimersByTime(2600);
    });

    await waitFor(() => {
      expect(attendanceApi.postCheckOut).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/Checked Out Safely!/i)).toBeInTheDocument();
    });
  });

  it('does NOT show check-in popup when office IP restriction is enabled and user is outside the office', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(dhakaTime('09:40'));

    vi.mocked(attendanceApi.fetchMyAttendanceBoard).mockResolvedValue({
      timezone: 'Asia/Dhaka',
      workStart: '10:00',
      workEnd: '18:30',
      graceMinutes: 15,
      from: '2026-12-01',
      to: '2026-12-31',
      networkStatus: {
        isRestricted: true,
        isAllowed: false,
      },
      today: {
        workDate: '2026-12-01',
        status: 'not_checked_in',
        checkInAt: null,
        checkOutAt: null,
        lateMinutes: 0,
        source: null,
      },
      summary: {
        presentDays: 0,
        lateDays: 0,
        absentDays: 0,
        expectedWorkingDays: 22,
        attendanceRatePercent: 0,
      },
      records: [],
    });

    render(<AttendanceQuickPopup />);

    await waitFor(() => {
      expect(attendanceApi.fetchMyAttendanceBoard).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('does NOT show check-out popup when office IP restriction is enabled and user is outside the office', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(dhakaTime('18:45'));

    vi.mocked(attendanceApi.fetchMyAttendanceBoard).mockResolvedValue({
      timezone: 'Asia/Dhaka',
      workStart: '10:00',
      workEnd: '18:30',
      graceMinutes: 15,
      from: '2026-12-01',
      to: '2026-12-31',
      networkStatus: {
        isRestricted: true,
        isAllowed: false,
      },
      today: {
        workDate: '2026-12-01',
        status: 'present',
        checkInAt: '2026-12-01T03:55:00.000Z',
        checkOutAt: null,
        lateMinutes: 0,
        source: 'web',
      },
      summary: {
        presentDays: 1,
        lateDays: 0,
        absentDays: 0,
        expectedWorkingDays: 22,
        attendanceRatePercent: 100,
      },
      records: [],
    });

    render(<AttendanceQuickPopup />);

    await waitFor(() => {
      expect(attendanceApi.fetchMyAttendanceBoard).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('shows check-in popup when office IP restriction is enabled and user is on an allowed office IP', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(dhakaTime('09:40'));

    vi.mocked(attendanceApi.fetchMyAttendanceBoard).mockResolvedValue({
      timezone: 'Asia/Dhaka',
      workStart: '10:00',
      workEnd: '18:30',
      graceMinutes: 15,
      from: '2026-12-01',
      to: '2026-12-31',
      networkStatus: {
        isRestricted: true,
        isAllowed: true,
      },
      today: {
        workDate: '2026-12-01',
        status: 'not_checked_in',
        checkInAt: null,
        checkOutAt: null,
        lateMinutes: 0,
        source: null,
      },
      summary: {
        presentDays: 0,
        lateDays: 0,
        absentDays: 0,
        expectedWorkingDays: 22,
        attendanceRatePercent: 0,
      },
      records: [],
    });

    render(<AttendanceQuickPopup />);

    const checkInBtn = await screen.findByRole('button', {
      name: /Check In Now \(hold for 2\.5 seconds\)/i,
    });
    expect(checkInBtn).toBeInTheDocument();
    expect(checkInBtn).toBeEnabled();
  });

  it('opens popup on demand via ems:open-attendance-popup even outside automatic time window', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(dhakaTime('14:00'));

    vi.mocked(attendanceApi.fetchMyAttendanceBoard).mockResolvedValue({
      timezone: 'Asia/Dhaka',
      workStart: '10:00',
      workEnd: '18:30',
      graceMinutes: 15,
      from: '2026-12-01',
      to: '2026-12-31',
      today: {
        workDate: '2026-12-01',
        status: 'present',
        checkInAt: '2026-12-01T03:55:00.000Z',
        checkOutAt: null,
        lateMinutes: 0,
        source: 'web',
      },
      summary: {
        presentDays: 1,
        lateDays: 0,
        absentDays: 0,
        expectedWorkingDays: 22,
        attendanceRatePercent: 100,
      },
      records: [],
    });

    vi.mocked(attendanceApi.postCheckOut).mockResolvedValue({
      id: 'att-1',
      workDate: '2026-12-01',
      checkInAt: '2026-12-01T03:55:00.000Z',
      checkOutAt: '2026-12-01T08:00:00.000Z',
      status: 'present',
      source: 'web',
      lateMinutes: 0,
      note: null,
      isDerived: false,
    });

    render(<AttendanceQuickPopup />);

    await waitFor(() => {
      expect(attendanceApi.fetchMyAttendanceBoard).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    act(() => {
      window.dispatchEvent(
        new CustomEvent('ems:open-attendance-popup', { detail: { mode: 'check-out' } }),
      );
    });

    const checkOutBtn = await screen.findByRole('button', {
      name: /Check Out Now \(hold for 2\.5 seconds\)/i,
    });
    expect(checkOutBtn).toBeInTheDocument();

    fireEvent.pointerDown(checkOutBtn, { button: 0, pointerType: 'touch' });
    await act(async () => {
      vi.advanceTimersByTime(2600);
    });

    await waitFor(() => {
      expect(attendanceApi.postCheckOut).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/Checked Out Safely!/i)).toBeInTheDocument();
    });
  });

  it('stays hidden while first-login password modal is open and syncs when external check-in fires', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(dhakaTime('09:45'));

    let resolveBoard!: (data: attendanceApi.AttendanceBoardData) => void;
    vi.mocked(attendanceApi.fetchMyAttendanceBoard).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveBoard = resolve;
        }),
    );

    render(<AttendanceQuickPopup />);

    act(() => {
      window.dispatchEvent(
        new CustomEvent('ems:first-login-modal', { detail: { open: true } }),
      );
    });

    await act(async () => {
      resolveBoard({
        timezone: 'Asia/Dhaka',
        workStart: '10:00',
        workEnd: '18:30',
        graceMinutes: 15,
        from: '2026-12-01',
        to: '2026-12-31',
        today: {
          workDate: '2026-12-01',
          status: 'not_checked_in',
          checkInAt: null,
          checkOutAt: null,
          lateMinutes: 0,
          source: null,
        },
        summary: {
          presentDays: 0,
          lateDays: 0,
          absentDays: 0,
          expectedWorkingDays: 22,
          attendanceRatePercent: 0,
        },
        records: [],
      });
    });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    vi.mocked(attendanceApi.fetchMyAttendanceBoard).mockResolvedValue({
      timezone: 'Asia/Dhaka',
      workStart: '10:00',
      workEnd: '18:30',
      graceMinutes: 15,
      from: '2026-12-01',
      to: '2026-12-31',
      today: {
        workDate: '2026-12-01',
        status: 'present',
        checkInAt: '2026-12-01T03:45:00.000Z',
        checkOutAt: null,
        lateMinutes: 0,
        source: 'web',
      },
      summary: {
        presentDays: 1,
        lateDays: 0,
        absentDays: 0,
        expectedWorkingDays: 22,
        attendanceRatePercent: 100,
      },
      records: [],
    });

    act(() => {
      window.dispatchEvent(
        new CustomEvent('ems:attendance-checked-in', {
          detail: {
            mode: 'check-in',
            record: {
              id: 'att-first',
              workDate: '2026-12-01',
              checkInAt: '2026-12-01T03:45:00.000Z',
              checkOutAt: null,
              status: 'present',
              source: 'web',
              lateMinutes: 0,
              note: 'First day check-in',
              isDerived: false,
            },
          },
        }),
      );
      window.dispatchEvent(
        new CustomEvent('ems:first-login-modal', { detail: { open: false } }),
      );
    });

    await waitFor(() => {
      expect(attendanceApi.fetchMyAttendanceBoard).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
