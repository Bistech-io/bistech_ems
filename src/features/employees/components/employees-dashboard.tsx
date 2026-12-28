'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Clock, Plus, Search } from 'lucide-react';
import { EmployeeAvatar } from '@/components/ui/employee-avatar';
import {
  resolveEmployeeAvatarUrl,
  useEmployeeAvatars,
} from '@/features/account/lib/use-employee-avatars';
import {
  fetchMyAttendanceBoard,
  fetchOrganizationSettings,
} from '@/features/attendance/api';
import type { OrganizationShiftSettings } from '@/features/attendance/types';
import { can } from '@/lib/auth/permissions';
import { useAuth } from '@/providers/auth-provider';
import { useDeferredMount } from '@/lib/ui/use-deferred-mount';
import { cn } from '@/lib/utils';
import {
  fetchDepartments,
  fetchDesignations,
  fetchEmployees,
  fetchTodayOrgAttendance,
  type OrgAttendanceItem,
} from '../api';
import type {
  DepartmentOption,
  DesignationOption,
  EmployeeItem,
  EmployeeLiveStatus,
} from '../types';

const CreateEmployeeModal = dynamic(
  () => import('./create-employee-modal').then((mod) => mod.CreateEmployeeModal),
  { ssr: false },
);

const EASE = [0.22, 1, 0.36, 1] as const;

