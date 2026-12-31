'use client';

import { useEffect, useState } from 'react';
import { AlertCircle, Eye, Loader2, Trash2, UserPlus } from 'lucide-react';
import { fetchOrgUsers, type OrgUserItem } from '@/features/admin/leadership/api';
import { formatApiErrorMessage } from '@/lib/api/errors';
import { GUEST_ROLE_NAME } from '@/lib/auth/permissions';
import { deleteGuestAccount } from '../api';
import { CreateGuestModal } from './create-guest-modal';

export function GuestAccountsSection() {
  const [guests, setGuests] = useState<OrgUserItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchOrgUsers({ role: GUEST_ROLE_NAME, limit: 100 })
      .then((list) => {
        if (!cancelled) setGuests(list);
      })
      .catch((err) => {
        if (!cancelled) {
          setErrorMessage(formatApiErrorMessage(err, 'Could not load guest accounts.'));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleDelete(guest: OrgUserItem) {
    if (isDeleting) return;
    setErrorMessage(null);
    setIsDeleting(true);
    try {
      await deleteGuestAccount(guest.id);
      setGuests((prev) => prev.filter((g) => g.id !== guest.id));
      setConfirmingId(null);
    } catch (err) {
      setErrorMessage(
        formatApiErrorMessage(err, 'Could not delete the guest account. Please try again.'),
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <section
      aria-labelledby="guest-accounts-heading"
      className="rounded-3xl border border-[#23302B] bg-[#131A17] p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
            <Eye className="h-4 w-4" />
          </span>
          <div>
            <h2
              id="guest-accounts-heading"
              className="font-heading text-base font-bold text-[#F0F5F2]"
            >
              Guest Accounts
            </h2>
            <p className="text-xs text-[#A3B3AC]">
              Guests see every admin screen but cannot change anything.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2E8B57] px-4 text-xs font-semibold text-[#F0F5F2] shadow-sm transition-colors hover:bg-[#349960] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
        >
          <UserPlus className="h-4 w-4" />
          Create Guest
        </button>
      </div>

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
      ) : guests.length === 0 ? (
        <p className="mt-4 text-xs text-[#6E8078]">No guest accounts yet.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {guests.map((guest) => (
            <li
              key={guest.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#23302B]/80 bg-[#0B0F0E]/65 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-[#F0F5F2]">{guest.displayName}</p>
                <p className="truncate text-[12.5px] text-[#6E8078]">
                  @{guest.username} · {guest.email}
                </p>
              </div>

              {confirmingId === guest.id ? (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#A3B3AC]">Delete this guest?</span>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => handleDelete(guest)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#EF4444] px-3 text-[12.5px] font-semibold text-white hover:bg-[#DC2626] disabled:opacity-50"
                  >
                    {isDeleting && <Loader2 className="h-3 w-3 animate-spin" />}
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={() => setConfirmingId(null)}
                    className="h-8 rounded-lg border border-[#23302B] bg-[#0B0F0E] px-3 text-[12.5px] font-medium text-[#A3B3AC] hover:text-[#F0F5F2] disabled:opacity-50"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isDeleting}
                  onClick={() => setConfirmingId(guest.id)}
                  aria-label={`Delete guest ${guest.displayName}`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-2.5 text-[12.5px] font-medium text-[#EF4444] transition-colors hover:bg-[#EF4444]/20 disabled:opacity-50"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <CreateGuestModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onGuestCreated={(guest) => setGuests((prev) => [guest, ...prev])}
      />
    </section>
  );
}
