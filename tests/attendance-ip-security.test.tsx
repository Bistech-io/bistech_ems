import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AttendanceDashboard } from '@/features/attendance/components/attendance-dashboard';
import * as attendanceApi from '@/features/attendance/api';

vi.mock('@/features/attendance/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/attendance/api')>();
  return {
    ...actual,
    fetchOrganizationSettings: vi.fn(),
    fetchMyAttendanceBoard: vi.fn(),
    fetchMyFirstCheckInDate: vi.fn(),
  };
});

vi.mock('@/providers/auth-provider', () => ({
  useAuth: () => ({
    user: {
      userId: 'emp-user-1',
      employeeId: 'emp-1',
      email: 'emp@bistech.io',
      name: 'Saad Ferozee',
      roles: ['employee'],
      permissions: { 'attendance.self': 'own', 'attendance.read': 'own' },
    },
    session: {
      user: {
        id: 'emp-user-1',
        email: 'emp@bistech.io',
        name: 'Saad Ferozee',
      },
      employeeId: 'emp-1',
    },
    activeRole: 'employee',
    isLoading: false,
  }),
}));

describe('AttendanceDashboard Office IP Security Guard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(attendanceApi.fetchOrganizationSettings).mockResolvedValue({
      timezone: 'Asia/Dhaka',
      workStart: '10:00',
      workEnd: '18:30',
      graceMinutes: 15,
      allowedOfficeIps: [],
      ipRestrictionEnabled: true,
      currentIp: null,
    });
    vi.mocked(attendanceApi.fetchMyFirstCheckInDate).mockResolvedValue('2026-11-01');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('disables Check In popup trigger and shows Outside Office Network alert when outside allowed office IPs', async () => {
    vi.mocked(attendanceApi.fetchMyAttendanceBoard).mockResolvedValue({
      timezone: 'Asia/Dhaka',
      workStart: '10:00',
      graceMinutes: 15,
      workEnd: '18:30',
      from: '2026-11-01',
      to: '2026-11-30',
      networkStatus: { isRestricted: true, isAllowed: false },
      today: {
        workDate: '2026-11-26',
        status: 'not_checked_in',
        checkInAt: null,
        checkOutAt: null,
        lateMinutes: 0,
        source: null,
      },
      summary: {
        presentDays: 10,
        lateDays: 0,
        absentDays: 0,
        expectedWorkingDays: 10,
        attendanceRatePercent: 100,
      },
      records: [],
    });

    render(<AttendanceDashboard />);

    await waitFor(() => {
      expect(screen.getByText(/Outside Office Network:/i)).toBeInTheDocument();
    });

    const checkInBtn = screen.getByRole('button', {
      name: /Open Check In attendance scanner/i,
    });
    expect(checkInBtn).toBeDisabled();
  });

  it('enables Check In popup trigger, dispatches ems:open-attendance-popup on click, and shows Office Network Verified badge when inside office IP', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-11-26T10:05:00+06:00'));

    vi.mocked(attendanceApi.fetchMyAttendanceBoard).mockResolvedValue({
      timezone: 'Asia/Dhaka',
      workStart: '10:00',
      graceMinutes: 15,
      workEnd: '18:30',
      from: '2026-11-01',
      to: '2026-11-30',
      networkStatus: { isRestricted: true, isAllowed: true },
      today: {
        workDate: '2026-11-26',
        status: 'not_checked_in',
        checkInAt: null,
        checkOutAt: null,
        lateMinutes: 0,
        source: null,
      },
      summary: {
        presentDays: 10,
        lateDays: 0,
        absentDays: 0,
        expectedWorkingDays: 10,
        attendanceRatePercent: 100,
      },
      records: [],
    });

    const onOpenPopup = vi.fn();
    window.addEventListener('ems:open-attendance-popup', onOpenPopup);

    render(<AttendanceDashboard />);

    await waitFor(() => {
      expect(screen.getByText('Office Network Verified')).toBeInTheDocument();
    });

    const checkInBtn = screen.getByRole('button', {
      name: /Open Check In attendance scanner/i,
    });
    expect(checkInBtn).not.toBeDisabled();

    fireEvent.click(checkInBtn);
    expect(onOpenPopup).toHaveBeenCalledTimes(1);

    window.removeEventListener('ems:open-attendance-popup', onOpenPopup);
  });

  it('hides Not Checked In label before office hours start and shows it once office hours begin', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2026-12-03T09:15:00+06:00'));

    vi.mocked(attendanceApi.fetchMyAttendanceBoard).mockResolvedValue({
      timezone: 'Asia/Dhaka',
      workStart: '10:00',
      graceMinutes: 15,
      workEnd: '18:30',
      from: '2026-12-01',
      to: '2026-12-31',
      networkStatus: { isRestricted: false, isAllowed: true },
      today: {
        workDate: '2026-12-03',
        status: 'not_checked_in',
        checkInAt: null,
        checkOutAt: null,
        lateMinutes: 0,
        source: null,
      },
      summary: {
        presentDays: 1,
        lateDays: 0,
        absentDays: 0,
        expectedWorkingDays: 2,
        attendanceRatePercent: 50,
      },
      records: [],
    });

    const { unmount } = render(<AttendanceDashboard />);

    await waitFor(() => {
      expect(screen.getByText(/Starts at 10:00 AM/i)).toBeInTheDocument();
    });
    expect(screen.queryByText(/Not Checked In Yet/i)).not.toBeInTheDocument();

    unmount();

    vi.setSystemTime(new Date('2026-12-03T10:05:00+06:00'));
    render(<AttendanceDashboard />);

    await waitFor(() => {
      expect(screen.getByText(/Not Checked In Yet/i)).toBeInTheDocument();
    });

    vi.useRealTimers();
  });
});

describe('AttendanceDashboard stopwatch', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('advances every second while the employee is checked in', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: false });
    vi.setSystemTime(new Date(2026, 10, 26, 11, 0, 30));
    vi.mocked(attendanceApi.fetchOrganizationSettings).mockRejectedValue(new Error('offline'));
    vi.mocked(attendanceApi.fetchMyFirstCheckInDate).mockResolvedValue('2026-11-01');
    vi.mocked(attendanceApi.fetchMyAttendanceBoard).mockResolvedValue({
      timezone: 'Asia/Dhaka',
      workStart: '10:00',
      graceMinutes: 15,
      workEnd: '18:30',
      from: '2026-11-01',
      to: '2026-11-30',
      networkStatus: { isRestricted: false, isAllowed: true },
      today: {
        workDate: '2026-11-26',
        status: 'present',
        checkInAt: new Date(2026, 10, 26, 11, 0, 0).toISOString(),
        checkOutAt: null,
        lateMinutes: 0,
        source: null,
      },
      summary: {
        presentDays: 1,
        lateDays: 0,
        absentDays: 0,
        expectedWorkingDays: 1,
        attendanceRatePercent: 100,
      },
      records: [],
    });

    render(<AttendanceDashboard />);
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(screen.getByText('00:00:31')).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(3_000));
    expect(screen.getByText('00:00:34')).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(60_000));
    expect(screen.getByText('00:01:34')).toBeInTheDocument();
  });
});
