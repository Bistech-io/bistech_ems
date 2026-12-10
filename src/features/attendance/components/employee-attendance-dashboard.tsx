'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarCheck, ChevronRight, Clock, Search, Timer, X } from 'lucide-react';
import { EmployeeAvatar } from '@/components/ui/employee-avatar';
import {
  resolveEmployeeAvatarUrl,
  useEmployeeAvatars,
} from '@/features/account/lib/use-employee-avatars';
import { fetchDepartments, fetchEmployees } from '@/features/employees/api';
import type { DepartmentOption, EmployeeItem } from '@/features/employees/types';
import { useRegisterRightDrawer, useSwipeRightToClose } from '@/lib/ui/right-drawer';
import {
  BACKDROP_TRANSITION,
  DRAWER_RIGHT_ANIMATE,
  DRAWER_RIGHT_EXIT,
  DRAWER_RIGHT_INITIAL,
  SIDE_PANEL_TRANSITION,
} from '@/lib/ui/motion';
import { cn } from '@/lib/utils';
import {
  fetchEmployeeFirstCheckInDate,
  fetchOrgAttendanceRange,
  fetchOrgFirstCheckInDates,
  fetchOrganizationSettings,
  isOrgWeekendDateKey,
  type OrgAttendanceListItem,
} from '../api';
import type { AttendanceDayRecord, OrganizationShiftSettings } from '../types';
import { ATTENDANCE_STATUS_STYLE, AttendanceCalendar } from './attendance-calendar';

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

function formatDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getLast7Days(baseDate: Date): string[] {
  const dates: string[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(baseDate);
    d.setDate(d.getDate() - offset);
    dates.push(formatDateKey(d));
  }
  return dates;
}

function formatShortDayHeader(iso: string): { weekday: string; label: string } {
  const [y, m, d] = iso.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  return {
    weekday: new Intl.DateTimeFormat('en-US', { weekday: 'short' }).format(date),
    label: `${String(m).padStart(2, '0')}/${String(d).padStart(2, '0')}`,
  };
}

function getMonthBounds(year: number, month: number): { from: string; to: string } {
  const m = String(month + 1).padStart(2, '0');
  const lastDay = new Date(year, month + 1, 0).getDate();
  return {
    from: `${year}-${m}-01`,
    to: `${year}-${m}-${String(lastDay).padStart(2, '0')}`,
  };
}

function formatTimeFromIso(
  iso: string | null | undefined,
  timezone = 'Asia/Dhaka',
): string | undefined {
  if (!iso) return undefined;
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return undefined;
  try {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: timezone,
    }).format(parsed);
  } catch {
    return new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(parsed);
  }
}

function computeWorkedMinutes(
  checkInIso: string | null | undefined,
  checkOutIso: string | null | undefined,
): number | null {
  if (!checkInIso || !checkOutIso) return null;
  const start = new Date(checkInIso).getTime();
  const end = new Date(checkOutIso).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return Math.floor((end - start) / 60_000);
}

function formatWorkedDuration(totalMinutes: number | null | undefined): string | undefined {
  if (totalMinutes === null || totalMinutes === undefined || totalMinutes < 0) {
    return undefined;
  }
  const hrs = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hrs === 0) return `${mins}m`;
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

const MOBILE_STATUS_SHORT: Record<string, string> = {
  present: 'P',
  late: 'L',
  first_day: '1st',
  absent: 'A',
  holiday: 'H',
  weekend: 'Off',
  pending: '—',
  future: '—',
  empty: '—',
};

