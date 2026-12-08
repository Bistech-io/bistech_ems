'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  IdCard,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Network,
  Phone,
  ShieldCheck,
  Unlock,
  User,
  UserCog,
  UserMinus,
} from 'lucide-react';
import { BangladeshDateInput } from '@/components/ui/bangladesh-date-input';
import { EmployeeAvatar } from '@/components/ui/employee-avatar';
import {
  resolveEmployeeAvatarUrl,
  useEmployeeAvatars,
} from '@/features/account/lib/use-employee-avatars';
import {
  fetchOrgRoles,
  putDepartmentHead,
  putUserRoles,
  type OrgRoleItem,
} from '@/features/admin/leadership/api';
import { formatApiErrorMessage } from '@/lib/api/errors';
import { can, getRoleLabel, isCustomRoleName } from '@/lib/auth/permissions';
import {
  BACKDROP_TRANSITION,
  MODAL_ANIMATE,
  MODAL_EXIT,
  MODAL_INITIAL,
  MODAL_TRANSITION,
} from '@/lib/ui/motion';
import { cn } from '@/lib/utils';
import { useAuth } from '@/providers/auth-provider';
import {
  fetchMyAttendanceBoard,
  fetchOrganizationSettings,
} from '@/features/attendance/api';
import {
  createDesignation,
  fetchDepartments,
  fetchDesignations,
  fetchEmployeeById,
  fetchEmployeeProfileById,
  fetchTodayOrgAttendance,
  updateEmployeeAccountStatus,
  updateEmployeeDesignation,
  updateEmployeeProfileById,
} from '../api';
import type {
  DepartmentOption,
  DesignationOption,
  EmployeeItem,
  EmployeeLiveStatus,
  EmploymentType,
} from '../types';
import type { TeamRoleAssignment } from './employee-profile-modal';
import { deriveEmployeeLiveStatus, LIVE_STATUS_STYLES } from './employees-dashboard';

const EASE = [0.22, 1, 0.36, 1] as const;
const ALPHA_NAME_RE = /^[A-Za-z\s]+$/;
const DIGITS_ONLY_RE = /^\d+$/;

const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: 'Full Time',
  part_time: 'Part Time',
  contract: 'Contract',
  intern: 'Intern',
};

function resolveInitialRoleAssignment(roles: string[]): TeamRoleAssignment {
  if (roles.includes('hr_manager')) return 'hr_manager';
  if (roles.includes('department_head') || roles.includes('dept_head')) {
    return 'department_manager';
  }
  return 'team_member';
}

interface ReadOnlyFieldProps {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
}

function ReadOnlyField({ label, value, icon: Icon }: ReadOnlyFieldProps) {
  return (
    <div className="rounded-2xl border border-[#23302B]/80 bg-[#0B0F0E]/75 px-4 py-3.5">
      <div className="flex items-center gap-2 text-[12.5px] font-medium text-[#6E8078]">
        <Icon className="h-3.5 w-3.5 text-[#4CAF7D]" />
        <span>{label}</span>
      </div>
      <p className="mt-1.5 truncate text-sm font-medium text-[#F0F5F2]" title={value}>
        {value}
      </p>
    </div>
  );
}

interface PersonalDetailsForm {
  personalEmail: string;
  personalPhone: string;
  dateOfBirth: string;
  addressLine: string;
  city: string;
  countryCode: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelation: string;
}

const EMPTY_PERSONAL_FORM: PersonalDetailsForm = {
  personalEmail: '',
  personalPhone: '',
  dateOfBirth: '',
  addressLine: '',
  city: '',
  countryCode: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  emergencyContactRelation: '',
};

interface WorkDetailsForm {
  firstName: string;
  lastName: string;
  workEmail: string;
  phone: string;
  employmentType: EmploymentType;
  joiningDate: string;
}