function format24hTo12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr ?? 0);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hour12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${period}`;
}

export const LIVE_STATUS_STYLES: Record<
  EmployeeLiveStatus,
  { badge: string; label: string }
> = {
  available: {
    badge: 'border-[#2E8B57]/40 bg-[#1F5C3A]/40 text-[#4CAF7D]',
    label: 'Available',
  },
  unavailable: {
    badge: 'border-[#23302B] bg-[#1A2420] text-[#A3B3AC]',
    label: 'Unavailable',
  },
  arriving: {
    badge: 'border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#38BDF8]',
    label: 'Not Arrived Yet',
  },
  absent: {
    badge: 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#EF4444]',
    label: 'Absent',
  },
  on_vacation: {
    badge: 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#F59E0B]',
    label: 'On Vacation',
  },
  after_hours: {
    badge: 'border-[#23302B] bg-[#1A2420] text-[#A3B3AC]',
    label: 'Working Hour Ended',
  },
};

function parseHhMmToMinutes(hhmm: string, fallback: number): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr ?? 0);
  if (Number.isNaN(h) || Number.isNaN(m)) return fallback;
  return h * 60 + m;
}

export function deriveEmployeeLiveStatus(params: {
  employmentStatus?: string;
  attendance?: Pick<OrgAttendanceItem, 'status' | 'checkOutAt'> | null;
  now?: Date | null;
  workEnd?: string | null;
}): EmployeeLiveStatus {
  const { employmentStatus = 'active', attendance, now, workEnd } = params;
  if (employmentStatus !== 'active') {
    return 'absent';
  }

  const hasCheckedInToday = Boolean(
    attendance &&
      (attendance.status === 'present' ||
        attendance.status === 'late' ||
        attendance.status === 'first_day'),
  );
  const hasCheckedOutToday = Boolean(attendance?.checkOutAt);

  if (hasCheckedOutToday) {
    return 'unavailable';
  }

  const currentMinutes = now ? now.getHours() * 60 + now.getMinutes() : 10 * 60;
  const endCutoff = parseHhMmToMinutes(workEnd ?? '', 18 * 60 + 30);
  const isWorkingHourEnded = currentMinutes >= endCutoff;

  if (isWorkingHourEnded) {
    return hasCheckedInToday ? 'after_hours' : 'absent';
  }

  if (hasCheckedInToday) {
    return 'available';
  }

  return 'arriving';
}

function getEmployeeHierarchyRank(emp: EmployeeItem): number {
  const roles = emp.user.roles.map((r) => r.toLowerCase());
  const dept = emp.department.name.toLowerCase();
  const desig = emp.designation.title.toLowerCase();

  if (
    roles.includes('super_admin') ||
    dept.includes('management') ||
    dept.includes('executive') ||
    desig.includes('ceo') ||
    desig.includes('director') ||
    desig.includes('executive')
  ) {
    return 0;
  }

  if (
    roles.includes('department_head') ||
    roles.includes('dept_head') ||
    desig.includes('head') ||
    desig.includes('lead') ||
    desig.includes('manager')
  ) {
    if (roles.includes('hr_manager') || dept.includes('human resource') || dept.includes('people')) {
      return 2;
    }
    return 1;
  }

  if (roles.includes('hr_manager') || dept.includes('human resource') || dept.includes('people')) {
    return 2;
  }

  return 3;
}

export function EmployeesDashboard() {
  const router = useRouter();
  const avatars = useEmployeeAvatars();
  const { user, activeRole } = useAuth();
  const canCreate =
    activeRole === 'super_admin' ||
    activeRole === 'hr_manager' ||
    can(user, 'employee.create', 'org');

  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [designations, setDesignations] = useState<DesignationOption[]>([]);
  const [shiftSettings, setShiftSettings] = useState<OrganizationShiftSettings | null>(null);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, OrgAttendanceItem>>({});
  const [now, setNow] = useState<Date | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [liveStatusFilter, setLiveStatusFilter] = useState<EmployeeLiveStatus | ''>('');

  const [createOpen, setCreateOpen] = useState(false);
  const mountCreateModal = useDeferredMount(createOpen);

  useEffect(() => {
    const initTimer = setTimeout(() => setNow(new Date()), 0);
    const interval = setInterval(() => setNow(new Date()), 30_000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const todayIso = new Date().toISOString().slice(0, 10);
    const hasEmployeeRecord = Boolean(user?.employeeId);

    Promise.all([
      fetchEmployees().catch(() => [] as EmployeeItem[]),
      fetchDepartments().catch(() => [] as DepartmentOption[]),
      fetchDesignations().catch(() => [] as DesignationOption[]),
      fetchOrganizationSettings().catch(() => null),
      hasEmployeeRecord ? fetchMyAttendanceBoard().catch(() => null) : Promise.resolve(null),
      fetchTodayOrgAttendance(todayIso).catch(() => [] as OrgAttendanceItem[]),
    ])
      .then(([empList, deptList, desigList, orgSettings, myBoard, todayOrgAtt]) => {
        if (cancelled) return;
        setEmployees(empList);
        setDepartments(deptList);
        setDesignations(desigList);

        if (orgSettings) {
          setShiftSettings(orgSettings);
        } else if (myBoard) {
          setShiftSettings({
            timezone: myBoard.timezone,
            workStart: myBoard.workStart,
            workEnd: myBoard.workEnd,
            graceMinutes: myBoard.graceMinutes,
          });
        }

        const nextAttMap: Record<string, OrgAttendanceItem> = {};
        for (const item of todayOrgAtt) {
          nextAttMap[item.employeeId] = item;
        }
        if (
          myBoard?.today &&
          myBoard.today.status !== 'not_checked_in' &&
          user?.employeeId
        ) {
          nextAttMap[user.employeeId] = {
            employeeId: user.employeeId,
            workDate: myBoard.today.workDate,
            status: myBoard.today.status,
            checkInAt: myBoard.today.checkInAt,
            checkOutAt: myBoard.today.checkOutAt ?? null,
          };
        }
        setAttendanceMap(nextAttMap);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    const handleShiftUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<OrganizationShiftSettings>;
      if (customEvent.detail) {
        setShiftSettings(customEvent.detail);
      }
    };

    const handleAttendanceSync = () => {
      const currentDayIso = new Date().toISOString().slice(0, 10);
      Promise.all([
        hasEmployeeRecord ? fetchMyAttendanceBoard().catch(() => null) : Promise.resolve(null),
        fetchTodayOrgAttendance(currentDayIso).catch(() => [] as OrgAttendanceItem[]),
      ]).then(([myBoard, todayOrgAtt]) => {
        if (cancelled) return;
        const nextAttMap: Record<string, OrgAttendanceItem> = {};
        for (const item of todayOrgAtt) {
          nextAttMap[item.employeeId] = item;
        }
        if (
          myBoard?.today &&
          myBoard.today.status !== 'not_checked_in' &&
          user?.employeeId
        ) {
          nextAttMap[user.employeeId] = {
            employeeId: user.employeeId,
            workDate: myBoard.today.workDate,
            status: myBoard.today.status,
            checkInAt: myBoard.today.checkInAt,
            checkOutAt: myBoard.today.checkOutAt ?? null,
          };
        }
        setAttendanceMap(nextAttMap);
      });
    };

    window.addEventListener('ems:shift-updated', handleShiftUpdated);
    window.addEventListener('ems:attendance-checked-in', handleAttendanceSync);
    window.addEventListener('ems:attendance-updated', handleAttendanceSync);

    return () => {
      cancelled = true;
      window.removeEventListener('ems:shift-updated', handleShiftUpdated);
      window.removeEventListener('ems:attendance-checked-in', handleAttendanceSync);
      window.removeEventListener('ems:attendance-updated', handleAttendanceSync);
    };
  }, [user?.employeeId]);

  /**
   * Auto-derives employee live status from daily attendance and working hours,
   * while allowing HR manual override (e.g., On Vacation).
   */
  const deriveLiveStatus = useCallback(
    (emp: EmployeeItem): EmployeeLiveStatus =>
      deriveEmployeeLiveStatus({
        employmentStatus: emp.employmentStatus,
        attendance: attendanceMap[emp.id],
        now,
        workEnd: shiftSettings?.workEnd,
      }),
    [attendanceMap, now, shiftSettings],
  );

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees
      .filter((emp) => {
        if (departmentFilter && emp.department.id !== departmentFilter) return false;
        const empStatus = deriveLiveStatus(emp);
        if (liveStatusFilter && empStatus !== liveStatusFilter) return false;
        if (!q) return true;
        return (
          emp.fullName.toLowerCase().includes(q) ||
          emp.employeeCode.toLowerCase().includes(q) ||
          emp.workEmail.toLowerCase().includes(q) ||
          emp.user.username.toLowerCase().includes(q) ||
          emp.designation.title.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const rankDiff = getEmployeeHierarchyRank(a) - getEmployeeHierarchyRank(b);
        if (rankDiff !== 0) return rankDiff;
        const deptDiff = a.department.name.localeCompare(b.department.name);
        if (deptDiff !== 0) return deptDiff;
        return a.employeeCode.localeCompare(b.employeeCode);
      });
  }, [employees, departmentFilter, liveStatusFilter, searchQuery, deriveLiveStatus]);

  const availableCount = useMemo(
    () => employees.filter((e) => deriveLiveStatus(e) === 'available').length,
    [employees, deriveLiveStatus],
  );

  function handleCreated(newEmp: EmployeeItem) {
    setEmployees((prev) => [newEmp, ...prev]);
    fetchDesignations().then(setDesignations).catch(() => {});
    fetchDepartments().then(setDepartments).catch(() => {});
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: EASE }}
      className="space-y-6"
    >
      {/* Header */}
      <header className="flex flex-col gap-3.5 border-b border-[#23302B] pb-4 lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:pb-5">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-4">
          <h1 className="font-heading text-2xl font-bold tracking-[-0.02em] text-[#F0F5F2] md:text-3xl">
            Manage Employees
          </h1>
          <div className="grid grid-cols-3 gap-2 text-xs text-[#A3B3AC] sm:flex sm:flex-wrap sm:items-center">
            <span className="truncate rounded-xl border border-[#23302B] bg-[#131A17] px-2.5 py-1.5 text-center sm:rounded-lg sm:py-1 sm:text-left">
              Total: <strong className="text-[#F0F5F2]">{employees.length}</strong>
            </span>
            <span className="truncate rounded-xl border border-[#23302B] bg-[#131A17] px-2.5 py-1.5 text-center sm:rounded-lg sm:py-1 sm:text-left">
              Available: <strong className="text-[#4CAF7D]">{availableCount}</strong>
            </span>
            <span className="truncate rounded-xl border border-[#23302B] bg-[#131A17] px-2.5 py-1.5 text-center sm:rounded-lg sm:py-1 sm:text-left">
              Depts: <strong className="text-[#F0F5F2]">{departments.length}</strong>
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#23302B] bg-[#131A17] px-3.5 py-2 text-xs sm:justify-start">
            <span className="inline-flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
              <span className="text-[#A3B3AC]">Shift:</span>
            </span>
            <strong className="whitespace-nowrap text-[#F0F5F2]">
              {shiftSettings
                ? `${format24hTo12h(shiftSettings.workStart)} – ${format24hTo12h(shiftSettings.workEnd)}`
                : '—'}
            </strong>
          </div>

          {canCreate && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-2xl bg-[#2E8B57] px-4 text-xs font-semibold text-[#F0F5F2] shadow-[0_6px_20px_-6px_rgba(46,139,87,0.55)] transition-colors hover:bg-[#4CAF7D] hover:text-[#0B0F0E] sm:w-auto"
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>Create New Employee</span>
            </button>
          )}
        </div>
      </header>

      {/* Filters */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="relative w-full sm:max-w-xs lg:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6E8078]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, BST code, email..."
            className="h-10 w-full rounded-2xl border border-[#23302B] bg-[#131A17] pr-3.5 pl-10 text-sm text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D]"
          />
        </div>

        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:gap-2.5">
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            aria-label="Filter by department"
            className="h-10 w-full min-w-0 rounded-2xl border border-[#23302B] bg-[#131A17] px-3 text-xs font-medium text-[#F0F5F2] outline-none focus:border-[#4CAF7D] sm:w-auto sm:px-3.5"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>

          <select
            value={liveStatusFilter}
            onChange={(e) => setLiveStatusFilter(e.target.value as EmployeeLiveStatus | '')}
            aria-label="Filter by status"
            className="h-10 w-full min-w-0 rounded-2xl border border-[#23302B] bg-[#131A17] px-3 text-xs font-medium text-[#F0F5F2] outline-none focus:border-[#4CAF7D] sm:w-auto sm:px-3.5"
          >
            <option value="">All Status</option>
            <option value="available">Available</option>
            <option value="unavailable">Unavailable</option>
            <option value="arriving">Not Arrived Yet</option>
            <option value="absent">Absent</option>
            <option value="on_vacation">On Vacation</option>
            <option value="after_hours">Working Hour Ended</option>
          </select>
        </div>
      </div>

      {/* Employee Table (Code -> Employee -> Department -> Designation -> Status) */}
      <section className="overflow-hidden rounded-3xl border border-[#23302B] bg-[#131A17]">
        {isLoading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#23302B] border-t-[#4CAF7D]" />
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="py-14 text-center text-sm text-[#6E8078]">
            No employees found.
          </div>
        ) : (
          <div className="overflow-hidden md:overflow-x-auto">
            <table className="mobile-card-table w-full table-fixed text-left text-sm">
              <thead>
                <tr className="border-b border-[#23302B] bg-[#0B0F0E]/40 text-[12.5px] font-semibold tracking-[0.06em] text-[#6E8078] uppercase">
                  <th className="w-[40%] px-6 py-4">Employee</th>
                  <th className="w-[22%] px-6 py-4">Department</th>
                  <th className="w-[22%] px-6 py-4">Designation</th>
                  <th className="w-44 px-6 py-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#23302B]/60 md:divide-y">
                {filteredEmployees.map((emp) => {
                  const liveStatus = deriveLiveStatus(emp);
                  const style = LIVE_STATUS_STYLES[liveStatus];
                  const avatarUrl = resolveEmployeeAvatarUrl(avatars, emp.user.id, emp.id);

                  return (
                    <tr
                      key={emp.id}
                      onClick={() => router.push(`/employees/${emp.id}`)}
                      className="cursor-pointer transition-colors hover:bg-[#1A2420]/75"
                    >
                      <td data-primary="true" className="px-6 py-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <EmployeeAvatar name={emp.fullName} avatarUrl={avatarUrl} size="md" />
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-medium text-[#F0F5F2]">
                              {emp.fullName}
                            </div>
                            <div className="truncate text-xs text-[#6E8078]">
                              @{emp.user.username} · {emp.workEmail}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td
                        data-label="Department"
                        className="px-6 py-4 text-xs text-[#A3B3AC] md:truncate"
                      >
                        <span className="min-w-0 truncate">{emp.department.name}</span>
                      </td>
                      <td
                        data-label="Designation"
                        className="px-6 py-4 text-xs font-medium text-[#F0F5F2] md:truncate"
                      >
                        <span className="min-w-0 truncate">{emp.designation.title}</span>
                      </td>
                      <td data-label="Status" className="px-6 py-4 text-right">
                        <div className="inline-flex min-w-0 flex-wrap items-center justify-end gap-1.5">
                          {emp.user.accountStatus === 'suspended' && (
                            <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full border border-[#EF4444]/40 bg-[#EF4444]/10 px-2.5 py-1 text-[12.5px] font-medium text-[#FCA5A5]">
                              Frozen
                            </span>
                          )}
                          <span
                            className={cn(
                              'inline-flex shrink-0 items-center whitespace-nowrap rounded-full border px-3 py-1 text-[12.5px] font-medium',
                              style.badge,
                            )}
                          >
                            {style.label}
                          </span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Big Create Employee Modal */}
      {mountCreateModal && (
        <CreateEmployeeModal
          open={createOpen}
          departments={departments}
          designations={designations}
          onClose={() => setCreateOpen(false)}
          onCreated={handleCreated}
          onDesignationCreated={(newDesig) => {
            setDesignations((prev) => {
              if (
                prev.some(
                  (d) =>
                    d.id === newDesig.id ||
                    d.title.trim().toLowerCase() === newDesig.title.trim().toLowerCase(),
                )
              ) {
                return prev;
              }
              return [...prev, newDesig];
            });
          }}
        />
      )}
    </motion.div>
  );
}