export function EmployeeAttendanceDashboard() {
  const avatars = useEmployeeAvatars();
  const [today, setToday] = useState<Date | null>(null);
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [fiveDayRecords, setFiveDayRecords] = useState<OrgAttendanceListItem[]>([]);
  const [orgFirstCheckInDates, setOrgFirstCheckInDates] = useState<Record<string, string>>({});
  const [shiftSettings, setShiftSettings] = useState<OrganizationShiftSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');

  // Slide-over employee monthly calendar state (2/3 screen wide drawer)
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeItem | null>(null);
  const lastDeepLinkedEmployeeRef = useRef<string | null>(null);
  const drawerAsideRef = useRef<HTMLElement | null>(null);
  const [drawerWidthPx, setDrawerWidthPx] = useState<number>(960);
  useRegisterRightDrawer(Boolean(selectedEmployee), drawerWidthPx);
  const handleCloseEmployeeDrawer = useCallback(() => {
    setSelectedEmployee(null);
    lastDeepLinkedEmployeeRef.current = null;
    if (
      typeof window !== 'undefined' &&
      (window.location.search.includes('employeeId=') ||
        window.location.search.includes('workDate='))
    ) {
      const url = new URL(window.location.href);
      url.searchParams.delete('employeeId');
      url.searchParams.delete('workDate');
      window.history.replaceState(null, '', url.pathname + url.search);
    }
  }, []);
  const { x: drawerDragX, ...drawerSwipeHandlers } = useSwipeRightToClose(
    Boolean(selectedEmployee),
    handleCloseEmployeeDrawer,
  );

  useEffect(() => {
    if (!selectedEmployee) return;
    const el = drawerAsideRef.current;
    const measure = () => {
      if (el) {
        const w = Math.round(el.getBoundingClientRect().width);
        if (w > 0) setDrawerWidthPx(w);
      } else if (typeof window !== 'undefined') {
        setDrawerWidthPx(Math.round(window.innerWidth * (2 / 3)));
      }
    };
    measure();
    if (el && typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [selectedEmployee]);
  const [drawerYear, setDrawerYear] = useState<number>(2026);
  const [drawerMonth, setDrawerMonth] = useState<number>(10);
  const [drawerSelectedDate, setDrawerSelectedDate] = useState<string>('2026-11-23');
  const [drawerMonthRecords, setDrawerMonthRecords] = useState<OrgAttendanceListItem[]>([]);
  const [drawerFirstCheckInDate, setDrawerFirstCheckInDate] = useState<string | null>(null);
  const [isLoadingDrawer, setIsLoadingDrawer] = useState(false);

  const openEmployeeCalendarById = useCallback(
    (empList: EmployeeItem[], employeeId: string, workDate?: string | null) => {
      const target = empList.find((item) => item.id === employeeId);
      if (!target) return false;
      setSelectedEmployee(target);
      if (workDate && /^\d{4}-\d{2}-\d{2}$/.test(workDate)) {
        const [yStr, mStr] = workDate.split('-');
        const y = Number(yStr);
        const m = Number(mStr);
        if (!Number.isNaN(y) && !Number.isNaN(m) && m >= 1 && m <= 12) {
          setDrawerYear(y);
          setDrawerMonth(m - 1);
          setDrawerSelectedDate(workDate);
        }
      }
      return true;
    },
    [],
  );

  useEffect(() => {
    let cancelled = false;
    fetchOrganizationSettings()
      .then((settings) => {
        if (!cancelled) setShiftSettings(settings);
      })
      .catch(() => {});

    const handleShiftUpdated = (e: Event) => {
      const customEvent = e as CustomEvent<OrganizationShiftSettings>;
      if (customEvent.detail) {
        setShiftSettings(customEvent.detail);
      }
    };

    window.addEventListener('ems:shift-updated', handleShiftUpdated);

    return () => {
      cancelled = true;
      window.removeEventListener('ems:shift-updated', handleShiftUpdated);
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      const now = new Date();
      setToday(now);
      setDrawerYear(now.getFullYear());
      setDrawerMonth(now.getMonth());
      setDrawerSelectedDate(formatDateKey(now));
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const todayKey = useMemo(() => (today ? formatDateKey(today) : '2026-11-23'), [today]);
  const last7Days = useMemo(() => getLast7Days(today ?? new Date(2026, 10, 23)), [today]);

  useEffect(() => {
    if (!today) return;
    let cancelled = false;
    const days = getLast7Days(today);
    const from = days[0];
    const to = days[days.length - 1];

    Promise.all([
      fetchEmployees().catch(() => [] as EmployeeItem[]),
      fetchDepartments().catch(() => [] as DepartmentOption[]),
      fetchOrgAttendanceRange({ from, to, limit: 100 }).catch(
        () => [] as OrgAttendanceListItem[],
      ),
      fetchOrgFirstCheckInDates(to).catch(() => ({}) as Record<string, string>),
    ])
      .then(([empList, deptList, attList, firstDates]) => {
        if (cancelled) return;
        setEmployees(empList);
        setDepartments(deptList);
        setFiveDayRecords(attList);
        setOrgFirstCheckInDates(firstDates);
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const deepEmployeeId = params.get('employeeId');
          const deepWorkDate = params.get('workDate');
          const deepKey = `${deepEmployeeId ?? ''}:${deepWorkDate ?? ''}`;
          if (deepEmployeeId && lastDeepLinkedEmployeeRef.current !== deepKey) {
            if (openEmployeeCalendarById(empList, deepEmployeeId, deepWorkDate)) {
              lastDeepLinkedEmployeeRef.current = deepKey;
            }
          }
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [today, openEmployeeCalendarById]);

  // Fetch selected employee's monthly attendance records & earliest check-in date together
  useEffect(() => {
    if (!selectedEmployee) return;
    let cancelled = false;
    const startTimer = setTimeout(() => {
      if (!cancelled) setIsLoadingDrawer(true);
    }, 0);

    const bounds = getMonthBounds(drawerYear, drawerMonth);
    Promise.all([
      fetchOrgAttendanceRange({
        employeeId: selectedEmployee.id,
        from: bounds.from,
        to: bounds.to,
        limit: 100,
      }).catch(() => [] as OrgAttendanceListItem[]),
      fetchEmployeeFirstCheckInDate(selectedEmployee.id, todayKey).catch(() => null),
    ])
      .then(([list, earliestDate]) => {
        if (!cancelled) {
          setDrawerMonthRecords(list);
          setDrawerFirstCheckInDate(earliestDate);
        }
      })
      .finally(() => {
        clearTimeout(startTimer);
        if (!cancelled) setIsLoadingDrawer(false);
      });

    return () => {
      clearTimeout(startTimer);
      cancelled = true;
    };
  }, [selectedEmployee, drawerYear, drawerMonth, todayKey]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOpenEmployeeEvent = (event: Event) => {
      const detail = (
        event as CustomEvent<{ employeeId?: string; workDate?: string }>
      ).detail;
      if (detail?.employeeId) {
        const deepKey = `${detail.employeeId}:${detail.workDate ?? ''}`;
        if (openEmployeeCalendarById(employees, detail.employeeId, detail.workDate)) {
          lastDeepLinkedEmployeeRef.current = deepKey;
        }
      }
    };
    window.addEventListener('ems:open-employee-attendance', handleOpenEmployeeEvent);
    return () =>
      window.removeEventListener('ems:open-employee-attendance', handleOpenEmployeeEvent);
  }, [employees, openEmployeeCalendarById]);

  useEffect(() => {
    if (!selectedEmployee) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleCloseEmployeeDrawer();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [selectedEmployee, handleCloseEmployeeDrawer]);

  // Lookup map: `${employeeId}:${workDate}` -> OrgAttendanceListItem
  const fiveDayLookup = useMemo(() => {
    const map = new Map<string, OrgAttendanceListItem>();
    for (const rec of fiveDayRecords) {
      const empId = rec.employee?.id ?? rec.employeeId;
      if (empId) {
        map.set(`${empId}:${rec.workDate}`, rec);
      }
    }
    return map;
  }, [fiveDayRecords]);

  // Earliest known check-in date per employee (attendance/absence counts from first check-in date)
  const firstCheckInByEmployee = useMemo(() => {
    const map = new Map<string, string>(Object.entries(orgFirstCheckInDates));
    for (const rec of fiveDayRecords) {
      const empId = rec.employee?.id ?? rec.employeeId;
      if (!empId) continue;
      if (
        !rec.isDerived &&
        (rec.status === 'present' ||
          rec.status === 'late' ||
          rec.status === 'first_day' ||
          Boolean(rec.checkInAt))
      ) {
        const current = map.get(empId);
        if (!current || rec.workDate < current) {
          map.set(empId, rec.workDate);
        }
      }
    }
    return map;
  }, [orgFirstCheckInDates, fiveDayRecords]);

  const effectiveDrawerFirstCheckInDate = useMemo(() => {
    if (!selectedEmployee) return null;
    let earliest: string | null =
      drawerFirstCheckInDate ?? firstCheckInByEmployee.get(selectedEmployee.id) ?? null;
    for (const rec of drawerMonthRecords) {
      if (
        !rec.isDerived &&
        (rec.status === 'present' ||
          rec.status === 'late' ||
          rec.status === 'first_day' ||
          Boolean(rec.checkInAt))
      ) {
        if (!earliest || rec.workDate < earliest) {
          earliest = rec.workDate;
        }
      }
    }
    return earliest;
  }, [selectedEmployee, drawerFirstCheckInDate, firstCheckInByEmployee, drawerMonthRecords]);

  const filteredEmployees = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return employees.filter((emp) => {
      if (departmentFilter && emp.department.id !== departmentFilter) return false;
      if (!q) return true;
      return (
        emp.fullName.toLowerCase().includes(q) ||
        emp.employeeCode.toLowerCase().includes(q) ||
        emp.department.name.toLowerCase().includes(q)
      );
    });
  }, [employees, departmentFilter, searchQuery]);

  const drawerCalendarMap = useMemo(() => {
    const map: Record<string, AttendanceDayRecord> = {};
    const daysInMonth = new Date(drawerYear, drawerMonth + 1, 0).getDate();
    const tz = shiftSettings?.timezone ?? 'Asia/Dhaka';

    const byDate = new Map<string, OrgAttendanceListItem>();
    for (const rec of drawerMonthRecords) {
      byDate.set(rec.workDate, rec);
    }

    for (let day = 1; day <= daysInMonth; day += 1) {
      const d = new Date(drawerYear, drawerMonth, day);
      const key = formatDateKey(d);
      const rec = byDate.get(key);

      if (rec) {
        if (
          rec.isDerived &&
          rec.status === 'absent' &&
          (!effectiveDrawerFirstCheckInDate || key < effectiveDrawerFirstCheckInDate)
        ) {
          map[key] = { date: key, status: 'empty', note: 'No attendance record' };
        } else {
          const workedMinutes = computeWorkedMinutes(rec.checkInAt, rec.checkOutAt);
          map[key] = {
            date: key,
            status: rec.status,
            checkInIso: rec.checkInAt,
            checkInTime: formatTimeFromIso(rec.checkInAt, tz),
            checkOutIso: rec.checkOutAt ?? null,
            checkOutTime: formatTimeFromIso(rec.checkOutAt, tz),
            workedMinutes,
            workedDuration: formatWorkedDuration(workedMinutes),
            lateMinutes: rec.lateMinutes,
            note: rec.note ?? undefined,
            isDerived: rec.isDerived,
          };
        }
      } else if (isOrgWeekendDateKey(key, shiftSettings)) {
        map[key] = { date: key, status: 'weekend' };
      } else if (key > todayKey) {
        map[key] = { date: key, status: 'future' };
      } else if (key === todayKey) {
        map[key] = { date: key, status: 'pending' };
      } else {
        // No attendance data returned (e.g. before first check-in date) -> leave empty, not absent
        map[key] = { date: key, status: 'empty' };
      }
    }
    return map;
  }, [
    drawerYear,
    drawerMonth,
    drawerMonthRecords,
    todayKey,
    effectiveDrawerFirstCheckInDate,
    shiftSettings,
  ]);

  const drawerSummary = useMemo(() => {
    const values = Object.values(drawerCalendarMap);
    const present = values.filter(
      (r) => r.status === 'present' || r.status === 'first_day',
    ).length;
    const late = values.filter((r) => r.status === 'late').length;
    const absent = values.filter((r) => r.status === 'absent').length;
    const attended = present + late;
    const totalWorkedMinutes = values.reduce(
      (sum, r) => sum + (typeof r.workedMinutes === 'number' ? r.workedMinutes : 0),
      0,
    );
    const hasWorkedData = values.some((r) => typeof r.workedMinutes === 'number');
    return {
      present,
      late,
      absent,
      attended,
      totalWorkedLabel: hasWorkedData
        ? (formatWorkedDuration(totalWorkedMinutes) ?? '0m')
        : '—',
    };
  }, [drawerCalendarMap]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: EASE }}
      className="space-y-6"
    >
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#23302B] pb-5">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
            <CalendarCheck className="h-5 w-5" />
          </span>
          <h1 className="font-heading text-2xl font-bold tracking-[-0.02em] text-[#F0F5F2] md:text-3xl">
            Employee Attendance
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-2xl border border-[#23302B] bg-[#131A17] px-3.5 py-2 text-xs">
            <Clock className="h-4 w-4 text-[#4CAF7D]" />
            <span className="text-[#A3B3AC]">Shift:</span>
            <strong className="text-[#F0F5F2]">
              {shiftSettings
                ? `${format24hTo12h(shiftSettings.workStart)} – ${format24hTo12h(shiftSettings.workEnd)}`
                : '—'}
            </strong>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#6E8078]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search employee..."
              className="h-10 w-full rounded-2xl border border-[#23302B] bg-[#131A17] pr-3.5 pl-10 text-sm text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D]"
            />
          </div>

          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            aria-label="Filter by department"
            className="h-10 rounded-2xl border border-[#23302B] bg-[#131A17] px-3.5 text-xs font-medium text-[#F0F5F2] outline-none focus:border-[#4CAF7D]"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Last 5 Days Attendance Matrix Table */}
      <section className="overflow-hidden rounded-3xl border border-[#23302B] bg-[#131A17]">
        {isLoading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#23302B] border-t-[#4CAF7D]" />
          </div>
        ) : filteredEmployees.length === 0 ? (
          <div className="py-14 text-center text-sm text-[#6E8078]">No employees found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="mobile-card-table mobile-attendance-table w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#23302B] bg-[#0B0F0E]/40 text-[12.5px] font-semibold tracking-[0.06em] text-[#6E8078] uppercase">
                  <th className="px-6 py-4">Employee</th>
                  <th className="px-6 py-4">Department</th>
                  {last7Days.map((dayIso) => {
                    const h = formatShortDayHeader(dayIso);
                    return (
                      <th key={dayIso} className="px-3 py-4 text-center">
                        <div>{h.weekday}</div>
                        <div className="font-mono text-[11.5px] text-[#A3B3AC]">{h.label}</div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#23302B]/60 md:divide-y">
                {filteredEmployees.map((emp) => (
                  <tr
                    key={emp.id}
                    onClick={() => {
                      setDrawerFirstCheckInDate(null);
                      setSelectedEmployee(emp);
                    }}
                    className="cursor-pointer transition-colors hover:bg-[#1A2420]/75"
                  >
                    <td data-primary="true" className="px-6 py-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-3">
                          <EmployeeAvatar
                            name={emp.fullName}
                            avatarUrl={resolveEmployeeAvatarUrl(avatars, emp.user?.id, emp.id)}
                            size="md"
                          />
                          <div className="min-w-0">
                            <div className="truncate font-medium text-[#F0F5F2]">
                              {emp.fullName}
                            </div>
                            <div className="truncate text-xs text-[#6E8078]">
                              {emp.designation.title}
                            </div>
                          </div>
                        </div>
                        <ChevronRight
                          aria-hidden="true"
                          className="h-4 w-4 shrink-0 text-[#6E8078] md:hidden"
                        />
                      </div>
                    </td>
                    <td
                      data-label="Department"
                      data-meta-row="true"
                      className="px-6 py-4 text-xs text-[#A3B3AC]"
                    >
                      {emp.department.name}
                    </td>
                    {last7Days.map((dayIso) => {
                      const rec = fiveDayLookup.get(`${emp.id}:${dayIso}`);
                      const empFirstCheckIn = firstCheckInByEmployee.get(emp.id) ?? null;
                      const isPreFirstCheckInAbsent =
                        rec?.isDerived &&
                        rec.status === 'absent' &&
                        (!empFirstCheckIn || dayIso < empFirstCheckIn);
                      const status = isPreFirstCheckInAbsent
                        ? dayIso === todayKey
                          ? 'pending'
                          : 'empty'
                        : rec
                          ? rec.status
                          : isOrgWeekendDateKey(dayIso, shiftSettings)
                            ? 'weekend'
                            : dayIso === todayKey
                              ? 'pending'
                              : 'empty';
                      const style = ATTENDANCE_STATUS_STYLE[status];
                      const header = formatShortDayHeader(dayIso);

                      return (
                        <td
                          key={dayIso}
                          data-day-cell="true"
                          className="px-3 py-4 text-center"
                        >
                          <span className="text-[10.5px] font-semibold text-[#6E8078] uppercase md:hidden">
                            {header.weekday.slice(0, 2)}
                          </span>
                          <span className="font-mono text-[10.5px] text-[#A3B3AC] md:hidden">
                            {header.label.slice(3)}
                          </span>
                          {status === 'empty' ? (
                            <span className="text-xs text-[#6E8078]">—</span>
                          ) : (
                            <>
                              <span
                                title={style.label}
                                className={cn(
                                  'inline-flex items-center justify-center rounded-full border px-1.5 py-0.5 text-[11.5px] font-semibold md:hidden',
                                  style.badge,
                                )}
                              >
                                {MOBILE_STATUS_SHORT[status] ?? '—'}
                              </span>
                              <span
                                className={cn(
                                  'hidden items-center rounded-full border px-2.5 py-0.5 text-[12.5px] font-medium md:inline-flex',
                                  style.badge,
                                )}
                              >
                                {style.label}
                              </span>
                            </>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Right-Side Slide Drawer with Employee Monthly Calendar */}
      <AnimatePresence>
        {selectedEmployee && (
          <div
            className="fixed inset-0 z-50 flex justify-end"
            role="dialog"
            aria-modal="true"
            aria-label={`${selectedEmployee.fullName} monthly attendance`}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={BACKDROP_TRANSITION}
              onClick={handleCloseEmployeeDrawer}
              className="fixed inset-0 bg-black/55 backdrop-blur-sm"
            />

            <motion.aside
              ref={drawerAsideRef}
              initial={DRAWER_RIGHT_INITIAL}
              animate={DRAWER_RIGHT_ANIMATE}
              exit={DRAWER_RIGHT_EXIT}
              transition={SIDE_PANEL_TRANSITION}
              style={{ x: drawerDragX }}
              {...drawerSwipeHandlers}
              className="relative z-10 flex h-full w-full touch-pan-y flex-col overflow-y-auto border-l border-[#23302B] bg-[#131A17] p-4 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] shadow-2xl sm:p-6 md:w-[82vw] lg:w-[66.6667vw] lg:min-w-[780px] xl:max-w-[1240px]"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none fixed top-1/2 left-1.5 z-20 h-12 w-1 -translate-y-1/2 rounded-full bg-[#A3B3AC]/30 md:hidden"
              />
              <div className="flex items-start justify-between gap-3 border-b border-[#23302B] pb-4">
                <div className="flex min-w-0 items-center gap-3">
                  <EmployeeAvatar
                    name={selectedEmployee.fullName}
                    avatarUrl={resolveEmployeeAvatarUrl(
                      avatars,
                      selectedEmployee.user?.id,
                      selectedEmployee.id,
                    )}
                    size="lg"
                    className="h-11 w-11 border-[#2E8B57]/50 sm:h-12 sm:w-12"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <h2 className="truncate font-heading text-base font-bold text-[#F0F5F2] sm:text-lg">
                        {selectedEmployee.fullName}
                      </h2>
                      <span className="shrink-0 rounded-lg border border-[#23302B] bg-[#0B0F0E] px-2 py-0.5 font-mono text-[12.5px] text-[#4CAF7D] sm:text-xs">
                        {selectedEmployee.employeeCode}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#A3B3AC]">
                      {selectedEmployee.designation.title} · {selectedEmployee.department.name}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleCloseEmployeeDrawer}
                  aria-label="Close attendance drawer"
                  className="shrink-0 rounded-xl p-2 text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Monthly Totals */}
              <div className="mt-5 grid grid-cols-2 gap-2.5 text-center sm:grid-cols-5">
                <div className="rounded-2xl border border-[#23302B] bg-[#0B0F0E]/75 p-3">
                  <span className="text-[12.5px] text-[#A3B3AC]">Attended</span>
                  <p className="mt-1 min-h-[28px] font-heading text-xl font-bold text-[var(--attendance-present)]">
                    {isLoadingDrawer ? (
                      <span className="mx-auto inline-block h-6 w-8 animate-pulse rounded bg-[#1A2420]" />
                    ) : (
                      drawerSummary.attended
                    )}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#23302B] bg-[#0B0F0E]/75 p-3">
                  <span className="text-[12.5px] text-[#A3B3AC]">Present</span>
                  <p className="mt-1 min-h-[28px] font-heading text-xl font-bold text-[var(--attendance-present)]">
                    {isLoadingDrawer ? (
                      <span className="mx-auto inline-block h-6 w-8 animate-pulse rounded bg-[#1A2420]" />
                    ) : (
                      drawerSummary.present
                    )}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#23302B] bg-[#0B0F0E]/75 p-3">
                  <span className="text-[12.5px] text-[#A3B3AC]">Late</span>
                  <p className="mt-1 min-h-[28px] font-heading text-xl font-bold text-[var(--attendance-late)]">
                    {isLoadingDrawer ? (
                      <span className="mx-auto inline-block h-6 w-8 animate-pulse rounded bg-[#1A2420]" />
                    ) : (
                      drawerSummary.late
                    )}
                  </p>
                </div>
                <div className="rounded-2xl border border-[#23302B] bg-[#0B0F0E]/75 p-3">
                  <span className="text-[12.5px] text-[#A3B3AC]">Absent</span>
                  <p className="mt-1 min-h-[28px] font-heading text-xl font-bold text-[var(--attendance-absent)]">
                    {isLoadingDrawer ? (
                      <span className="mx-auto inline-block h-6 w-8 animate-pulse rounded bg-[#1A2420]" />
                    ) : (
                      drawerSummary.absent
                    )}
                  </p>
                </div>
                <div className="col-span-2 rounded-2xl border border-[#23302B] bg-[#0B0F0E]/75 p-3 sm:col-span-1">
                  <span className="inline-flex items-center gap-1 text-[12.5px] text-[#A3B3AC]">
                    <Timer className="h-3 w-3 text-[#4CAF7D]" />
                    Total Worked
                  </span>
                  <p className="mt-1 min-h-[28px] font-heading text-xl font-bold text-[#F0F5F2]">
                    {isLoadingDrawer ? (
                      <span className="mx-auto inline-block h-6 w-14 animate-pulse rounded bg-[#1A2420]" />
                    ) : (
                      drawerSummary.totalWorkedLabel
                    )}
                  </p>
                </div>
              </div>

              {/* Expanded Detailed Monthly Calendar (2/3 Screen Drawer) */}
              <div className="mt-5">
                {isLoadingDrawer ? (
                  <div className="flex h-[540px] items-center justify-center rounded-3xl border border-[#23302B] bg-[#0B0F0E]/50">
                    <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#23302B] border-t-[#4CAF7D]" />
                  </div>
                ) : (
                  <AttendanceCalendar
                    variant="detailed"
                    year={drawerYear}
                    month={drawerMonth}
                    todayKey={todayKey}
                    selectedDateKey={drawerSelectedDate}
                    recordsByDate={drawerCalendarMap}
                    onSelectDate={setDrawerSelectedDate}
                    onMonthChange={(y, m) => {
                      setDrawerYear(y);
                      setDrawerMonth(m);
                    }}
                  />
                )}
              </div>

              {/* Selected Day Detail (3 crisp metric cards on mobile & desktop) */}
              {drawerCalendarMap[drawerSelectedDate] && (
                <div className="mt-4 rounded-2xl border border-[#23302B] bg-[#0B0F0E]/75 p-3.5 text-xs sm:p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-[#A3B3AC]">
                      {drawerSelectedDate}
                    </span>
                    <span
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 text-[12.5px] font-medium',
                        ATTENDANCE_STATUS_STYLE[drawerCalendarMap[drawerSelectedDate].status].badge,
                      )}
                    >
                      {ATTENDANCE_STATUS_STYLE[drawerCalendarMap[drawerSelectedDate].status].label}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    <div className="rounded-xl border border-[#23302B]/70 bg-[#131A17] px-2.5 py-2 text-center sm:text-left">
                      <span className="block text-[11.5px] font-medium text-[#6E8078]">
                        Check In:
                      </span>
                      <strong className="mt-0.5 block font-mono text-xs text-[#F0F5F2] sm:text-sm">
                        {drawerCalendarMap[drawerSelectedDate].checkInTime ?? '—'}
                      </strong>
                    </div>
                    <div className="rounded-xl border border-[#23302B]/70 bg-[#131A17] px-2.5 py-2 text-center sm:text-left">
                      <span className="block text-[11.5px] font-medium text-[#6E8078]">
                        Check Out:
                      </span>
                      <strong className="mt-0.5 block font-mono text-xs text-[#F0F5F2] sm:text-sm">
                        {drawerCalendarMap[drawerSelectedDate].checkOutTime ?? '—'}
                      </strong>
                    </div>
                    <div className="rounded-xl border border-[#23302B]/70 bg-[#131A17] px-2.5 py-2 text-center sm:text-left">
                      <span className="block text-[11.5px] font-medium text-[#6E8078]">
                        Working Time:
                      </span>
                      <strong className="mt-0.5 block font-mono text-xs text-[#4CAF7D] sm:text-sm">
                        {drawerCalendarMap[drawerSelectedDate].workedDuration ?? '—'}
                      </strong>
                    </div>
                  </div>
                </div>
              )}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
