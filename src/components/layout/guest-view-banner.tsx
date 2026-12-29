'use client';

import { Eye } from 'lucide-react';
import { GUEST_ROLE_NAME } from '@/lib/auth/permissions';
import { useOptionalAuth } from '@/providers/auth-provider';

/** Tells guests why the admin controls they see will not save anything. */
export function GuestViewBanner() {
  if (useOptionalAuth()?.activeRole !== GUEST_ROLE_NAME) return null;

  return (
    <div
      role="note"
      className="mx-3 mt-1.5 flex items-center gap-2 rounded-2xl border border-[#38BDF8]/40 bg-[#38BDF8]/10 px-4 py-2.5 text-xs text-[#38BDF8] md:mx-0 md:mt-0"
    >
      <Eye className="h-4 w-4 shrink-0" />
      <span>Guest view. You can look around, but you cannot make changes.</span>
    </div>
  );
}