export function EmployeeDetailPage({
  employeeId,
  backHref = '/employees',
  backLabel = 'Back to Employees',
  embedded = false,
}: {
  employeeId: string;
  backHref?: string;
  backLabel?: string;
  embedded?: boolean;
}) {
  const avatars = useEmployeeAvatars();
  const { user, activeRole } = useAuth();
  const canUpdate =
    activeRole === 'super_admin' ||
    activeRole === 'hr_manager' ||
    can(user, 'employee.update', 'org');
  const canReadSensitive =
    activeRole === 'super_admin' ||
    activeRole === 'hr_manager' ||
    can(user, 'employee.read.sensitive', 'org');
  const canManageRoles =
    activeRole === 'super_admin' || can(user, 'role.manage', 'org');

  const [employee, setEmployee] = useState<EmployeeItem | null>(null);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [designations, setDesignations] = useState<DesignationOption[]>([]);
  const [liveStatus, setLiveStatus] = useState<EmployeeLiveStatus>('available');
  const [draftStatus, setDraftStatus] = useState<EmployeeLiveStatus | 'auto'>('available');
  const [savedStatusNotice, setSavedStatusNotice] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [workForm, setWorkForm] = useState<WorkDetailsForm>({
    firstName: '',
    lastName: '',
    workEmail: '',
    phone: '',
    employmentType: 'full_time',
    joiningDate: '',
  });
  const [isSavingWork, setIsSavingWork] = useState(false);
  const [workSavedNotice, setWorkSavedNotice] = useState(false);
  const [workError, setWorkError] = useState<string | null>(null);

  const [personalForm, setPersonalForm] = useState<PersonalDetailsForm>(EMPTY_PERSONAL_FORM);
  const [isSavingPersonal, setIsSavingPersonal] = useState(false);
  const [personalSavedNotice, setPersonalSavedNotice] = useState(false);
  const [personalError, setPersonalError] = useState<string | null>(null);

  const [designationInput, setDesignationInput] = useState('');
  const [isSavingDesignation, setIsSavingDesignation] = useState(false);
  const [savedDesignationNotice, setSavedDesignationNotice] = useState(false);
  const [designationError, setDesignationError] = useState<string | null>(null);

  const [selectedDepartmentId, setSelectedDepartmentId] = useState('');
  const [isSavingDepartment, setIsSavingDepartment] = useState(false);
  const [savedDepartmentNotice, setSavedDepartmentNotice] = useState(false);
  const [departmentError, setDepartmentError] = useState<string | null>(null);

  const [selectedRoleAssignment, setSelectedRoleAssignment] =
    useState<TeamRoleAssignment>('team_member');
  const [availableCustomRoles, setAvailableCustomRoles] = useState<OrgRoleItem[]>([]);
  const [selectedCustomRoles, setSelectedCustomRoles] = useState<string[]>([]);
  const [isSavingRole, setIsSavingRole] = useState(false);
  const [savedRoleNotice, setSavedRoleNotice] = useState(false);
  const [roleError, setRoleError] = useState<string | null>(null);
  const [isRevokingHr, setIsRevokingHr] = useState(false);

  const [isTogglingFreeze, setIsTogglingFreeze] = useState(false);
  const [freezeNotice, setFreezeNotice] = useState<string | null>(null);
  const [freezeError, setFreezeError] = useState<string | null>(null);
  const [confirmFreezeModal, setConfirmFreezeModal] = useState<'freeze' | 'unfreeze' | null>(null);

  useEffect(() => {
    let cancelled = false;
    const todayIso = new Date().toISOString().slice(0, 10);

    const isSelfProfile = Boolean(user?.employeeId && user.employeeId === employeeId);

    Promise.all([
      fetchEmployeeById(employeeId),
      fetchDepartments().catch(() => [] as DepartmentOption[]),
      fetchDesignations().catch(() => [] as DesignationOption[]),
      canReadSensitive ? fetchEmployeeProfileById(employeeId).catch(() => null) : Promise.resolve(null),
      canManageRoles ? fetchOrgRoles().catch(() => [] as OrgRoleItem[]) : Promise.resolve([] as OrgRoleItem[]),
      fetchTodayOrgAttendance(todayIso).catch(() => []),
      fetchOrganizationSettings().catch(() => null),
      isSelfProfile ? fetchMyAttendanceBoard().catch(() => null) : Promise.resolve(null),
    ])
      .then(([emp, depts, desigs, profile, rolesList, attendance, orgSettings, myBoard]) => {
        if (cancelled) return;
        setEmployee(emp);
        setDepartments(depts);
        setDesignations(desigs);
        setAvailableCustomRoles(rolesList.filter((r) => !r.isSystem));

        const orgAttRecord = attendance.find((a) => a.employeeId === emp.id) ?? null;
        const effectiveAtt =
          isSelfProfile && myBoard?.today && myBoard.today.status !== 'not_checked_in'
            ? {
                status: myBoard.today.status,
                checkOutAt: myBoard.today.checkOutAt ?? orgAttRecord?.checkOutAt ?? null,
              }
            : orgAttRecord;

        const derived = deriveEmployeeLiveStatus({
          employmentStatus: emp.employmentStatus,
          attendance: effectiveAtt,
          now: new Date(),
          workEnd: orgSettings?.workEnd ?? myBoard?.workEnd,
        });
        setLiveStatus(derived);
        setDraftStatus(derived);

        setWorkForm({
          firstName: emp.firstName,
          lastName: emp.lastName,
          workEmail: emp.workEmail,
          phone: emp.phone ?? '',
          employmentType: emp.employmentType,
          joiningDate: emp.joiningDate.slice(0, 10),
        });
        setDesignationInput(emp.designation.title);
        setSelectedDepartmentId(emp.department.id);
        setSelectedRoleAssignment(resolveInitialRoleAssignment(emp.user.roles));
        setSelectedCustomRoles(emp.user.roles.filter((r) => isCustomRoleName(r)));

        if (profile) {
          setPersonalForm({
            personalEmail: profile.personalEmail ?? '',
            personalPhone: profile.personalPhone ?? '',
            dateOfBirth: profile.dateOfBirth ?? '',
            addressLine: profile.addressLine ?? '',
            city: profile.city ?? '',
            countryCode: profile.countryCode ?? '',
            emergencyContactName: profile.emergencyContactName ?? '',
            emergencyContactPhone: profile.emergencyContactPhone ?? '',
            emergencyContactRelation: profile.emergencyContactRelation ?? '',
          });
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(formatApiErrorMessage(err, 'Failed to load employee profile.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [employeeId, canReadSensitive, canManageRoles, user?.employeeId]);

  const availableDepartments = useMemo<DepartmentOption[]>(() => {
    if (!employee) return departments;
    if (departments.some((d) => d.id === employee.department.id)) return departments;
    return [employee.department, ...departments];
  }, [departments, employee]);

  const isAccountFrozen = employee?.user.accountStatus === 'suspended';

  async function handleSaveWorkDetails(e: FormEvent) {
    e.preventDefault();
    if (!employee || !canUpdate || isSavingWork) return;

    const trimmedFirstName = workForm.firstName.trim();
    const trimmedLastName = workForm.lastName.trim();
    if (!ALPHA_NAME_RE.test(trimmedFirstName) || !ALPHA_NAME_RE.test(trimmedLastName)) {
      setWorkError('First name and last name must contain only alphabets.');
      return;
    }

    const trimmedPhone = workForm.phone.trim();
    if (trimmedPhone && !DIGITS_ONLY_RE.test(trimmedPhone)) {
      setWorkError('Work phone must contain only numbers.');
      return;
    }

    setIsSavingWork(true);
    setWorkSavedNotice(false);
    setWorkError(null);

    try {
      const updated = await updateEmployeeDesignation(employee.id, {
        firstName: workForm.firstName.trim(),
        lastName: workForm.lastName.trim(),
        workEmail: workForm.workEmail.trim(),
        phone: workForm.phone.trim() || null,
        employmentType: workForm.employmentType,
        joiningDate: workForm.joiningDate.trim() || undefined,
      });
      setEmployee(updated);
      setWorkForm({
        firstName: updated.firstName,
        lastName: updated.lastName,
        workEmail: updated.workEmail,
        phone: updated.phone ?? '',
        employmentType: updated.employmentType,
        joiningDate: updated.joiningDate.slice(0, 10),
      });
      setWorkSavedNotice(true);
    } catch (err) {
      setWorkError(formatApiErrorMessage(err, 'Failed to update work & identity details.'));
    } finally {
      setIsSavingWork(false);
    }
  }

  async function handleSavePersonalDetails(e: FormEvent) {
    e.preventDefault();
    if (!employee || !canUpdate || isSavingPersonal) return;

    const trimmedPersonalPhone = personalForm.personalPhone.trim();
    const trimmedEmgPhone = personalForm.emergencyContactPhone.trim();
    if (
      (trimmedPersonalPhone && !DIGITS_ONLY_RE.test(trimmedPersonalPhone)) ||
      (trimmedEmgPhone && !DIGITS_ONLY_RE.test(trimmedEmgPhone))
    ) {
      setPersonalError('Personal phone and emergency contact phone must contain only numbers.');
      return;
    }

    setIsSavingPersonal(true);
    setPersonalSavedNotice(false);
    setPersonalError(null);

    try {
      const updated = await updateEmployeeProfileById(employee.id, {
        personalEmail: personalForm.personalEmail.trim() || null,
        personalPhone: personalForm.personalPhone.trim() || null,
        dateOfBirth: personalForm.dateOfBirth.trim() || null,
        addressLine: personalForm.addressLine.trim() || null,
        city: personalForm.city.trim() || null,
        countryCode: personalForm.countryCode.trim().toUpperCase() || null,
        emergencyContactName: personalForm.emergencyContactName.trim() || null,
        emergencyContactPhone: personalForm.emergencyContactPhone.trim() || null,
        emergencyContactRelation: personalForm.emergencyContactRelation.trim() || null,
      });
      setPersonalForm({
        personalEmail: updated.personalEmail ?? '',
        personalPhone: updated.personalPhone ?? '',
        dateOfBirth: updated.dateOfBirth ?? '',
        addressLine: updated.addressLine ?? '',
        city: updated.city ?? '',
        countryCode: updated.countryCode ?? '',
        emergencyContactName: updated.emergencyContactName ?? '',
        emergencyContactPhone: updated.emergencyContactPhone ?? '',
        emergencyContactRelation: updated.emergencyContactRelation ?? '',
      });
      setPersonalSavedNotice(true);
    } catch (err) {
      setPersonalError(formatApiErrorMessage(err, 'Failed to update personal details.'));
    } finally {
      setIsSavingPersonal(false);
    }
  }

  function handleConfirmStatus() {
    if (draftStatus !== 'auto') {
      setLiveStatus(draftStatus);
    }
    setSavedStatusNotice(true);
  }

  async function handleSaveDesignation() {
    if (!employee || !canUpdate) return;
    const trimmed = designationInput.trim();
    if (!trimmed || trimmed === employee.designation.title) return;

    setIsSavingDesignation(true);
    setSavedDesignationNotice(false);
    setDesignationError(null);
    try {
      let targetDesig = designations.find(
        (d) => d.title.toLowerCase() === trimmed.toLowerCase(),
      );
      if (!targetDesig) {
        targetDesig = await createDesignation(trimmed);
        setDesignations((prev) => [...prev, targetDesig!]);
      }

      const updated = await updateEmployeeDesignation(employee.id, {
        designationId: targetDesig.id,
        designationTitle: targetDesig.title,
      });
      setEmployee(updated);
      setDesignationInput(updated.designation.title);
      setSavedDesignationNotice(true);
    } catch (err) {
      setDesignationError(formatApiErrorMessage(err, 'Failed to update designation.'));
    } finally {
      setIsSavingDesignation(false);
    }
  }

  async function handleSaveDepartment() {
    if (!employee || !canUpdate) return;
    if (!selectedDepartmentId || selectedDepartmentId === employee.department.id) return;

    setIsSavingDepartment(true);
    setSavedDepartmentNotice(false);
    setDepartmentError(null);
    try {
      const updated = await updateEmployeeDesignation(employee.id, {
        departmentId: selectedDepartmentId,
      });
      setEmployee(updated);
      setSelectedDepartmentId(updated.department.id);
      setSavedDepartmentNotice(true);
    } catch (err) {
      setDepartmentError(formatApiErrorMessage(err, 'Failed to update department.'));
    } finally {
      setIsSavingDepartment(false);
    }
  }

  async function handleSaveRole() {
    if (!employee || !canManageRoles) return;
    setIsSavingRole(true);
    setSavedRoleNotice(false);
    setRoleError(null);
    try {
      const baseRoles = employee.user.roles.filter(
        (r) =>
          r !== 'department_head' &&
          r !== 'dept_head' &&
          r !== 'hr_manager' &&
          !isCustomRoleName(r),
      );
      let nextRoles = Array.from(new Set([...baseRoles, 'employee']));
      if (selectedRoleAssignment === 'hr_manager') {
        nextRoles = Array.from(new Set([...nextRoles, 'hr_manager']));
      } else if (selectedRoleAssignment === 'department_manager') {
        nextRoles = Array.from(new Set([...nextRoles, 'dept_head']));
      }
      nextRoles = Array.from(new Set([...nextRoles, ...selectedCustomRoles]));

      await putUserRoles(employee.user.id, nextRoles);

      if (selectedRoleAssignment === 'department_manager') {
        await putDepartmentHead(selectedDepartmentId || employee.department.id, employee.id);
      }

      setEmployee((prev) =>
        prev
          ? {
              ...prev,
              user: { ...prev.user, roles: nextRoles },
            }
          : prev,
      );
      setSavedRoleNotice(true);
    } catch (err) {
      setRoleError(formatApiErrorMessage(err, 'Failed to update role'));
    } finally {
      setIsSavingRole(false);
    }
  }

  async function handleRevokeHrRole() {
    if (!employee || !canManageRoles || isRevokingHr) return;
    if (employee.user.id === user?.userId) return;

    setIsRevokingHr(true);
    setSavedRoleNotice(false);
    setRoleError(null);
    try {
      const remaining = employee.user.roles.filter((r) => r !== 'hr_manager');
      const nextRoles = remaining.length > 0 ? remaining : ['employee'];
      await putUserRoles(employee.user.id, nextRoles);
      setEmployee((prev) =>
        prev
          ? {
              ...prev,
              user: { ...prev.user, roles: nextRoles },
            }
          : prev,
      );
      setSelectedRoleAssignment(resolveInitialRoleAssignment(nextRoles));
      setSavedRoleNotice(true);
    } catch (err) {
      setRoleError(formatApiErrorMessage(err, 'Failed to revoke HR role'));
    } finally {
      setIsRevokingHr(false);
    }
  }

  async function handleToggleAccountFreeze() {
    if (!employee || !canUpdate || isTogglingFreeze) return;
    const nextFrozen = employee.user.accountStatus !== 'suspended';

    setIsTogglingFreeze(true);
    setFreezeNotice(null);
    setFreezeError(null);

    try {
      const updated = await updateEmployeeAccountStatus(employee.id, {
        frozen: nextFrozen,
      });
      setEmployee(updated);
      setFreezeNotice(
        updated.user.accountStatus === 'suspended'
          ? 'Account has been frozen. The user can no longer sign in.'
          : 'Account has been unfrozen and access is restored.',
      );
      setConfirmFreezeModal(null);
    } catch (err) {
      setFreezeError(
        formatApiErrorMessage(err, 'Failed to update account access status'),
      );
    } finally {
      setIsTogglingFreeze(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-3 rounded-2xl border border-[#23302B] bg-[#131A17] px-5 py-3.5 text-sm text-[#A3B3AC]">
          <Loader2 className="h-4 w-4 animate-spin text-[#4CAF7D]" />
          <span>Loading employee profile...</span>
        </div>
      </div>
    );
  }

  if (loadError || !employee) {
    return (
      <div className="space-y-4">
        <Link
          href="/employees"
          className="inline-flex items-center gap-2 rounded-xl border border-[#23302B] bg-[#131A17] px-3.5 py-2 text-xs font-medium text-[#A3B3AC] transition-colors hover:border-[#4CAF7D]/40 hover:text-[#F0F5F2]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Employees
        </Link>
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-5 text-sm text-[#FCA5A5]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{loadError ?? 'Employee record not found.'}</span>
        </div>
      </div>
    );
  }

  const statusStyle = LIVE_STATUS_STYLES[liveStatus];

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE }}
      className="space-y-6 pb-8"
    >
      {/* Top Bar */}
      {!embedded && (
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <Link
              href={backHref}
              className="inline-flex items-center gap-2 rounded-xl border border-[#23302B] bg-[#131A17] px-3 py-2 text-xs font-medium text-[#A3B3AC] transition-colors hover:border-[#4CAF7D]/40 hover:text-[#F0F5F2] sm:px-3.5"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
              <span>{backLabel}</span>
            </Link>
            <h1 className="font-heading text-xl font-bold tracking-tight text-[#F0F5F2] sm:text-2xl">
              Employee Profile
            </h1>
          </div>

          {!canUpdate && (
            <div className="inline-flex self-start items-center gap-1.5 rounded-full border border-[#23302B] bg-[#131A17] px-3.5 py-1.5 text-xs text-[#A3B3AC] sm:self-auto">
              <Lock className="h-3.5 w-3.5 text-[#6E8078]" />
              <span>Read-only view</span>
            </div>
          )}
        </div>
      )}

      {/* Header Card (My Profile Style) */}
      <section className="rounded-3xl border border-[#23302B] bg-[#131A17] p-4 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-5">
          <EmployeeAvatar
            name={employee.fullName}
            avatarUrl={resolveEmployeeAvatarUrl(avatars, employee.user.id, employee.id)}
            size="xl"
            className="shrink-0 border-[#2E8B57]/40 bg-[#1F5C3A]/30"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              <h2 className="break-words font-heading text-xl font-bold text-[#F0F5F2] sm:text-2xl">
                {employee.fullName}
              </h2>
              <span className="rounded-full border border-[#2E8B57]/40 bg-[#1F5C3A]/30 px-2.5 py-0.5 font-mono text-xs font-medium text-[#4CAF7D]">
                {employee.employeeCode}
              </span>
              <span
                className={cn(
                  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium',
                  statusStyle.badge,
                )}
              >
                {statusStyle.label}
              </span>
              {isAccountFrozen && (
                <span className="inline-flex items-center rounded-full border border-[#EF4444]/40 bg-[#EF4444]/10 px-2.5 py-0.5 text-xs font-medium text-[#FCA5A5]">
                  Frozen
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-[#A3B3AC]">
              {employee.designation.title} · {employee.department.name}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-[#6E8078] sm:gap-2">
              <span className="max-w-full truncate rounded-lg border border-[#23302B] bg-[#0B0F0E] px-2.5 py-1">
                @{employee.user.username}
              </span>
              <span className="max-w-full truncate rounded-lg border border-[#23302B] bg-[#0B0F0E] px-2.5 py-1">
                {employee.workEmail}
              </span>
              {employee.user.roles.map((role) => (
                <span
                  key={role}
                  className="rounded-lg border border-[#2E8B57]/30 bg-[#1F5C3A]/20 px-2.5 py-1 text-[#4CAF7D]"
                >
                  {getRoleLabel(role)}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Main Two-Column Grid */}
      <div className="grid gap-5 sm:gap-6 lg:grid-cols-12">
        {/* Left Column: Work & Identity + Personal Details */}
        <div className="min-w-0 space-y-5 sm:space-y-6 lg:col-span-7">
          {/* Work & Identity Details */}
          <section className="rounded-3xl border border-[#23302B] bg-[#131A17] p-4 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-heading text-base font-semibold text-[#F0F5F2]">
                  Work &amp; Identity Details
                </h3>
                <p className="mt-0.5 text-xs text-[#A3B3AC]">
                  {canUpdate
                    ? 'Edit core employee work and contact fields'
                    : 'Core employee work and contact record'}
                </p>
              </div>
              {!canUpdate && <Lock className="h-4 w-4 text-[#6E8078]" />}
            </div>

            {canUpdate ? (
              <form onSubmit={handleSaveWorkDetails} className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="emp-first-name"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#A3B3AC]"
                    >
                      <User className="h-3.5 w-3.5 text-[#4CAF7D]" />
                      <span>First Name</span>
                    </label>
                    <input
                      id="emp-first-name"
                      type="text"
                      required
                      value={workForm.firstName}
                      onChange={(e) => {
                        setWorkForm((p) => ({
                          ...p,
                          firstName: e.target.value.replace(/[^A-Za-z\s]/g, ''),
                        }));
                        setWorkSavedNotice(false);
                      }}
                      className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] outline-none focus:border-[#4CAF7D]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="emp-last-name"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#A3B3AC]"
                    >
                      <User className="h-3.5 w-3.5 text-[#4CAF7D]" />
                      <span>Last Name</span>
                    </label>
                    <input
                      id="emp-last-name"
                      type="text"
                      required
                      value={workForm.lastName}
                      onChange={(e) => {
                        setWorkForm((p) => ({
                          ...p,
                          lastName: e.target.value.replace(/[^A-Za-z\s]/g, ''),
                        }));
                        setWorkSavedNotice(false);
                      }}
                      className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] outline-none focus:border-[#4CAF7D]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="emp-work-email"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#A3B3AC]"
                    >
                      <Mail className="h-3.5 w-3.5 text-[#4CAF7D]" />
                      <span>Work Email</span>
                    </label>
                    <input
                      id="emp-work-email"
                      type="email"
                      required
                      value={workForm.workEmail}
                      onChange={(e) => {
                        setWorkForm((p) => ({ ...p, workEmail: e.target.value }));
                        setWorkSavedNotice(false);
                      }}
                      className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] outline-none focus:border-[#4CAF7D]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="emp-phone"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#A3B3AC]"
                    >
                      <Phone className="h-3.5 w-3.5 text-[#4CAF7D]" />
                      <span>Phone</span>
                    </label>
                    <input
                      id="emp-phone"
                      type="tel"
                      inputMode="numeric"
                      value={workForm.phone}
                      onChange={(e) => {
                        setWorkForm((p) => ({
                          ...p,
                          phone: e.target.value.replace(/\D/g, ''),
                        }));
                        setWorkSavedNotice(false);
                      }}
                      placeholder="01XXXXXXXXX"
                      className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="emp-employment-type"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#A3B3AC]"
                    >
                      <Briefcase className="h-3.5 w-3.5 text-[#4CAF7D]" />
                      <span>Employment Type</span>
                    </label>
                    <select
                      id="emp-employment-type"
                      value={workForm.employmentType}
                      onChange={(e) => {
                        setWorkForm((p) => ({
                          ...p,
                          employmentType: e.target.value as EmploymentType,
                        }));
                        setWorkSavedNotice(false);
                      }}
                      className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] outline-none focus:border-[#4CAF7D]"
                    >
                      {Object.entries(EMPLOYMENT_TYPE_LABELS).map(([val, label]) => (
                        <option key={val} value={val}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="emp-joining-date"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#A3B3AC]"
                    >
                      <Calendar className="h-3.5 w-3.5 text-[#4CAF7D]" />
                      <span>Joining Date</span>
                    </label>
                    <BangladeshDateInput
                      id="emp-joining-date"
                      value={workForm.joiningDate}
                      onChange={(iso) => {
                        setWorkForm((p) => ({ ...p, joiningDate: iso }));
                        setWorkSavedNotice(false);
                      }}
                      className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D]"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <ReadOnlyField
                    label="Username"
                    value={`@${employee.user.username}`}
                    icon={IdCard}
                  />
                  <ReadOnlyField
                    label="Employee Code"
                    value={employee.employeeCode}
                    icon={IdCard}
                  />
                </div>

                {workError && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{workError}</span>
                  </div>
                )}

                {workSavedNotice && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/30 px-3 py-2 text-xs text-[#4CAF7D]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Work &amp; identity details updated.</span>
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={isSavingWork}
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#2E8B57] px-4 text-xs font-semibold text-[#F0F5F2] transition-colors hover:bg-[#3A9D67] disabled:opacity-50 sm:w-auto"
                  >
                    {isSavingWork && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Save Work &amp; Identity Info
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <ReadOnlyField
                  label="Username"
                  value={`@${employee.user.username}`}
                  icon={IdCard}
                />
                <ReadOnlyField
                  label="Work Email"
                  value={employee.workEmail}
                  icon={Mail}
                />
                <ReadOnlyField
                  label="Department"
                  value={employee.department.name}
                  icon={Network}
                />
                <ReadOnlyField
                  label="Phone"
                  value={employee.phone ?? 'Not provided'}
                  icon={Phone}
                />
                <ReadOnlyField
                  label="Employment Type"
                  value={EMPLOYMENT_TYPE_LABELS[employee.employmentType]}
                  icon={Briefcase}
                />
                <ReadOnlyField
                  label="Joining Date"
                  value={employee.joiningDate.slice(0, 10)}
                  icon={Calendar}
                />
              </div>
            )}
          </section>

          {/* Personal Details (Editable by Super Admin & HR) */}
          {canReadSensitive && (
            <section className="rounded-3xl border border-[#23302B] bg-[#131A17] p-4 sm:p-6">
              <div>
                <h3 className="font-heading text-base font-semibold text-[#F0F5F2]">
                  Personal Details
                </h3>
                <p className="mt-0.5 text-xs text-[#A3B3AC]">
                  Personal contact, address, and emergency contact information
                </p>
              </div>

              <form onSubmit={handleSavePersonalDetails} className="mt-4 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="emp-personal-email"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#A3B3AC]"
                    >
                      <Mail className="h-3.5 w-3.5 text-[#4CAF7D]" />
                      <span>Personal Email</span>
                    </label>
                    <input
                      id="emp-personal-email"
                      type="email"
                      disabled={!canUpdate}
                      value={personalForm.personalEmail}
                      onChange={(e) => {
                        setPersonalForm((p) => ({ ...p, personalEmail: e.target.value }));
                        setPersonalSavedNotice(false);
                      }}
                      placeholder="personal@example.com"
                      className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D] disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="emp-personal-phone"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#A3B3AC]"
                    >
                      <Phone className="h-3.5 w-3.5 text-[#4CAF7D]" />
                      <span>Personal Phone</span>
                    </label>
                    <input
                      id="emp-personal-phone"
                      type="tel"
                      inputMode="numeric"
                      disabled={!canUpdate}
                      value={personalForm.personalPhone}
                      onChange={(e) => {
                        setPersonalForm((p) => ({
                          ...p,
                          personalPhone: e.target.value.replace(/\D/g, ''),
                        }));
                        setPersonalSavedNotice(false);
                      }}
                      placeholder="01XXXXXXXXX"
                      className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D] disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="emp-dob"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#A3B3AC]"
                    >
                      <Calendar className="h-3.5 w-3.5 text-[#4CAF7D]" />
                      <span>Date of Birth</span>
                    </label>
                    <BangladeshDateInput
                      id="emp-dob"
                      disabled={!canUpdate}
                      value={personalForm.dateOfBirth}
                      onChange={(iso) => {
                        setPersonalForm((p) => ({ ...p, dateOfBirth: iso }));
                        setPersonalSavedNotice(false);
                      }}
                      className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D] disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="emp-city"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-[#A3B3AC]"
                    >
                      <MapPin className="h-3.5 w-3.5 text-[#4CAF7D]" />
                      <span>City</span>
                    </label>
                    <input
                      id="emp-city"
                      type="text"
                      disabled={!canUpdate}
                      value={personalForm.city}
                      onChange={(e) => {
                        setPersonalForm((p) => ({ ...p, city: e.target.value }));
                        setPersonalSavedNotice(false);
                      }}
                      placeholder="Dhaka"
                      className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D] disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="emp-country"
                      className="mb-1.5 block text-xs font-medium text-[#A3B3AC]"
                    >
                      Country Code (ISO)
                    </label>
                    <input
                      id="emp-country"
                      type="text"
                      maxLength={2}
                      disabled={!canUpdate}
                      value={personalForm.countryCode}
                      onChange={(e) => {
                        setPersonalForm((p) => ({
                          ...p,
                          countryCode: e.target.value.toUpperCase(),
                        }));
                        setPersonalSavedNotice(false);
                      }}
                      placeholder="BD"
                      className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm uppercase text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D] disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="emp-address"
                      className="mb-1.5 block text-xs font-medium text-[#A3B3AC]"
                    >
                      Address
                    </label>
                    <input
                      id="emp-address"
                      type="text"
                      disabled={!canUpdate}
                      value={personalForm.addressLine}
                      onChange={(e) => {
                        setPersonalForm((p) => ({ ...p, addressLine: e.target.value }));
                        setPersonalSavedNotice(false);
                      }}
                      placeholder="House, Road, Area"
                      className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D] disabled:opacity-60"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label
                      htmlFor="emp-emergency-name"
                      className="mb-1.5 block text-xs font-medium text-[#A3B3AC]"
                    >
                      Emergency Contact Name
                    </label>
                    <input
                      id="emp-emergency-name"
                      type="text"
                      disabled={!canUpdate}
                      value={personalForm.emergencyContactName}
                      onChange={(e) => {
                        setPersonalForm((p) => ({
                          ...p,
                          emergencyContactName: e.target.value,
                        }));
                        setPersonalSavedNotice(false);
                      }}
                      className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] outline-none focus:border-[#4CAF7D] disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="emp-emergency-phone"
                      className="mb-1.5 block text-xs font-medium text-[#A3B3AC]"
                    >
                      Emergency Contact Phone
                    </label>
                    <input
                      id="emp-emergency-phone"
                      type="tel"
                      inputMode="numeric"
                      disabled={!canUpdate}
                      value={personalForm.emergencyContactPhone}
                      onChange={(e) => {
                        setPersonalForm((p) => ({
                          ...p,
                          emergencyContactPhone: e.target.value.replace(/\D/g, ''),
                        }));
                        setPersonalSavedNotice(false);
                      }}
                      className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] outline-none focus:border-[#4CAF7D] disabled:opacity-60"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="emp-emergency-relation"
                      className="mb-1.5 block text-xs font-medium text-[#A3B3AC]"
                    >
                      Relation
                    </label>
                    <input
                      id="emp-emergency-relation"
                      type="text"
                      disabled={!canUpdate}
                      value={personalForm.emergencyContactRelation}
                      onChange={(e) => {
                        setPersonalForm((p) => ({
                          ...p,
                          emergencyContactRelation: e.target.value,
                        }));
                        setPersonalSavedNotice(false);
                      }}
                      placeholder="Spouse / Parent"
                      className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D] disabled:opacity-60"
                    />
                  </div>
                </div>

                {personalError && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#FCA5A5]">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    <span>{personalError}</span>
                  </div>
                )}

                {personalSavedNotice && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/30 px-3 py-2 text-xs text-[#4CAF7D]">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>Personal details updated.</span>
                  </div>
                )}

                {canUpdate && (
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={isSavingPersonal}
                      className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#2E8B57] px-4 text-xs font-semibold text-[#F0F5F2] transition-colors hover:bg-[#3A9D67] disabled:opacity-50 sm:w-auto"
                    >
                      {isSavingPersonal && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Save Personal Details
                    </button>
                  </div>
                )}
              </form>
            </section>
          )}
        </div>

        {/* Right Column: Status, Designation, Department, Role, Account Access (from Modal) */}
        <div className="min-w-0 space-y-5 sm:space-y-6 lg:col-span-5">
          {canUpdate && (
            <>
              {/* Change Status */}
              <section className="rounded-3xl border border-[#23302B] bg-[#131A17] p-4 sm:p-6">
                <label
                  htmlFor="emp-live-status-select"
                  className="text-xs font-semibold uppercase tracking-wider text-[#4CAF7D]"
                >
                  Change Status
                </label>
                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2.5">
                  <select
                    id="emp-live-status-select"
                    value={draftStatus}
                    onChange={(e) => {
                      setDraftStatus(e.target.value as EmployeeLiveStatus | 'auto');
                      setSavedStatusNotice(false);
                    }}
                    className="h-10 w-full min-w-0 flex-1 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] outline-none focus:border-[#4CAF7D]"
                  >
                    <option value="available">Available</option>
                    <option value="unavailable">Unavailable</option>
                    <option value="arriving">Not Arrived Yet</option>
                    <option value="absent">Absent</option>
                    <option value="on_vacation">On Vacation</option>
                    <option value="after_hours">Working Hour Ended</option>
                    <option value="auto">Reset to Live Attendance</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleConfirmStatus}
                    disabled={draftStatus === liveStatus}
                    className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#2E8B57] px-4 text-xs font-semibold text-[#F0F5F2] transition-colors hover:bg-[#3A9D67] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                  >
                    Confirm
                  </button>
                </div>
                {savedStatusNotice && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-[#4CAF7D]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Status updated
                  </p>
                )}
              </section>

              {/* Change Designation & Department */}
              <section className="space-y-4 rounded-3xl border border-[#23302B] bg-[#131A17] p-4 sm:p-6">
                <div>
                  <label
                    htmlFor="emp-designation-input"
                    className="text-xs font-medium text-[#A3B3AC]"
                  >
                    Change Designation
                  </label>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2.5">
                    <div className="relative min-w-0 flex-1">
                      <input
                        id="emp-designation-input"
                        type="text"
                        list="emp-designation-options"
                        value={designationInput}
                        onChange={(e) => {
                          setDesignationInput(e.target.value);
                          setSavedDesignationNotice(false);
                        }}
                        placeholder="Type or select designation..."
                        className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D]"
                      />
                      <datalist id="emp-designation-options">
                        {designations.map((d) => (
                          <option key={d.id} value={d.title} />
                        ))}
                      </datalist>
                    </div>
                    <button
                      type="button"
                      onClick={handleSaveDesignation}
                      disabled={
                        isSavingDesignation ||
                        !designationInput.trim() ||
                        designationInput.trim() === employee.designation.title
                      }
                      className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#2E8B57] px-4 text-xs font-semibold text-[#F0F5F2] transition-colors hover:bg-[#3A9D67] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                    >
                      {isSavingDesignation && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Update
                    </button>
                  </div>
                  {designationError && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-[#EF4444]">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {designationError}
                    </p>
                  )}
                  {savedDesignationNotice && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-[#4CAF7D]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Designation updated
                    </p>
                  )}
                </div>

                <div className="border-t border-[#23302B]/70 pt-4">
                  <label
                    htmlFor="emp-department-select"
                    className="flex items-center gap-1.5 text-xs font-medium text-[#A3B3AC]"
                  >
                    <Building2 className="h-3.5 w-3.5 text-[#4CAF7D]" />
                    Change Department
                  </label>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2.5">
                    <select
                      id="emp-department-select"
                      value={selectedDepartmentId}
                      onChange={(e) => {
                        setSelectedDepartmentId(e.target.value);
                        setSavedDepartmentNotice(false);
                      }}
                      className="h-10 w-full min-w-0 flex-1 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] outline-none focus:border-[#4CAF7D]"
                    >
                      {availableDepartments.map((dept) => (
                        <option key={dept.id} value={dept.id}>
                          {dept.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={handleSaveDepartment}
                      disabled={
                        isSavingDepartment ||
                        !selectedDepartmentId ||
                        selectedDepartmentId === employee.department.id
                      }
                      className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#2E8B57] px-4 text-xs font-semibold text-[#F0F5F2] transition-colors hover:bg-[#3A9D67] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                    >
                      {isSavingDepartment && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                      Update
                    </button>
                  </div>
                  {departmentError && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-[#EF4444]">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {departmentError}
                    </p>
                  )}
                  {savedDepartmentNotice && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-[#4CAF7D]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Department updated
                    </p>
                  )}
                </div>
              </section>
            </>
          )}

          {/* Assign Role */}
          {canManageRoles && (
            <section className="space-y-3 rounded-3xl border border-[#23302B] bg-[#131A17] p-4 sm:p-6">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#4CAF7D]">
                <UserCog className="h-3.5 w-3.5" />
                Assign Role
              </div>
              <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-3">
                {(
                  [
                    { id: 'team_member', label: 'Team Member' },
                    { id: 'department_manager', label: 'Dept Manager' },
                    { id: 'hr_manager', label: 'HR Manager' },
                  ] as const
                ).map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      setSelectedRoleAssignment(option.id);
                      setSavedRoleNotice(false);
                      setRoleError(null);
                    }}
                    className={cn(
                      'rounded-xl border px-2.5 py-2 text-xs font-medium transition-colors',
                      selectedRoleAssignment === option.id
                        ? 'border-[#4CAF7D] bg-[#1F5C3A]/40 text-[#4CAF7D]'
                        : 'border-[#23302B] bg-[#0B0F0E] text-[#A3B3AC] hover:text-[#F0F5F2]',
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>

              {availableCustomRoles.length > 0 && (
                <div className="border-t border-[#23302B]/70 pt-3">
                  <div className="mb-2 text-[12.5px] font-medium uppercase tracking-wider text-[#6E8078]">
                    Custom Roles
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {availableCustomRoles.map((role) => {
                      const active = selectedCustomRoles.includes(role.name);
                      return (
                        <button
                          key={role.id}
                          type="button"
                          onClick={() => {
                            setSelectedCustomRoles((prev) =>
                              active
                                ? prev.filter((r) => r !== role.name)
                                : [...prev, role.name],
                            );
                            setSavedRoleNotice(false);
                            setRoleError(null);
                          }}
                          className={cn(
                            'rounded-lg border px-2.5 py-1 text-[12.5px] font-medium transition-colors',
                            active
                              ? 'border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]'
                              : 'border-[#23302B] bg-[#0B0F0E] text-[#A3B3AC] hover:text-[#F0F5F2]',
                          )}
                        >
                          {getRoleLabel(role.name)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleSaveRole}
                disabled={isSavingRole || isRevokingHr}
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#2E8B57] px-4 text-xs font-semibold text-[#F0F5F2] transition-colors hover:bg-[#3A9D67] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSavingRole ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" />
                )}
                Confirm Role
              </button>

              {employee.user.roles.includes('hr_manager') && (
                <button
                  type="button"
                  onClick={handleRevokeHrRole}
                  disabled={isRevokingHr || isSavingRole || employee.user.id === user?.userId}
                  title={
                    employee.user.id === user?.userId
                      ? 'You cannot revoke your own HR Manager role'
                      : 'Revoke HR Manager role'
                  }
                  className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 text-xs font-semibold text-[#FCA5A5] transition-colors hover:bg-[#EF4444]/20 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {isRevokingHr ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UserMinus className="h-3.5 w-3.5" />
                  )}
                  Revoke HR Role
                </button>
              )}

              {roleError && (
                <p className="flex items-center gap-1.5 text-xs text-[#EF4444]">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {roleError}
                </p>
              )}
              {savedRoleNotice && (
                <p className="flex items-center gap-1.5 text-xs text-[#4CAF7D]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Role assignment saved
                </p>
              )}
            </section>
          )}

          {/* Account Access (Freeze / Unfreeze) */}
          {canUpdate && (
            <section className="space-y-3 rounded-3xl border border-[#23302B] bg-[#131A17] p-4 sm:p-6">
              <div className="flex items-start justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#F59E0B]">
                    {isAccountFrozen ? (
                      <Lock className="h-3.5 w-3.5 text-[#EF4444]" />
                    ) : (
                      <Unlock className="h-3.5 w-3.5 text-[#4CAF7D]" />
                    )}
                    Account Access
                  </div>
                  <p className="mt-0.5 text-[12.5px] text-[#6E8078]">
                    {isAccountFrozen
                      ? 'This account is frozen. Sign-in is blocked until unfrozen.'
                      : 'Freezing revokes active sessions and blocks sign-in.'}
                  </p>
                </div>
                <span
                  className={cn(
                    'shrink-0 rounded-full border px-2.5 py-0.5 text-[12.5px] font-medium',
                    isAccountFrozen
                      ? 'border-[#EF4444]/40 bg-[#EF4444]/10 text-[#FCA5A5]'
                      : 'border-[#2E8B57]/40 bg-[#1F5C3A]/30 text-[#4CAF7D]',
                  )}
                >
                  {isAccountFrozen ? 'Frozen' : 'Active'}
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  setFreezeNotice(null);
                  setFreezeError(null);
                  setConfirmFreezeModal(isAccountFrozen ? 'unfreeze' : 'freeze');
                }}
                disabled={isTogglingFreeze}
                className={cn(
                  'inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border px-4 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50',
                  isAccountFrozen
                    ? 'border-[#2E8B57]/50 bg-[#1F5C3A]/40 text-[#4CAF7D] hover:bg-[#1F5C3A]/60'
                    : 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#FCA5A5] hover:bg-[#EF4444]/25',
                )}
              >
                {isTogglingFreeze ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : isAccountFrozen ? (
                  <Unlock className="h-3.5 w-3.5" />
                ) : (
                  <Lock className="h-3.5 w-3.5" />
                )}
                {isAccountFrozen ? 'Unfreeze Account' : 'Freeze Account'}
              </button>

              {freezeError && (
                <p className="flex items-center gap-1.5 text-xs text-[#EF4444]">
                  <AlertCircle className="h-3.5 w-3.5" />
                  {freezeError}
                </p>
              )}
              {freezeNotice && (
                <p className="flex items-center gap-1.5 text-xs text-[#4CAF7D]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {freezeNotice}
                </p>
              )}
            </section>
          )}
        </div>
      </div>

      {/* Freeze / Unfreeze Confirmation Modal */}
      <AnimatePresence>
        {confirmFreezeModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={BACKDROP_TRANSITION}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-freeze-title"
            onClick={() => {
              if (!isTogglingFreeze) setConfirmFreezeModal(null);
            }}
          >
            <motion.div
              initial={MODAL_INITIAL}
              animate={MODAL_ANIMATE}
              exit={MODAL_EXIT}
              transition={MODAL_TRANSITION}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl border border-[#23302B] bg-[#131A17] p-6 shadow-2xl"
            >
            <div className="flex items-start gap-3">
              <div
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border',
                  confirmFreezeModal === 'freeze'
                    ? 'border-[#EF4444]/40 bg-[#EF4444]/15 text-[#FCA5A5]'
                    : 'border-[#2E8B57]/40 bg-[#1F5C3A]/30 text-[#4CAF7D]',
                )}
              >
                {confirmFreezeModal === 'freeze' ? (
                  <Lock className="h-5 w-5" />
                ) : (
                  <Unlock className="h-5 w-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <h3
                  id="confirm-freeze-title"
                  className="font-heading text-base font-semibold text-[#F0F5F2]"
                >
                  {confirmFreezeModal === 'freeze'
                    ? 'Freeze Employee Account?'
                    : 'Unfreeze Employee Account?'}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#A3B3AC]">
                  {confirmFreezeModal === 'freeze'
                    ? `Are you sure you want to freeze ${employee.fullName}'s account? Active sessions will be revoked and sign-in will be blocked.`
                    : `Are you sure you want to unfreeze ${employee.fullName}'s account? Access will be restored immediately.`}
                </p>
              </div>
            </div>

            {freezeError && (
              <p className="mt-3 flex items-center gap-1.5 text-xs text-[#EF4444]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {freezeError}
              </p>
            )}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isTogglingFreeze}
                onClick={() => setConfirmFreezeModal(null)}
                className="inline-flex h-9 items-center justify-center rounded-xl border border-[#23302B] bg-[#0B0F0E] px-4 text-xs font-medium text-[#A3B3AC] transition-colors hover:text-[#F0F5F2] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isTogglingFreeze}
                onClick={handleToggleAccountFreeze}
                className={cn(
                  'inline-flex h-9 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-colors disabled:opacity-50',
                  confirmFreezeModal === 'freeze'
                    ? 'bg-[#EF4444] text-white hover:bg-[#DC2626]'
                    : 'bg-[#2E8B57] text-[#F0F5F2] hover:bg-[#3A9D67]',
                )}
              >
                {isTogglingFreeze && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {confirmFreezeModal === 'freeze' ? 'Confirm Freeze' : 'Confirm Unfreeze'}
              </button>
            </div>
          </motion.div>
        </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
