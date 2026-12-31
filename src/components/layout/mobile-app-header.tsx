'use client';

import { useCallback, useRef, useState, type PointerEvent } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';
import { LogOut, Moon, Sun } from 'lucide-react';
import { LogoutConfirmModal } from '@/components/layout/logout-confirm-modal';
import { fetchMyProfile } from '@/features/account/api';
import { useSignOut } from '@/features/auth/hooks';
import { NotificationBellMenu } from '@/features/notifications/components/notification-bell-menu';
import { getRoleLabel } from '@/lib/auth/permissions';
import { useAuth } from '@/providers/auth-provider';
import { useTheme } from '@/providers/theme-provider';

/**
 * Floating Squircle Liquid Glass sticky topbar for both mobile & desktop.
 * - Mobile: <logo-mark> <<designation>>   <theme-icon> <logout-icon>
 * - Desktop: <wordmark-logo> <<designation>>   <theme-icon> <logout-icon>
 */
export function MobileAppHeader() {
  const { user, activeRole } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { signOut, isPending: isSigningOut } = useSignOut();
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const barRef = useRef<HTMLDivElement | null>(null);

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
    const el = barRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    el.style.setProperty('--lg-x', `${x.toFixed(1)}%`);
    el.style.setProperty('--lg-y', `${y.toFixed(1)}%`);
    el.style.setProperty('--lg-caustic', '1');
  }, []);

  const handlePointerLeave = useCallback(() => {
    const el = barRef.current;
    if (!el) return;
    el.style.setProperty('--lg-caustic', '0');
  }, []);

  return (
    <>
      <header className="mobile-header-top-veil pointer-events-none sticky top-0 z-30 flex w-full justify-center px-3 pt-[calc(0.55rem+env(safe-area-inset-top,0px))] pb-1.5 md:top-4 md:px-0 md:pt-0 md:pb-0">
        <div
          ref={barRef}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="liquid-dock-shell pointer-events-auto relative flex h-[48px] w-full items-center justify-between gap-2.5 overflow-hidden rounded-[18px] px-2.5 py-1.5 md:h-[56px] md:rounded-[22px] md:px-4 md:py-2"
        >
          {/* Matching Liquid Glass optical layers */}
          <span
            aria-hidden="true"
            className="liquid-dock-sheen pointer-events-none absolute inset-x-3 top-[1px] z-0 h-[42%] rounded-[14px]"
          />
          <span
            aria-hidden="true"
            className="liquid-dock-glint pointer-events-none absolute inset-x-6 top-0 z-0 h-[1px]"
          />
          <span
            aria-hidden="true"
            className="liquid-dock-caustic pointer-events-none absolute inset-0 z-0 rounded-[inherit]"
          />

          {/* Left: <logo-mark on mobile / wordmark on desktop> <<designation>> */}
          <Link
            href="/dashboard"
            className="group relative z-10 flex min-w-0 flex-1 items-center gap-2 rounded-[12px] pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D] md:flex-none md:gap-3 md:pl-1"
          >
            <div className="mobile-header-logo relative flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] p-[7px] transition-transform duration-200 group-active:scale-95 md:hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/bistech-logo.svg"
                alt="Bistech"
                draggable={false}
                className="h-full w-full select-none object-contain"
              />
            </div>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/bistech-wordmark.svg"
              alt="Bistech"
              draggable={false}
              className="hidden h-[22px] w-auto shrink-0 select-none object-contain transition-transform duration-200 group-active:scale-95 md:block"
            />

            {designationLabel && (
              <span className="topbar-designation-pill inline-flex max-w-[210px] items-center gap-1.5 truncate rounded-[10px] px-2.5 py-0.5 text-[12.5px] font-medium md:max-w-[280px] md:rounded-[11px] md:px-2.5 md:py-1 md:text-[12.5px]">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#4CAF7D]"
                />
                <span className="truncate">{designationLabel}</span>
              </span>
            )}
          </Link>

          {/* Right: Notifications + Theme + Sign Out icons on both mobile & desktop */}
          <div className="relative z-10 flex shrink-0 items-center gap-1 md:gap-1.5">
            <NotificationBellMenu />

            <motion.button
              type="button"
              whileTap={{ scale: 0.88 }}
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="mobile-header-icon-btn flex h-8 w-8 items-center justify-center rounded-[11px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D] md:h-9 md:w-9 md:rounded-[12px]"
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
              whileTap={{ scale: 0.88 }}
              disabled={isSigningOut}
              onClick={() => setLogoutConfirmOpen(true)}
              aria-label="Sign Out"
              title="Sign Out"
              className="mobile-header-icon-btn flex h-8 w-8 items-center justify-center rounded-[11px] transition-colors hover:text-[#EF4444] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EF4444] md:h-9 md:w-9 md:rounded-[12px]"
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
