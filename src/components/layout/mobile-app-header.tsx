'use client';

import Link from 'next/link';
import { Moon, Sun } from 'lucide-react';
import { getRoleLabel } from '@/lib/auth/permissions';
import { useAuth } from '@/providers/auth-provider';
import { useTheme } from '@/providers/theme-provider';

/**
 * Compact native-app-style sticky top bar rendered exclusively on mobile viewports
 * to pair with the floating Instagram-inspired bottom navigation dock.
 */
export function MobileAppHeader() {
  const { activeRole } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <header className="mobile-app-header sticky top-0 z-30 flex items-center justify-between gap-3 px-4 pt-[calc(0.65rem+env(safe-area-inset-top,0px))] pb-2.5 md:hidden">
      <Link
        href="/dashboard"
        className="flex items-center gap-2.5 rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
      >
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#23302B] bg-[#1A2420] p-1.5 shadow-xs">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/bistech-logo.png"
            alt="BisTech Logo"
            className="h-full w-full object-contain"
          />
        </div>
        <div className="flex flex-col leading-none">
          <span className="font-brand flex items-baseline gap-1.5">
            <span className="brand-wordmark text-[16px] font-bold tracking-[0.04em]">
              BisTech
            </span>
            <span className="rounded-md border border-[#2E8B57]/40 bg-[#1F5C3A]/35 px-1.5 py-0.5 text-[9px] font-bold tracking-[0.12em] text-[#4CAF7D]">
              EMS
            </span>
          </span>
          {activeRole && (
            <span className="mt-0.5 text-[10px] font-medium text-[#6E8078]">
              {getRoleLabel(activeRole)}
            </span>
          )}
        </div>
      </Link>

      <button
        type="button"
        onClick={toggleTheme}
        aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#23302B] bg-[#131A17] text-[#A3B3AC] transition-colors active:scale-95 hover:text-[#F0F5F2]"
      >
        {theme === 'dark' ? (
          <Sun className="h-4 w-4 text-[#F59E0B]" />
        ) : (
          <Moon className="h-4 w-4 text-[#4CAF7D]" />
        )}
      </button>
    </header>
  );
}
