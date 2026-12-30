'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2, UserPlus, Utensils } from 'lucide-react';
import { fetchOrgUsers, type OrgUserItem } from '@/features/admin/leadership/api';
import { formatApiErrorMessage } from '@/lib/api/errors';
import { FOOD_ANNOUNCER_ROLE_NAME } from '@/lib/auth/permissions';
import { assignFoodAnnouncer, deactivateFoodAnnouncer } from '../api';

export function FoodAnnouncerSection() {
  const [announcers, setAnnouncers] = useState<OrgUserItem[]>([]);
  const [users, setUsers] = useState<OrgUserItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isAssignOpen, setIsAssignOpen] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchOrgUsers({ role: FOOD_ANNOUNCER_ROLE_NAME, limit: 100 }),
      fetchOrgUsers({ limit: 100 }),
    ])
      .then(([announcerList, userList]) => {
        if (cancelled) return;
        setAnnouncers(announcerList);
        setUsers(userList);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMessage(formatApiErrorMessage(err, 'Could not load the Food Announcer role.'));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const assignableEmployees = useMemo(() => {
    const assignedIds = new Set(announcers.map((a) => a.id));
    return users
      .filter(
        (u) =>
          u.employee &&
          (u.employee.employmentStatus ?? 'active') === 'active' &&
          u.accountStatus === 'active' &&
          !assignedIds.has(u.id),
      )
      .sort((a, b) => a.displayName.localeCompare(b.displayName));
  }, [announcers, users]);

  function closeAssign() {
    setIsAssignOpen(false);
    setSelectedUserId('');
  }

  async function handleAssign() {
    if (isSaving || !selectedUserId) return;
    setErrorMessage(null);
    setIsSaving(true);
    try {
      const assigned = await assignFoodAnnouncer(selectedUserId);
      setAnnouncers((prev) => [assigned, ...prev.filter((a) => a.id !== assigned.id)]);
      closeAssign();
    } catch (err) {
      setErrorMessage(
        formatApiErrorMessage(err, 'Could not assign the Food Announcer role. Please try again.'),
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDeactivate(announcer: OrgUserItem) {
    if (isSaving) return;
    setErrorMessage(null);
    setIsSaving(true);
    try {
      await deactivateFoodAnnouncer(announcer.id);
      setAnnouncers((prev) => prev.filter((a) => a.id !== announcer.id));
      setConfirmingId(null);
    } catch (err) {
      setErrorMessage(
        formatApiErrorMessage(
          err,
          'Could not deactivate the Food Announcer role. Please try again.',
        ),
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section
      aria-labelledby="food-announcer-heading"
      className="rounded-3xl border border-[#23302B] bg-[#131A17] p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
            <Utensils className="h-4 w-4" />
          </span>
          <div>
            <h2
              id="food-announcer-heading"
              className="font-heading text-base font-bold text-[#F0F5F2]"
            >
              Food Announcer
            </h2>
            <p className="text-xs text-[#A3B3AC]">
              Announces on the public board what food will be served at the office.
            </p>
          </div>
        </div>

        {!isAssignOpen && (
          <button
            type="button"
            disabled={isLoading}
            onClick={() => setIsAssignOpen(true)}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2E8B57] px-4 text-xs font-semibold text-[#F0F5F2] shadow-sm transition-colors hover:bg-[#349960] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D] disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" />
            Assign Role
          </button>
        )}
      </div>

      {isAssignOpen && (
        <div className="mt-4 flex flex-wrap items-end gap-2.5">
          <div className="min-w-0 flex-1 basis-60">
            <label
              htmlFor="food-announcer-employee"
              className="mb-1.5 block text-xs font-medium text-[#A3B3AC]"
            >
              Employee&apos;s name
            </label>
            <select
              id="food-announcer-employee"
              autoFocus
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-sm text-[#F0F5F2] focus:border-[#4CAF7D] focus:outline-none"
            >
              <option value="">Select an employee</option>
              {assignableEmployees.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.displayName}
                  {u.employee ? ` (${u.employee.employeeCode})` : ''}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            disabled={isSaving || !selectedUserId}
            onClick={handleAssign}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2E8B57] px-4 text-xs font-semibold text-[#F0F5F2] shadow-sm transition-colors hover:bg-[#349960] disabled:opacity-50"
          >
            {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Assign
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={closeAssign}
            className="h-10 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-4 text-xs font-medium text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2] disabled:opacity-50"
          >
            Cancel
          </button>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mt-4 flex items-center gap-2 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-xs text-[#EF4444]"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {isLoading ? (
        <div className="mt-4 h-14 animate-pulse rounded-2xl bg-[#0B0F0E]/65" />
      ) : announcers.length === 0 ? (
        <p className="mt-4 text-xs text-[#6E8078]">
          This role is inactive. Assign an employee to activate it.
        </p>
      ) : (
        <ul className="mt-4 space-y-2">
          {announcers.map((announcer) => (
            <li
              key={announcer.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#23302B]/80 bg-[#0B0F0E]/65 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[#F0F5F2]">
                  {announcer.displayName}
                </p>
                <p className="truncate text-[12.5px] text-[#6E8078]">
                  @{announcer.username} · {announcer.email}
                </p>
              </div>

              {confirmingId === announcer.id ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#A3B3AC]">Deactivate this role?</span>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => handleDeactivate(announcer)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#EF4444] px-3 text-[12.5px] font-semibold text-white hover:bg-[#DC2626] disabled:opacity-50"
                  >
                    {isSaving && <Loader2 className="h-3 w-3 animate-spin" />}
                    Confirm Deactivate
                  </button>
                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={() => setConfirmingId(null)}
                    className="h-8 rounded-lg border border-[#23302B] bg-[#0B0F0E] px-3 text-[12.5px] font-medium text-[#A3B3AC] hover:text-[#F0F5F2] disabled:opacity-50"
                  >
                    Keep
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setConfirmingId(announcer.id)}
                  aria-label={`Deactivate Food Announcer role for ${announcer.displayName}`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-2.5 text-[12.5px] font-medium text-[#EF4444] transition-colors hover:bg-[#EF4444]/20 disabled:opacity-50"
                >
                  Deactivate
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
