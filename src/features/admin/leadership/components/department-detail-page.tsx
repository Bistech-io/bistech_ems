'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Loader2,
  Search,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { fetchEmployees } from '@/features/employees/api';
import { EmployeeDetailPage } from '@/features/employees/components/employee-detail-page';
import type { EmployeeItem } from '@/features/employees/types';
import { formatApiErrorMessage } from '@/lib/api/errors';
import {
  BACKDROP_TRANSITION,
  MODAL_ANIMATE,
  MODAL_EXIT,
  MODAL_INITIAL,
  MODAL_TRANSITION,
} from '@/lib/ui/motion';
import { cn } from '@/lib/utils';
import {
  deleteLeadershipDepartment,
  fetchLeadershipDepartments,
  putDepartmentHead,
  type LeadershipDepartmentItem,
} from '../api';

const EASE = [0.22, 1, 0.36, 1] as const;

export function DepartmentDetailPage({ departmentId }: { departmentId: string }) {
  const router = useRouter();
  const [department, setDepartment] = useState<LeadershipDepartmentItem | null>(null);
  const [employees, setEmployees] = useState<EmployeeItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [managerSearchInput, setManagerSearchInput] = useState('');
  const [selectedCandidateId, setSelectedCandidateId] = useState('');
  const [isSavingHead, setIsSavingHead] = useState(false);
  const [headNotice, setHeadNotice] = useState<string | null>(null);
  const [headError, setHeadError] = useState<string | null>(null);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [depts, emps] = await Promise.all([
      fetchLeadershipDepartments(),
      fetchEmployees().catch(() => [] as EmployeeItem[]),
    ]);
    const found = depts.find((d) => d.id === departmentId) ?? null;
    if (!found) {
      throw new Error('Department not found.');
    }
    setDepartment(found);
    setEmployees(emps);
    const currentHeadId = found.headEmployeeId ?? found.headEmployee?.id ?? '';
    setSelectedCandidateId(currentHeadId);
    const matched = emps.find((e) => e.id === currentHeadId);
    if (matched) {
      setManagerSearchInput(`${matched.fullName} (${matched.employeeCode})`);
    } else if (found.headEmployee) {
      setManagerSearchInput(
        `${found.headEmployee.name} (${found.headEmployee.employeeCode})`,
      );
    } else {
      setManagerSearchInput('');
    }
  }, [departmentId]);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchLeadershipDepartments(),
      fetchEmployees().catch(() => [] as EmployeeItem[]),
    ])
      .then(([depts, emps]) => {
        if (cancelled) return;
        const found = depts.find((d) => d.id === departmentId) ?? null;
        if (!found) {
          setLoadError('Department not found.');
          return;
        }
        setDepartment(found);
        setEmployees(emps);
        const currentHeadId = found.headEmployeeId ?? found.headEmployee?.id ?? '';
        setSelectedCandidateId(currentHeadId);
        const matched = emps.find((e) => e.id === currentHeadId);
        if (matched) {
          setManagerSearchInput(`${matched.fullName} (${matched.employeeCode})`);
        } else if (found.headEmployee) {
          setManagerSearchInput(
            `${found.headEmployee.name} (${found.headEmployee.employeeCode})`,
          );
        } else {
          setManagerSearchInput('');
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(formatApiErrorMessage(err, 'Failed to load department.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [departmentId]);

  const activeCandidates = useMemo(
    () => employees.filter((e) => e.employmentStatus === 'active'),
    [employees],
  );

  const suggestedCandidates = useMemo(() => {
    const q = managerSearchInput.trim().toLowerCase();
    return activeCandidates
      .filter((emp) => {
        if (!q) return true;
        return (
          emp.fullName.toLowerCase().includes(q) ||
          emp.employeeCode.toLowerCase().includes(q) ||
          emp.department.name.toLowerCase().includes(q) ||
          emp.designation.title.toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [activeCandidates, managerSearchInput]);

  async function handleAssignHead() {
    if (!department || !selectedCandidateId || isSavingHead) return;
    setIsSavingHead(true);
    setHeadNotice(null);
    setHeadError(null);
    try {
      await putDepartmentHead(department.id, selectedCandidateId);
      await loadData();
      setHeadNotice('Department head updated successfully.');
    } catch (err) {
      setHeadError(formatApiErrorMessage(err, 'Failed to assign department head.'));
    } finally {
      setIsSavingHead(false);
    }
  }

  async function handleDeleteDepartment() {
    if (!department || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    try {
      await deleteLeadershipDepartment(department.id);
      router.push('/admin/leadership');
    } catch (err) {
      setDeleteError(formatApiErrorMessage(err, 'Failed to delete department.'));
      setIsDeleting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex items-center gap-3 rounded-2xl border border-[#23302B] bg-[#131A17] px-5 py-3.5 text-sm text-[#A3B3AC]">
          <Loader2 className="h-4 w-4 animate-spin text-[#4CAF7D]" />
          <span>Loading department details...</span>
        </div>
      </div>
    );
  }

  if (loadError || !department) {
    return (
      <div className="space-y-4">
        <Link
          href="/admin/leadership"
          className="inline-flex items-center gap-2 rounded-xl border border-[#23302B] bg-[#131A17] px-3.5 py-2 text-xs font-medium text-[#A3B3AC] transition-colors hover:border-[#4CAF7D]/40 hover:text-[#F0F5F2]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to HR &amp; Dept Heads
        </Link>
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-5 text-sm text-[#FCA5A5]">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{loadError ?? 'Department not found.'}</span>
        </div>
      </div>
    );
  }

  const headEmployeeId = department.headEmployeeId ?? department.headEmployee?.id ?? null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: EASE }}
      className="space-y-6 pb-8"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/admin/leadership"
            className="inline-flex items-center gap-2 rounded-xl border border-[#23302B] bg-[#131A17] px-3.5 py-2 text-xs font-medium text-[#A3B3AC] transition-colors hover:border-[#4CAF7D]/40 hover:text-[#F0F5F2]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to HR &amp; Dept Heads
          </Link>
          <div className="flex items-center gap-2.5">
            <Building2 className="h-5 w-5 text-[#4CAF7D]" />
            <h1 className="font-heading text-2xl font-bold tracking-tight text-[#F0F5F2]">
              {department.name}
            </h1>
            <span className="rounded-full border border-[#23302B] bg-[#131A17] px-3 py-0.5 text-xs text-[#A3B3AC]">
              {department.activeEmployeeCount ?? 0} staff
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setDeleteError(null);
            setConfirmDeleteOpen(true);
          }}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 text-xs font-semibold text-[#FCA5A5] transition-colors hover:bg-[#EF4444]/20"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete Department
        </button>
      </div>

      {/* Department Head Action Card */}
      <section className="rounded-3xl border border-[#23302B] bg-[#131A17] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-base font-semibold text-[#F0F5F2]">
              {headEmployeeId ? 'Change Department Head' : 'Assign Department Head'}
            </h2>
            <p className="mt-0.5 text-xs text-[#A3B3AC]">
              Select an active employee to lead {department.name}.
            </p>
          </div>
          {department.description && (
            <span className="rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 py-1.5 text-xs text-[#A3B3AC]">
              {department.description}
            </span>
          )}
        </div>

        <div className="mt-4 space-y-3">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6E8078]" />
              <input
                type="text"
                value={managerSearchInput}
                onChange={(e) => {
                  setManagerSearchInput(e.target.value);
                  setSelectedCandidateId('');
                  setHeadNotice(null);
                }}
                placeholder="Type employee name or BST code..."
                className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] pr-3 pl-9 text-sm text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#4CAF7D]"
              />
            </div>
            <button
              type="button"
              disabled={!selectedCandidateId || isSavingHead}
              onClick={handleAssignHead}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#2E8B57] px-5 text-xs font-semibold text-[#F0F5F2] transition-colors hover:bg-[#3A9D67] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSavingHead ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <UserCheck className="h-3.5 w-3.5" />
              )}
              <span>{headEmployeeId ? 'Change Head' : 'Assign Head'}</span>
            </button>
          </div>

          <div className="max-h-40 divide-y divide-[#23302B]/60 overflow-y-auto rounded-xl border border-[#23302B] bg-[#0B0F0E]/75">
            {suggestedCandidates.length === 0 ? (
              <div className="px-3.5 py-2.5 text-xs text-[#6E8078]">
                No matching active employees found.
              </div>
            ) : (
              suggestedCandidates.map((emp) => {
                const isPicked = selectedCandidateId === emp.id;
                return (
                  <button
                    key={emp.id}
                    type="button"
                    onClick={() => {
                      setSelectedCandidateId(emp.id);
                      setManagerSearchInput(`${emp.fullName} (${emp.employeeCode})`);
                      setHeadNotice(null);
                    }}
                    className={cn(
                      'flex w-full items-center justify-between px-3.5 py-2 text-left text-xs transition-colors',
                      isPicked
                        ? 'bg-[#1F5C3A]/45 text-[#4CAF7D]'
                        : 'text-[#F0F5F2] hover:bg-[#1A2420]',
                    )}
                  >
                    <div>
                      <span className="font-medium">{emp.fullName}</span>{' '}
                      <span className="font-mono text-[#4CAF7D]">({emp.employeeCode})</span>
                    </div>
                    <span className="text-[#A3B3AC]">{emp.department.name}</span>
                  </button>
                );
              })
            )}
          </div>

          {headError && (
            <p className="flex items-center gap-1.5 text-xs text-[#EF4444]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              {headError}
            </p>
          )}
          {headNotice && (
            <p className="flex items-center gap-1.5 text-xs text-[#4CAF7D]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              {headNotice}
            </p>
          )}
        </div>
      </section>

      {/* Department Head Full Editable Profile */}
      {headEmployeeId ? (
        <EmployeeDetailPage key={headEmployeeId} employeeId={headEmployeeId} embedded />
      ) : (
        <div className="rounded-3xl border border-[#23302B] bg-[#131A17] p-8 text-center text-sm text-[#A3B3AC]">
          No department head is currently assigned to <strong className="text-[#F0F5F2]">{department.name}</strong>. Use the selector above to assign a department head.
        </div>
      )}

      {/* Delete Department Confirmation Modal */}
      <AnimatePresence>
        {confirmDeleteOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={BACKDROP_TRANSITION}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-delete-dept-title"
            onClick={() => {
              if (!isDeleting) setConfirmDeleteOpen(false);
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
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/15 text-[#FCA5A5]">
                <Trash2 className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3
                  id="confirm-delete-dept-title"
                  className="font-heading text-base font-semibold text-[#F0F5F2]"
                >
                  Delete Department?
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#A3B3AC]">
                  Are you sure you want to delete <strong className="text-[#F0F5F2]">{department.name}</strong>? Departments with active employees cannot be deleted until employees are reassigned.
                </p>
              </div>
            </div>

            {deleteError && (
              <p className="mt-3 flex items-center gap-1.5 text-xs text-[#EF4444]">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                {deleteError}
              </p>
            )}

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDeleteOpen(false)}
                className="inline-flex h-9 items-center justify-center rounded-xl border border-[#23302B] bg-[#0B0F0E] px-4 text-xs font-medium text-[#A3B3AC] transition-colors hover:text-[#F0F5F2] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleDeleteDepartment}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-[#EF4444] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#DC2626] disabled:opacity-50"
              >
                {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm Delete
              </button>
            </div>
          </motion.div>
        </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
