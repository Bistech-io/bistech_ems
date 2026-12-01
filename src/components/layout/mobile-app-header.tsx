'use client';

import { useCallback, useRef, useState, type PointerEvent } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { LogOut, Moon, Sun } from 'lucide-react';
import { LogoutConfirmModal } from '@/components/layout/logout-confirm-modal';
import { fetchMyProfile } from '@/features/account/api';
import { useSignOut } from '@/features/auth/hooks';
import { getRoleLabel } from '@/lib/auth/permissions';
import { useAuth } from '@/providers/auth-provider';
import { useTheme } from '@/providers/theme-provider';

/**
 * Floating Liquid Glass sticky top pill rendered exclusively on mobile viewports.
 * Layout: <logo> bistech <designation>   <theme-icon> <logout-icon>
 */
export function MobileAppHeader() {
  const { user, activeRole } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { signOut, isPending: isSigningOut } = useSignOut();
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const pillRef = useRef<HTMLDivElement | null>(null);

  const { data: profileData } = useQuery({
    queryKey: ['mobile-header-profile', user?.userId],
    queryFn: fetchMyProfile,
    enabled: Boolean(user?.userId),
    staleTime: 5 * 60_000,
    retry: false,
  });

  const designationLabel =
    profileData?.designation?.title || (activeRole ? getRoleLabel(activeRole) : null);

  const handlePointerMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const el = pillRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    el.style.setProperty('--lg-x', `${x.toFixed(1)}%`);
    el.style.setProperty('--lg-y', `${y.toFixed(1)}%`);
    el.style.setProperty('--lg-caustic', '1');
  }, []);

  const handlePointerLeave = useCallback(() => {
    const el = pillRef.current;
    if (!el) return;
    el.style.setProperty('--lg-caustic', '0');
  }, []);

  return (
    <>
      <header className="mobile-header-top-veil pointer-events-none sticky top-0 z-30 flex w-full justify-center px-3.5 pt-[calc(0.55rem+env(safe-area-inset-top,0px))] pb-1.5 md:hidden">
        <div
          ref={pillRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="liquid-dock-shell pointer-events-auto relative flex h-[48px] w-full max-w-[420px] items-center justify-between gap-2 overflow-hidden rounded-full px-2 py-1"
        >
          {/* Matching Liquid Glass optical layers */}
          <span
            aria-hidden="true"
            className="liquid-dock-sheen pointer-events-none absolute inset-x-3 top-[1px] z-0 h-[42%] rounded-full"
          />
          <span
            aria-hidden="true"
            className="liquid-dock-glint pointer-events-none absolute inset-x-8 top-0 z-0 h-[1px]"
          />
          <span
            aria-hidden="true"
            className="liquid-dock-caustic pointer-events-none absolute inset-0 z-0 rounded-full"
          />

          {/* Left: <logo> bistech <designation> */}
          <Link
            href="/dashboard"
            className="group relative z-10 flex min-w-0 flex-1 items-center gap-2 rounded-full pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
          >
            <div className="mobile-header-logo relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full p-1.5 transition-transform duration-200 group-active:scale-95">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/bistech-logo.png"
                alt="bistech logo"
                className="h-full w-full object-contain"
              />
            </div>

            <span className="font-brand brand-wordmark shrink-0 text-[15px] font-bold tracking-[0.02em] lowercase">
              bistech
            </span>

            {designationLabel && (
              <>
                <span
                  aria-hidden="true"
                  className="mobile-header-divider h-3 w-px shrink-0 rounded-full"
                />
                <span className="mobile-header-designation truncate text-[11px] font-medium">
                  {designationLabel}
                </span>
              </>
            )}
          </Link>

          {/* Right: <icon><icon> */}
          <div className="relative z-10 flex shrink-0 items-center gap-1">
            <motion.button
              type="button"
              whileTap={{ scale: 0.86 }}
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="mobile-header-icon-btn flex h-8 w-8 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={theme}
                  initial={{ rotate: -45, scale: 0.65, opacity: 0 }}
                  animate={{ rotate: 0, scale: 1, opacity: 1 }}
                  exit={{ rotate: 45, scale: 0.65, opacity: 0 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                  className="flex items-center justify-center"
                >
                  {theme === 'dark' ? (
                    <Sun className="h-[17px] w-[17px] text-[#F59E0B]" strokeWidth={2} />
                  ) : (
                    <Moon className="h-[17px] w-[17px] text-[#141513]" strokeWidth={2} />
                  )}
                </motion.span>
              </AnimatePresence>
            </motion.button>

            <motion.button
              type="button"
              whileTap={{ scale: 0.86 }}
              disabled={isSigningOut}
              onClick={() => setLogoutConfirmOpen(true)}
              aria-label="Sign Out"
              title="Sign Out"
              className="mobile-header-icon-btn flex h-8 w-8 items-center justify-center rounded-full transition-colors hover:text-[#EF4444] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF4444]"
            >
              <LogOut className="h-[16px] w-[16px]" strokeWidth={2} />
            </motion.button>
          </div>
        </div>
      </header>

      <LogoutConfirmModal
        open={logoutConfirmOpen}
        isPending={isSigningOut}
        userName={user?.name}
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={() => {
          signOut(() => setLogoutConfirmOpen(false));
        }}
      />
    </>
  );
}
