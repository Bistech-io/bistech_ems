'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowUpRight,
  Building2,
  CalendarCheck,
  CheckCircle2,
  CheckSquare,
  Clock,
  Crown,
  KeyRound,
  Layers,
  LayoutGrid,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { ACCOUNT_NAV_ITEMS, getFilteredNavigation } from '@/config/navigation';
import {
  can,
  getRoleLabel,
  isCustomRoleName,
  type RoleName,
} from '@/lib/auth/permissions';
import { useAuth } from '@/providers/auth-provider';
import { fetchOrganizationSettings } from '@/features/attendance/api';
import { hasOfficeHoursStarted } from '@/features/attendance/lib/attendance-popup-window';
import type { OrganizationShiftSettings } from '@/features/attendance/types';
import {
  NOTIFICATION_SYNC_EVENT,
  type NotificationSyncDetail,
} from '@/features/notifications/hooks';
import { fetchDashboardSummary, type SummaryDashboardData } from '../api';
import type { EmployeeTaskItem } from '../types';
import { MyTasksTable } from './my-tasks-table';
import { RecentNotificationsCard } from './recent-notifications-card';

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

const ROLE_DASHBOARD_META: Record<
  RoleName,
  {
    title: string;
    badge: string;
  }
> = {
  super_admin: {
    title: 'Super Admin Dashboard',
    badge: 'Super Admin Workspace',
  },
  hr_manager: {
    title: 'HR Manager Dashboard',
    badge: 'HR Manager Workspace',
  },
  dept_head: {
    title: 'Department Head Dashboard',
    badge: 'Department Head Workspace',
  },
  employee: {
    title: 'Dashboard',
    badge: 'Employee Workspace',
  },
};

