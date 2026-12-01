'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import { getRoleLabel } from '@/lib/auth/permissions';
import { useAuth } from '@/providers/auth-provider';
import { useTheme } from '@/providers/theme-provider';
import { cn } from '@/lib/utils';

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
 * Seamless native-app-style sticky top title bar on mobile viewports.
 * Extends cleanly into the device's top safe-area / notification bar and
 * dynamically transitions into translucent frosted glass on scroll.
 */
export function MobileAppHeader() {
  const pathname = usePathname();
  const { activeRole } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [isScrolled, setIsScrolled] = useState(false);

  const pageTitle = useMemo(() => getPageTitle(pathname), [pathname]);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 8);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={cn(
        'mobile-app-header sticky top-0 z-30 w-full transition-[background,box-shadow] duration-300 md:hidden',
        isScrolled && 'mobile-app-header-scrolled',
      )}
    >
      {/* Subtle ambient top emerald-crystal glow behind the brand */}
      <span
        aria-hidden="true"
        className="mobile-header-aura pointer-events-none absolute inset-x-0 top-0 h-full overflow-hidden"
      />

      <div className="relative z-10 flex items-center justify-between gap-3 px-4 pt-[calc(0.55rem+env(safe-area-inset-top,0px))] pb-2.5">
        <Link
          href="/dashboard"
          className="group flex min-w-0 items-center gap-2.5 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
        >
          <div className="mobile-header-logo relative flex h-9 w-9 shrink-0 items-center justify-center rounded-[13px] p-1.5 transition-transform duration-200 group-active:scale-95">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/bistech-logo.png"
              alt="BisTech Logo"
              className="h-full w-full object-contain"
            />
          </div>

          <div className="flex min-w-0 flex-col leading-none">
            <span className="font-brand flex items-center gap-1.5">
              <span className="brand-wordmark text-[16px] font-bold tracking-[0.04em]">
                BisTech
              </span>
              <span className="mobile-header-ems-badge rounded-full px-1.5 py-[2px] text-[8.5px] font-bold tracking-[0.14em]">
                EMS
              </span>
            </span>

            <div className="mt-1 flex items-center gap-1.5 text-[11px] font-medium">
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

        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="mobile-header-toggle flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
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

      {/* Eye-catching luminous hairline along bottom edge */}
      <span
        aria-hidden="true"
        className="mobile-header-shimmer pointer-events-none block h-[1px] w-full"
      />
    </header>
  );
}
