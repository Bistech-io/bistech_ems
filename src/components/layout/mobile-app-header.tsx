'use client';

import { useCallback, useMemo, useRef, type PointerEvent } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import { getRoleLabel } from '@/lib/auth/permissions';
import { useAuth } from '@/providers/auth-provider';
import { useTheme } from '@/providers/theme-provider';

const ROUTE_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: '/attendance/employees', title: 'Team Attendance' },
  { prefix: '/attendance', title: 'Attendance' },
  { prefix: '/tasks', title: 'Tasks' },
  { prefix: '/board', title: 'Public Board' },
  { prefix: '/account/profile', title: 'My Profile' },
  { prefix: '/account/security', title: 'Security' },
  { prefix: '/employees', title: 'Employees' },
  { prefix: '/departments', title: 'Departments' },
  { prefix: '/leaves', title: 'Leave Requests' },
  { prefix: '/notices', title: 'Notices' },
  { prefix: '/feedback', title: 'Feedback' },
  { prefix: '/settings', title: 'Settings' },
  { prefix: '/dashboard', title: 'Dashboard' },
];

function getPageTitle(pathname: string): string {
  const cleaned = pathname.replace(/\/+$/, '') || '/dashboard';
  const match = ROUTE_TITLES.find(
    (entry) => cleaned === entry.prefix || cleaned.startsWith(`${entry.prefix}/`),
  );
  return match?.title ?? 'Workspace';
}

/**
 * Floating Liquid Glass sticky top title pill rendered exclusively on mobile viewports,
 * matching the floating Liquid Glass bottom dock while softly blending into the phone's
 * top safe-area / status bar.
 */
export function MobileAppHeader() {
  const pathname = usePathname();
  const { activeRole } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const pillRef = useRef<HTMLDivElement | null>(null);

  const pageTitle = useMemo(() => getPageTitle(pathname), [pathname]);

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
    <header className="mobile-header-top-veil pointer-events-none sticky top-0 z-30 flex w-full justify-center px-3.5 pt-[calc(0.55rem+env(safe-area-inset-top,0px))] pb-1.5 md:hidden">
      <div
        ref={pillRef}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        className="liquid-dock-shell pointer-events-auto relative flex h-[52px] w-full max-w-[420px] items-center justify-between gap-2.5 overflow-hidden rounded-full px-2 py-1.5"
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

        {/* Brand jewel + animated current page title */}
        <Link
          href="/dashboard"
          className="group relative z-10 flex min-w-0 items-center gap-2.5 rounded-full pr-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
        >
          <div className="mobile-header-logo relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full p-1.5 transition-transform duration-200 group-active:scale-95">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/bistech-logo.png"
              alt="BisTech Logo"
              className="h-full w-full object-contain"
            />
          </div>

          <div className="flex min-w-0 flex-col leading-none">
            <span className="font-brand flex items-center gap-1.5">
              <span className="brand-wordmark text-[15px] font-bold tracking-[0.04em]">
                BisTech
              </span>
              <span className="mobile-header-ems-badge rounded-full px-1.5 py-[2px] text-[8.5px] font-bold tracking-[0.14em]">
                EMS
              </span>
            </span>

            <div className="mt-1 flex items-center gap-1.5 text-[10.5px] font-medium">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#4CAF7D] shadow-[0_0_8px_rgba(76,175,125,0.85)]"
              />
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={pageTitle}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.18 }}
                  className="truncate text-[#F0F5F2]"
                >
                  {pageTitle}
                </motion.span>
              </AnimatePresence>
              {activeRole && (
                <span className="truncate text-[10px] text-[#6E8078]">
                  · {getRoleLabel(activeRole)}
                </span>
              )}
            </div>
          </div>
        </Link>

        {/* Matching circular frosted theme toggle */}
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="mobile-header-toggle relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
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
                <Sun className="h-[17px] w-[17px] text-[#F59E0B]" strokeWidth={2.1} />
              ) : (
                <Moon className="h-[17px] w-[17px] text-[#1F5C3A]" strokeWidth={2.1} />
              )}
            </motion.span>
          </AnimatePresence>
        </motion.button>
      </div>
    </header>
  );
}