export function EmployeeDashboard() {
  const { user, isAuthenticated, isLoading: isAuthLoading, activeRole } = useAuth();
  const [summary, setSummary] = useState<SummaryDashboardData | null>(null);
  const [shiftSettings, setShiftSettings] = useState<OrganizationShiftSettings | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const initTimer = setTimeout(() => setNow(new Date()), 0);
    const interval = setInterval(() => setNow(new Date()), 60_000);
    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
    };
  }, []);

  const role: RoleName = activeRole ?? 'employee';
  const roleDisplayLabel = getRoleLabel(role);
  const isCustomRole = isCustomRoleName(role);
  const meta = ROLE_DASHBOARD_META[role] ?? {
    title: `${roleDisplayLabel} Dashboard`,
    badge: `${roleDisplayLabel} Workspace`,
  };
  const isWaitingForSummary = isAuthLoading || (isAuthenticated && isLoading);

  const authorizedModules = useMemo(() => {
    const navItems = getFilteredNavigation(user)
      .flatMap((group) =>
        group.items.map((item) => ({
          ...item,
          groupLabel: group.label,
        })),
      )
      .filter((item) => item.href !== '/dashboard');

    const accountItems = ACCOUNT_NAV_ITEMS.map((item) => ({
      ...item,
      groupLabel: 'Account',
    }));

    return [...navItems, ...accountItems];
  }, [user]);

  const permissionEntries = useMemo(
    () =>
      Object.entries(user?.permissions ?? {}).sort(([a], [b]) =>
        a.localeCompare(b),
      ),
    [user?.permissions],
  );

  const resolvedView: 'super_admin' | 'hr_manager' | 'dept_head' | 'employee' | 'custom' =
    useMemo(() => {
      if (
        role === 'super_admin' ||
        role === 'hr_manager' ||
        role === 'dept_head' ||
        role === 'employee'
      ) {
        return role;
      }

      if (
        summary?.company ||
        summary?.primaryRole === 'super_admin' ||
        can(user, 'role.manage', 'org') ||
        can(user, 'audit.read', 'org') ||
        can(user, 'org.settings.manage', 'org')
      ) {
        return 'super_admin';
      }

      if (
        summary?.hr ||
        summary?.primaryRole === 'hr_manager' ||
        can(user, 'dashboard.read', 'org') ||
        can(user, 'employee.read', 'org') ||
        can(user, 'attendance.read', 'org')
      ) {
        return 'hr_manager';
      }

      if (summary?.me || user?.employeeId) {
        if (
          summary?.primaryRole === 'department_head' ||
          can(user, 'dashboard.read', 'department') ||
          can(user, 'task.review', 'department')
        ) {
          return 'dept_head';
        }
        return 'employee';
      }

      return 'custom';
    }, [role, summary, user]);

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
    if (!isAuthenticated) return;
    let cancelled = false;
    let settled = false;
    const startTimer = setTimeout(() => {
      if (!cancelled && !settled) setIsLoading(true);
    }, 0);

    const applySummaryResponse = (res: SummaryDashboardData) => {
      if (cancelled) return;
      setSummary(res);
      if (res.company?.workStart) {
        setShiftSettings({
          workStart: res.company.workStart,
          workEnd: res.company.workEnd,
          graceMinutes: res.company.graceMinutes,
          timezone: res.company.timezone,
        });
      } else if (res.hr?.workStart) {
        setShiftSettings({
          workStart: res.hr.workStart,
          workEnd: res.hr.workEnd,
          graceMinutes: res.hr.graceMinutes,
          timezone: res.hr.timezone,
        });
      } else if (res.me?.employee?.workStart) {
        setShiftSettings({
          workStart: res.me.employee.workStart,
          workEnd: res.me.employee.workEnd,
          graceMinutes: res.me.employee.graceMinutes,
          timezone: res.me.employee.timezone,
        });
      }
    };

    const loadSummary = (isInitial: boolean) => {
      fetchDashboardSummary()
        .then(applySummaryResponse)
        .catch(() => {
          // Keep dashboard resilient if backend summary is unavailable
        })
        .finally(() => {
          if (isInitial) {
            settled = true;
            clearTimeout(startTimer);
            if (!cancelled) {
              setIsLoading(false);
            }
          }
        });
    };

    loadSummary(true);

    const handleAttendanceSync = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          mode?: 'check-in' | 'check-out';
          record?: {
            status?: 'present' | 'late' | 'absent';
            checkInAt?: string | null;
            lateMinutes?: number;
            source?: 'web' | 'hr_correction' | null;
          };
        }>
      ).detail;

      if (detail?.record) {
        const rec = detail.record;
        setSummary((prev) => {
          if (!prev?.me) return prev;
          return {
            ...prev,
            me: {
              ...prev.me,
              todayAttendance: {
                ...prev.me.todayAttendance,
                status: rec.status ?? prev.me.todayAttendance.status,
                checkInAt:
                  rec.checkInAt !== undefined
                    ? rec.checkInAt
                    : prev.me.todayAttendance.checkInAt,
                lateMinutes:
                  rec.lateMinutes !== undefined
                    ? rec.lateMinutes
                    : prev.me.todayAttendance.lateMinutes,
                source:
                  rec.source !== undefined
                    ? rec.source
                    : prev.me.todayAttendance.source,
              },
            },
          };
        });
      }

      loadSummary(false);
    };

    const handleNotificationSync = (event: Event) => {
      const detail = (event as CustomEvent<NotificationSyncDetail>).detail;
      const nowIso = new Date().toISOString();

      if (detail?.action === 'mark-read' && detail.notificationId) {
        setSummary((prev) => {
          if (!prev?.me?.recentNotifications) return prev;
          return {
            ...prev,
            me: {
              ...prev.me,
              recentNotifications: prev.me.recentNotifications.map((item) =>
                item.id === detail.notificationId && !item.readAt
                  ? { ...item, readAt: nowIso }
                  : item,
              ),
            },
          };
        });
        return;
      }

      if (detail?.action === 'mark-all-read') {
        setSummary((prev) => {
          if (!prev?.me?.recentNotifications) return prev;
          return {
            ...prev,
            me: {
              ...prev.me,
              recentNotifications: prev.me.recentNotifications.map((item) =>
                item.readAt ? item : { ...item, readAt: nowIso },
              ),
            },
          };
        });
        return;
      }

      loadSummary(false);
    };

    window.addEventListener('ems:attendance-checked-in', handleAttendanceSync);
    window.addEventListener('ems:attendance-updated', handleAttendanceSync);
    window.addEventListener(NOTIFICATION_SYNC_EVENT, handleNotificationSync);

    return () => {
      settled = true;
      clearTimeout(startTimer);
      cancelled = true;
      window.removeEventListener('ems:attendance-checked-in', handleAttendanceSync);
      window.removeEventListener('ems:attendance-updated', handleAttendanceSync);
      window.removeEventListener(NOTIFICATION_SYNC_EVENT, handleNotificationSync);
    };
  }, [isAuthenticated]);

  const persona = useMemo(() => {
    const emp = summary?.me?.employee;
    const fullName = emp?.fullName || user?.name || 'Team Member';
    const employeeCode =
      emp?.employeeCode ||
      (user?.employeeId && user.employeeId.startsWith('BST-') ? user.employeeId : null) ||
      '—';
    const department = emp?.department || '—';
    const teamName = emp?.teams?.[0] || '—';
    const designation = emp?.designation || user?.roleTitle || getRoleLabel(role);

    return {
      fullName,
      employeeCode,
      department,
      teamName,
      designation,
    };
  }, [summary, user, role]);

  const myTaskRows: EmployeeTaskItem[] = useMemo(() => {
    const items = summary?.me?.tasks.items ?? [];
    return items.map((t) => ({
      id: t.taskId,
      title: t.title,
      projectOrTeam: t.teamName || t.departmentName || 'Workspace',
      assignmentType: t.assignmentType,
      status: t.status,
      priority: t.priority,
      dueDate: t.dueDate ?? '',
      dueLabel: t.dueDate ?? 'No deadline',
      isOverdue: t.isOverdue,
      isDueSoon: t.isDueSoon,
    }));
  }, [summary]);

  const company = summary?.company;
  const hr = summary?.hr ?? summary?.company;
  const me = summary?.me;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: EASE }}
      className="space-y-6"
    >
      {/* Clean Role Header with Eye-Catchy Dynamic Designation */}
      <header className="flex flex-col gap-3.5 border-b border-[#23302B] pb-4 lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:pb-5">
        {isAuthLoading ? (
          <div className="space-y-2.5">
            <div className="h-3.5 w-36 animate-pulse rounded bg-[#1A2420]" />
            <div className="h-8 w-56 animate-pulse rounded-lg bg-[#1A2420]" />
            <div className="h-6 w-48 animate-pulse rounded-full bg-[#1A2420]" />
          </div>
        ) : (
          <div className="min-w-0">
            <p className="text-xs font-semibold tracking-[0.08em] text-[#4CAF7D] uppercase">
              {meta.badge}
            </p>
            <h1 className="mt-1 font-heading text-2xl font-bold tracking-[-0.02em] text-[#F0F5F2] md:text-3xl">
              {meta.title}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 sm:mt-2.5 sm:gap-3">
              <span className="font-heading text-base font-semibold tracking-[-0.01em] text-[#F0F5F2] sm:text-lg md:text-xl">
                {persona.fullName}
              </span>
              <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-[#2E8B57]/40 bg-[#1F5C3A]/35 px-3 py-1 text-xs font-semibold tracking-wide text-[#4CAF7D]">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#4CAF7D]" />
                <span className="truncate">{persona.designation}</span>
              </span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap sm:items-center sm:gap-2.5">
          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#23302B] bg-[#131A17] px-3.5 py-2 text-xs sm:justify-start">
            <span className="inline-flex items-center gap-2">
              <Clock className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
              <span className="text-[#A3B3AC]">Shift:</span>
            </span>
            <strong className="whitespace-nowrap text-[#F0F5F2]">
              {shiftSettings ? (
                `${format24hTo12h(shiftSettings.workStart)} – ${format24hTo12h(shiftSettings.workEnd)}`
              ) : (
                <span className="inline-block h-3.5 w-32 animate-pulse rounded bg-[#1A2420] align-middle" />
              )}
            </strong>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#23302B] bg-[#131A17] px-3.5 py-2 text-xs sm:justify-start sm:px-4 sm:py-2.5">
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
              <span className="font-medium text-[#A3B3AC]">Role:</span>
            </span>
            <span className="truncate font-semibold text-[#F0F5F2]">
              {isAuthLoading ? (
                <span className="inline-block h-3.5 w-20 animate-pulse rounded bg-[#1A2420] align-middle" />
              ) : (
                getRoleLabel(role)
              )}
            </span>
          </div>
        </div>
      </header>

      {isWaitingForSummary ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {[1, 2, 3, 4].map((card) => (
              <div
                key={card}
                className="h-28 animate-pulse rounded-2xl border border-[#23302B] bg-[#131A17]"
              />
            ))}
          </div>
          <div className="grid gap-5 sm:gap-6 lg:grid-cols-12">
            <div className="h-64 animate-pulse rounded-3xl border border-[#23302B] bg-[#131A17] lg:col-span-7" />
            <div className="h-64 animate-pulse rounded-3xl border border-[#23302B] bg-[#131A17] lg:col-span-5" />
          </div>
        </div>
      ) : (
        <>
          {/* SUPER ADMIN / CUSTOM GOVERNANCE VIEW */}
          {resolvedView === 'super_admin' && (
            <div className="space-y-5 sm:space-y-6">
              <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Active Workforce</span>
                    <Users className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
                  </div>
                  <p className="mt-2.5 font-heading text-2xl font-bold text-[#F0F5F2] sm:mt-3">
                    {company?.workforce.activeEmployees ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-[#6E8078]">
                    +{company?.workforce.joinersThisMonth ?? 0} joined this month
                  </p>
                </div>

                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Today Attendance</span>
                    <CalendarCheck className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
                  </div>
                  <p className="mt-2.5 font-heading text-2xl font-bold text-[#F0F5F2] sm:mt-3">
                    {company?.todayAttendance.attendanceRatePercent ?? 0}%
                  </p>
                  <p className="mt-1 text-xs text-[#6E8078]">
                    {company?.todayAttendance.presentCount ?? 0} present ·{' '}
                    {company?.todayAttendance.lateCount ?? 0} late
                  </p>
                </div>

                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Departments</span>
                    <Building2 className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
                  </div>
                  <p className="mt-2.5 font-heading text-2xl font-bold text-[#F0F5F2] sm:mt-3">
                    {company?.governance.departmentsWithHead ?? 0} /{' '}
                    {company?.governance.totalDepartments ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-[#6E8078]">
                    {company?.governance.activeTeamsCount ?? 0} active teams
                  </p>
                </div>

                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Open Org Tasks</span>
                    <Layers className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                  </div>
                  <p className="mt-2.5 font-heading text-2xl font-bold text-[#F0F5F2] sm:mt-3">
                    {company?.tasks.openCount ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-[#6E8078]">
                    {company?.tasks.overdueCount ?? 0} overdue ·{' '}
                    {company?.governance.pendingReviewsCount ?? 0} pending review
                  </p>
                </div>
              </section>

              <div className="grid gap-5 sm:gap-6 lg:grid-cols-12">
                {/* Department Breakdown */}
                <section className="min-w-0 rounded-3xl border border-[#23302B] bg-[#131A17] p-4 sm:p-6 lg:col-span-7">
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-base font-semibold text-[#F0F5F2]">
                      Department Headcount
                    </h2>
                    <Link
                      href="/admin/leadership"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#4CAF7D] hover:underline"
                    >
                      <span>Manage Leadership</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <div className="mt-4 divide-y divide-[#23302B]/70">
                    {(company?.workforce.departmentSummary ?? []).length === 0 ? (
                      <p className="py-6 text-center text-xs text-[#6E8078]">
                        No departments recorded yet.
                      </p>
                    ) : (
                      company!.workforce.departmentSummary.map((dept) => (
                        <div
                          key={dept.departmentId}
                          className="flex items-center justify-between py-3 text-sm"
                        >
                          <span className="font-medium text-[#F0F5F2]">
                            {dept.departmentName}
                          </span>
                          <span className="rounded-full border border-[#23302B] bg-[#0B0F0E] px-3 py-0.5 text-xs font-semibold text-[#4CAF7D]">
                            {dept.activeCount} active
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* Recent Audit Events & Quick Actions */}
                <section className="flex min-w-0 flex-col gap-5 rounded-3xl border border-[#23302B] bg-[#131A17] p-4 sm:p-6 lg:col-span-5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-base font-semibold text-[#F0F5F2]">
                      Recent Governance Activity
                    </h2>
                    <Crown className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
                  </div>

                  <div className="space-y-2.5">
                    {(company?.recentAuditLogs ?? []).length === 0 ? (
                      <p className="py-4 text-center text-xs text-[#6E8078]">
                        No recent audit events.
                      </p>
                    ) : (
                      company!.recentAuditLogs.slice(0, 5).map((log) => (
                        <div
                          key={log.id}
                          className="rounded-2xl border border-[#23302B]/80 bg-[#0B0F0E]/70 px-3.5 py-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="min-w-0 truncate font-mono font-medium text-[#4CAF7D]">
                              {log.action}
                            </span>
                            <span className="shrink-0 text-[12.5px] text-[#6E8078]">
                              {log.actorName ?? 'System'}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>

                  <div className="mt-auto grid grid-cols-2 gap-2.5 border-t border-[#23302B] pt-4">
                    {isCustomRole ? (
                      authorizedModules.slice(0, 4).map((mod) => {
                        const ModIcon = mod.icon;
                        return (
                          <Link
                            key={mod.id}
                            href={mod.href}
                            className="flex items-center justify-center gap-1.5 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 py-2 text-xs font-medium text-[#F0F5F2] transition-colors hover:border-[#2E8B57] hover:text-[#4CAF7D]"
                          >
                            <ModIcon className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{mod.label}</span>
                          </Link>
                        );
                      })
                    ) : (
                      <>
                        <Link
                          href="/tasks"
                          className="flex items-center justify-center gap-1.5 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 py-2 text-xs font-medium text-[#F0F5F2] transition-colors hover:border-[#2E8B57] hover:text-[#4CAF7D]"
                        >
                          <CheckSquare className="h-3.5 w-3.5" />
                          <span>Full Task Board</span>
                        </Link>
                        <Link
                          href="/employees"
                          className="flex items-center justify-center gap-1.5 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 py-2 text-xs font-medium text-[#F0F5F2] transition-colors hover:border-[#2E8B57] hover:text-[#4CAF7D]"
                        >
                          <Users className="h-3.5 w-3.5" />
                          <span>Directory</span>
                        </Link>
                      </>
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* HR MANAGER / ORG WORKFORCE VIEW */}
          {resolvedView === 'hr_manager' && (
            <div className="space-y-5 sm:space-y-6">
              <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Active Employees</span>
                    <UserCheck className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
                  </div>
                  <p className="mt-2.5 font-heading text-2xl font-bold text-[#F0F5F2] sm:mt-3">
                    {hr?.workforce.activeEmployees ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-[#6E8078]">
                    {hr?.workforce.joinersThisMonth ?? 0} new this month
                  </p>
                </div>

                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Checked In Today</span>
                    <CalendarCheck className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
                  </div>
                  <p className="mt-2.5 font-heading text-2xl font-bold text-[#F0F5F2] sm:mt-3">
                    {(hr?.todayAttendance.presentCount ?? 0) +
                      (hr?.todayAttendance.lateCount ?? 0)}
                  </p>
                  <p className="mt-1 text-xs text-[#6E8078]">
                    {hr?.todayAttendance.notCheckedInCount ?? 0} not arrived ·{' '}
                    {hr?.todayAttendance.absentCount ?? 0} absent
                  </p>
                </div>

                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Attendance Rate</span>
                    <TrendingUp className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
                  </div>
                  <p className="mt-2.5 font-heading text-2xl font-bold text-[#F0F5F2] sm:mt-3">
                    {hr?.monthlyAttendance.attendanceRatePercent ?? 0}%
                  </p>
                  <p className="mt-1 text-xs text-[#6E8078]">Monthly org average</p>
                </div>

                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Ongoing Tasks</span>
                    <Clock className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                  </div>
                  <p className="mt-2.5 font-heading text-2xl font-bold text-[#F0F5F2] sm:mt-3">
                    {hr?.tasks.openCount ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-[#6E8078]">
                    {hr?.tasks.completionRatePercent ?? 0}% completion
                  </p>
                </div>
              </section>

              <div className="grid gap-5 sm:gap-6 lg:grid-cols-12">
                <section className="min-w-0 rounded-3xl border border-[#23302B] bg-[#131A17] p-4 sm:p-6 lg:col-span-7">
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-base font-semibold text-[#F0F5F2]">
                      Recent Joiners
                    </h2>
                    <Link
                      href="/employees"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#4CAF7D] hover:underline"
                    >
                      <span>Manage Employees</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>

                  <div className="mt-4 divide-y divide-[#23302B]/70">
                    {(hr?.recentJoiners ?? []).length === 0 ? (
                      <p className="py-6 text-center text-xs text-[#6E8078]">
                        No recent onboarding records.
                      </p>
                    ) : (
                      hr!.recentJoiners.slice(0, 6).map((emp) => (
                        <div
                          key={emp.id}
                          className="flex items-center justify-between py-3 text-sm"
                        >
                          <div>
                            <p className="font-medium text-[#F0F5F2]">{emp.fullName}</p>
                            <p className="text-xs text-[#6E8078]">
                              {emp.designationTitle} · {emp.departmentName}
                            </p>
                          </div>
                          <span className="font-mono text-xs text-[#4CAF7D]">
                            {emp.employeeCode}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                <section className="min-w-0 rounded-3xl border border-[#23302B] bg-[#131A17] p-4 sm:p-6 lg:col-span-5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-base font-semibold text-[#F0F5F2]">
                      Department Distribution
                    </h2>
                    <Building2 className="h-4 w-4 text-[#4CAF7D]" />
                  </div>

                  <div className="mt-4 space-y-2.5">
                    {(hr?.workforce.departmentSummary ?? []).length === 0 ? (
                      <p className="py-6 text-center text-xs text-[#6E8078]">
                        No departments available.
                      </p>
                    ) : (
                      hr!.workforce.departmentSummary.map((dept) => (
                        <div
                          key={dept.departmentId}
                          className="flex items-center justify-between rounded-2xl border border-[#23302B]/80 bg-[#0B0F0E]/70 px-3.5 py-2.5 text-xs"
                        >
                          <span className="font-medium text-[#F0F5F2]">
                            {dept.departmentName}
                          </span>
                          <span className="font-semibold text-[#4CAF7D]">
                            {dept.activeCount} staff
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </section>
              </div>
            </div>
          )}

          {/* DEPARTMENT HEAD VIEW */}
          {resolvedView === 'dept_head' && (
            <div className="space-y-5 sm:space-y-6">
              <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Open Tasks</span>
                    <CheckSquare className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
                  </div>
                  <p className="mt-2.5 font-heading text-2xl font-bold text-[#F0F5F2] sm:mt-3">
                    {me?.tasks.openCount ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">In Review</span>
                    <Clock className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                  </div>
                  <p className="mt-2.5 font-heading text-2xl font-bold text-[#F0F5F2] sm:mt-3">
                    {me?.tasks.countsByStatus.inReview ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Overdue</span>
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[#F59E0B]" />
                  </div>
                  <p className="mt-2.5 font-heading text-2xl font-bold text-[#F0F5F2] sm:mt-3">
                    {me?.tasks.overdueCount ?? 0}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Monthly Attendance</span>
                    <CalendarCheck className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
                  </div>
                  <p className="mt-2.5 font-heading text-2xl font-bold text-[#F0F5F2] sm:mt-3">
                    {me?.monthlyAttendance.attendanceRatePercent ?? 100}%
                  </p>
                </div>
              </section>

              <MyTasksTable tasks={myTaskRows} />
              <RecentNotificationsCard notifications={me?.recentNotifications ?? []} />
            </div>
          )}

          {/* EMPLOYEE VIEW */}
          {resolvedView === 'employee' && (
            <div className="space-y-5 sm:space-y-6">
              <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Attendance Rate</span>
                    <CalendarCheck className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
                  </div>
                  <p className="mt-2.5 font-heading text-2xl font-bold text-[#F0F5F2] sm:mt-3">
                    {me?.monthlyAttendance.attendanceRatePercent ?? 100}%
                  </p>
                  <p className="mt-1 text-xs text-[#6E8078]">
                    {me?.monthlyAttendance.presentDays ?? 0} present ·{' '}
                    {me?.monthlyAttendance.lateDays ?? 0} late
                  </p>
                </div>

                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Active Tasks</span>
                    <CheckSquare className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                  </div>
                  <p className="mt-2.5 font-heading text-2xl font-bold text-[#F0F5F2] sm:mt-3">
                    {me?.tasks.openCount ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-[#6E8078]">
                    {me?.tasks.dueSoonCount ?? 0} due soon
                  </p>
                </div>

                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Completed Tasks</span>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
                  </div>
                  <p className="mt-2.5 font-heading text-2xl font-bold text-[#F0F5F2] sm:mt-3">
                    {me?.tasks.countsByStatus.done ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-[#6E8078]">
                    {me?.tasks.completionRatePercent ?? 0}% completion
                  </p>
                </div>

                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Today Status</span>
                    <Clock className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
                  </div>
                  <p className="mt-2.5 truncate font-heading text-lg font-bold capitalize text-[#F0F5F2] sm:mt-3">
                    {(() => {
                      const rawStatus = me?.todayAttendance.status ?? 'not_checked_in';
                      const workStart = shiftSettings?.workStart ?? '10:00';
                      const tz = shiftSettings?.timezone ?? 'Asia/Dhaka';
                      if (
                        rawStatus === 'not_checked_in' &&
                        now &&
                        !hasOfficeHoursStarted(now, tz, workStart)
                      ) {
                        return `Starts ${format24hTo12h(workStart)}`;
                      }
                      return rawStatus.replace(/_/g, ' ');
                    })()}
                  </p>
                  <Link
                    href="/attendance"
                    className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#4CAF7D] hover:underline"
                  >
                    <span>Open Attendance</span>
                    <ArrowUpRight className="h-3 w-3 shrink-0" />
                  </Link>
                </div>
              </section>

              <MyTasksTable tasks={myTaskRows} />
              <RecentNotificationsCard notifications={me?.recentNotifications ?? []} />
            </div>
          )}

          {/* CUSTOM ROLE DYNAMIC WORKSPACE VIEW */}
          {resolvedView === 'custom' && (
            <div className="space-y-5 sm:space-y-6">
              <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Active Role</span>
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
                  </div>
                  <p className="mt-2.5 truncate font-heading text-lg font-bold text-[#F0F5F2] sm:mt-3 sm:text-xl">
                    {roleDisplayLabel}
                  </p>
                  <p className="mt-1 text-xs text-[#6E8078]">
                    {user?.roles.length ?? 1} assigned {(user?.roles.length ?? 1) === 1 ? 'role' : 'roles'}
                  </p>
                </div>

                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Permissions</span>
                    <KeyRound className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
                  </div>
                  <p className="mt-2.5 font-heading text-2xl font-bold text-[#F0F5F2] sm:mt-3">
                    {permissionEntries.length}
                  </p>
                  <p className="mt-1 text-xs text-[#6E8078]">Active capabilities</p>
                </div>

                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Workspaces</span>
                    <LayoutGrid className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                  </div>
                  <p className="mt-2.5 font-heading text-2xl font-bold text-[#F0F5F2] sm:mt-3">
                    {authorizedModules.length}
                  </p>
                  <p className="mt-1 text-xs text-[#6E8078]">Available modules</p>
                </div>

                <div className="rounded-2xl border border-[#23302B] bg-[#131A17] p-4 sm:p-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[#A3B3AC]">Session Status</span>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#4CAF7D]" />
                  </div>
                  <p className="mt-2.5 font-heading text-xl font-bold text-[#F0F5F2] sm:mt-3">Active</p>
                  <p className="mt-1 text-xs text-[#6E8078]">Custom policy applied</p>
                </div>
              </section>

              <div className="grid gap-5 sm:gap-6 lg:grid-cols-12">
                <section className="min-w-0 rounded-3xl border border-[#23302B] bg-[#131A17] p-4 sm:p-6 lg:col-span-7">
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-base font-semibold text-[#F0F5F2]">
                      Authorized Workspaces
                    </h2>
                    <span className="text-xs font-medium text-[#4CAF7D]">
                      {authorizedModules.length} unlocked
                    </span>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {authorizedModules.map((mod) => {
                      const ModIcon = mod.icon;
                      return (
                        <Link
                          key={mod.id}
                          href={mod.href}
                          className="group flex items-center justify-between rounded-2xl border border-[#23302B] bg-[#0B0F0E]/75 px-4 py-3 transition-colors hover:border-[#2E8B57]/60 hover:bg-[#1A2420]/70"
                        >
                          <div className="flex items-center gap-3">
                            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2E8B57]/35 bg-[#1F5C3A]/30 text-[#4CAF7D]">
                              <ModIcon className="h-4 w-4" />
                            </span>
                            <div>
                              <p className="text-sm font-semibold text-[#F0F5F2]">{mod.label}</p>
                              <p className="text-[12.5px] text-[#6E8078]">{mod.groupLabel}</p>
                            </div>
                          </div>
                          <ArrowUpRight className="h-4 w-4 text-[#6E8078] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#4CAF7D]" />
                        </Link>
                      );
                    })}
                  </div>
                </section>

                <section className="min-w-0 rounded-3xl border border-[#23302B] bg-[#131A17] p-4 sm:p-6 lg:col-span-5">
                  <div className="flex items-center justify-between">
                    <h2 className="font-heading text-base font-semibold text-[#F0F5F2]">
                      Granted Permissions
                    </h2>
                    <KeyRound className="h-4 w-4 text-[#4CAF7D]" />
                  </div>

                  {permissionEntries.length === 0 ? (
                    <p className="mt-4 text-xs text-[#6E8078]">
                      No explicit permission grants loaded yet.
                    </p>
                  ) : (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {permissionEntries.map(([permKey, scope]) => (
                        <span
                          key={permKey}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-2.5 py-1.5 text-[12.5px] text-[#F0F5F2]"
                        >
                          <code className="font-mono text-[#4CAF7D]">{permKey}</code>
                          <span className="rounded bg-[#1F5C3A]/45 px-1.5 py-0.5 text-[11px] font-semibold uppercase text-[#4CAF7D]">
                            {scope}
                          </span>
                        </span>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {/* Extra Authorized Modules Strip for Custom Roles on Org/Employee Views */}
          {isCustomRole && resolvedView !== 'custom' && authorizedModules.length > 0 && (
            <section className="rounded-3xl border border-[#23302B] bg-[#131A17] p-6">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-base font-semibold text-[#F0F5F2]">
                  {roleDisplayLabel} Quick Access
                </h2>
                <span className="text-xs font-medium text-[#4CAF7D]">
                  {permissionEntries.length} granted permissions
                </span>
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {authorizedModules.map((mod) => {
                  const ModIcon = mod.icon;
                  return (
                    <Link
                      key={mod.id}
                      href={mod.href}
                      className="group flex items-center justify-between rounded-2xl border border-[#23302B] bg-[#0B0F0E]/75 px-3.5 py-2.5 transition-colors hover:border-[#2E8B57]/60"
                    >
                      <div className="flex items-center gap-2.5">
                        <ModIcon className="h-4 w-4 text-[#4CAF7D]" />
                        <span className="text-xs font-medium text-[#F0F5F2]">{mod.label}</span>
                      </div>
                      <ArrowUpRight className="h-3.5 w-3.5 text-[#6E8078] group-hover:text-[#4CAF7D]" />
                    </Link>
                  );
                })}
              </div>
            </section>
          )}
        </>
      )}
    </motion.div>
  );
}
