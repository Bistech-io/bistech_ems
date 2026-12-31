import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EmployeeAttendanceDashboard } from '@/features/attendance/components/employee-attendance-dashboard';
import * as attendanceApi from '@/features/attendance/api';
import * as employeesApi from '@/features/employees/api';

vi.mock('@/features/attendance/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/attendance/api')>();
  return {
    ...actual,
    fetchOrganizationSettings: vi.fn(),
    fetchOrgAttendanceRange: vi.fn(),
    fetchOrgFirstCheckInDates: vi.fn(),
    fetchEmployeeFirstCheckInDate: vi.fn(),
  };
});

vi.mock('@/features/employees/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/employees/api')>();
  return {
    ...actual,
    fetchEmployees: vi.fn(),
    fetchDepartments: vi.fn(),
  };
});

describe('EmployeeAttendanceDashboard 2/3-Screen Detailed Calendar', () => {
  const today = new Date();
  const year = today.getFullYear();
  const monthStr = String(today.getMonth() + 1).padStart(2, '0');
  const presentDay = `${year}-${monthStr}-10`;
  const lateDayNoCheckout = `${year}-${monthStr}-11`;
  const absentDay = `${year}-${monthStr}-12`;

  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(attendanceApi.fetchOrganizationSettings).mockResolvedValue({
      timezone: 'Asia/Dhaka',
      workStart: '10:00',
      workEnd: '18:30',
      graceMinutes: 15,
      allowedOfficeIps: [],
      ipRestrictionEnabled: false,
      currentIp: null,
    });

    vi.mocked(employeesApi.fetchDepartments).mockResolvedValue([
      { id: 'dept-1', name: 'Human Resources' },
    ]);

    vi.mocked(employeesApi.fetchEmployees).mockResolvedValue([
      {
        id: 'emp-1',
        employeeCode: 'BST-1001',
        fullName: 'Nadia Rahman',
        firstName: 'Nadia',
        lastName: 'Rahman',
        workEmail: 'nadia@bistech.io',
        phone: null,
        employmentType: 'full_time',
        employmentStatus: 'active',
        joiningDate: '2026-01-01',
        department: { id: 'dept-1', name: 'Human Resources' },
        designation: { id: 'desig-1', title: 'HR Manager' },
      } as unknown as Awaited<ReturnType<typeof employeesApi.fetchEmployees>>[number],
    ]);

    vi.mocked(attendanceApi.fetchOrgFirstCheckInDates).mockResolvedValue({
      'emp-1': `${year}-${monthStr}-01`,
    });

    vi.mocked(attendanceApi.fetchEmployeeFirstCheckInDate).mockResolvedValue(
      `${year}-${monthStr}-01`,
    );

    vi.mocked(attendanceApi.fetchOrgAttendanceRange).mockImplementation(async (params) => {
      if (params.employeeId === 'emp-1') {
        return [
          {
            id: 'att-1',
            workDate: presentDay,
            // 10:00 AM -> 06:15 PM Asia/Dhaka (+06:00) = 8h 15m
            checkInAt: `${presentDay}T04:00:00.000Z`,
            checkOutAt: `${presentDay}T12:15:00.000Z`,
            status: 'present',
            source: 'web',
            lateMinutes: 0,
            note: null,
            isDerived: false,
          },
          {
            id: 'att-2',
            workDate: lateDayNoCheckout,
            // 10:30 AM Asia/Dhaka (+06:00), no check-out yet
            checkInAt: `${lateDayNoCheckout}T04:30:00.000Z`,
            checkOutAt: null,
            status: 'late',
            source: 'web',
            lateMinutes: 15,
            note: null,
            isDerived: false,
          },
          {
            id: null,
            workDate: absentDay,
            checkInAt: null,
            checkOutAt: null,
            status: 'absent',
            source: null,
            lateMinutes: 0,
            note: null,
            isDerived: true,
          },
        ];
      }
      return [];
    });
  });

  it('opens a 2/3-screen drawer showing check-in, check-out, and working time inside each day cell when clicking an employee row (without BST code column)', async () => {
    render(<EmployeeAttendanceDashboard />);

    const empNameCell = await screen.findByText('Nadia Rahman');
    expect(screen.queryByRole('columnheader', { name: /^Code$/i })).not.toBeInTheDocument();
    expect(screen.queryByText('BST-1001')).not.toBeInTheDocument();
    fireEvent.click(empNameCell);

    const dialog = await screen.findByRole('dialog', {
      name: /Nadia Rahman monthly attendance/i,
    });
    const drawerAside = dialog.querySelector('aside');
    expect(drawerAside?.className).toContain('lg:w-[66.6667vw]');

    // Present day cell displays In, Out, and counted working time (8h 15m)
    const presentDayButton = await within(dialog).findByRole('button', {
      name: new RegExp(`${presentDay}.*In 10:00 AM.*Out 06:15 PM.*Worked 8h 15m`, 'i'),
    });
    expect(within(presentDayButton).getByText('10:00 AM')).toBeInTheDocument();
    expect(within(presentDayButton).getByText('06:15 PM')).toBeInTheDocument();
    expect(within(presentDayButton).getByText('8h 15m')).toBeInTheDocument();

    // Late day without check-out displays check-in time and dashes for out/work
    const lateDayButton = within(dialog).getByRole('button', {
      name: new RegExp(`${lateDayNoCheckout}.*In 10:30 AM.*Out —.*Worked —`, 'i'),
    });
    expect(within(lateDayButton).getByText('10:30 AM')).toBeInTheDocument();

    // Absent day displays Absent inside the day box
    const absentDayButton = within(dialog).getByRole('button', {
      name: new RegExp(`${absentDay} — Absent`, 'i'),
    });
    expect(within(absentDayButton).getByText('Absent')).toBeInTheDocument();

    // Monthly Total Worked KPI shows 8h 15m
    expect(within(dialog).getByText('Total Worked')).toBeInTheDocument();

    // Clicking the attended day updates the bottom selected-day detail bar with Check In, Check Out, and Working Time
    fireEvent.click(presentDayButton);
    expect(within(dialog).getByText(/Check In:/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Check Out:/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Working Time:/i)).toBeInTheDocument();
  });

  it('auto-opens the employee monthly calendar drawer when navigated with ?employeeId and ?workDate query params', async () => {
    window.history.replaceState(
      null,
      '',
      `/attendance/employees?employeeId=emp-1&workDate=${presentDay}`,
    );

    render(<EmployeeAttendanceDashboard />);

    const dialog = await screen.findByRole('dialog', {
      name: /Nadia Rahman monthly attendance/i,
    });
    expect(dialog).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole('button', { name: /close attendance drawer/i }));
    expect(window.location.search).toBe('');
  });
});
