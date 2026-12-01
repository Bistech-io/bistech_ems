'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  CheckSquare,
  Clock,
  Menu,
  Pin,
  UserCircle,
  type LucideIcon,
} from 'lucide-react';
import { getFilteredNavigation } from '@/config/navigation';
import { useAuth } from '@/providers/auth-provider';
import { cn } from '@/lib/utils';

interface MobileBottomNavProps {
  isSidebarOpen: boolean;
  onOpenSidebar: () => void;
}

type DockSlotId = 'menu' | 'tasks' | 'board' | 'attendance' | 'profile';

interface DockSlot {
  id: DockSlotId;
  label: string;
  shortLabel: string;
  icon: LucideIcon;
  href?: string;
  isCenter?: boolean;
}

const SPRING_ORB = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 30,
  mass: 0.78,
};

const DOCK_EASE = [0.22, 1, 0.36, 1] as const;

function normalizePath(path: string): string {
  if (!path) return '/';
  const cleaned = path.replace(/\/+$/, '');
  return cleaned || '/';
}

function matchesPrefix(pathname: string, prefix: string): boolean {
  const current = normalizePath(pathname);
  const target = normalizePath(prefix);
  return current === target || current.startsWith(`${target}/`);
}

export function MobileBottomNav({
  isSidebarOpen,
  onOpenSidebar,
}: MobileBottomNavProps) {
  const pathname = usePathname();
  const { user } = useAuth();

  // Route the Attendance tab to Own Attendance (/attendance), or /attendance/employees
  // if the user (e.g. Super Admin) only has org Employee Attendance in their nav.
  const attendanceHref = useMemo(() => {
    const groups = getFilteredNavigation(user);
    const items = groups.flatMap((g) => g.items);
    const hasOwnAttendance = items.some((i) => i.href === '/attendance');
    if (hasOwnAttendance) return '/attendance';
    const hasEmpAttendance = items.some((i) => i.href === '/attendance/employees');
    return hasEmpAttendance ? '/attendance/employees' : '/attendance';
  }, [user]);

  const slots: DockSlot[] = useMemo(
    () => [
      {
        id: 'menu',
        label: 'Open full navigation menu',
        shortLabel: 'Menu',
        icon: Menu,
      },
      {
        id: 'tasks',
        label: 'Tasks',
        shortLabel: 'Tasks',
        icon: CheckSquare,
        href: '/tasks',
      },
      {
        id: 'board',
        label: 'Public Board',
        shortLabel: 'Board',
        icon: Pin,
        href: '/board',
        isCenter: true,
      },
      {
        id: 'attendance',
        label: attendanceHref === '/attendance' ? 'Own Attendance' : 'Attendance',
        shortLabel: 'Attend',
        icon: Clock,
        href: attendanceHref,
      },
      {
        id: 'profile',
        label: 'My Profile',
        shortLabel: 'Profile',
        icon: UserCircle,
        href: '/account/profile',
      },
    ],
    [attendanceHref],
  );

  const activeSlotId: DockSlotId = useMemo(() => {
    if (matchesPrefix(pathname, '/tasks')) return 'tasks';
    if (matchesPrefix(pathname, '/board')) return 'board';
    if (matchesPrefix(pathname, '/attendance')) return 'attendance';
    if (matchesPrefix(pathname, '/account/profile')) return 'profile';
    return 'menu';
  }, [pathname]);

  return (
    <AnimatePresence>
      {!isSidebarOpen && (
        <nav
          key="mobile-bottom-nav"
          aria-label="Mobile Quick Navigation"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3.5 pb-[calc(0.85rem+env(safe-area-inset-bottom,0px))] pt-6 md:hidden"
        >
          <motion.div
            initial={{ y: 88, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 88, opacity: 0 }}
            transition={{ duration: 0.26, ease: DOCK_EASE }}
            className="mobile-glass-dock pointer-events-auto relative grid w-full max-w-[430px] grid-cols-5 items-center rounded-[2rem] px-1.5 py-1.5"
          >
            {slots.map((slot) => {
              const Icon = slot.icon;
              const isActive = activeSlotId === slot.id;

              const innerContent = (
                <div className="relative flex h-[54px] w-full flex-col items-center justify-center">
                  {isActive ? (
                    <>
                      {/* Elevated Pop-Out Floating Orb with Curved Cradle Cutout */}
                      <motion.div
                        layoutId="mobile-dock-active-orb"
                        transition={SPRING_ORB}
                        className="mobile-dock-cradle absolute -top-[22px] flex h-[52px] w-[52px] items-center justify-center rounded-full"
                      >
                        <span className="mobile-dock-orb flex h-full w-full items-center justify-center rounded-full text-[#FAF7F0]">
                          <Icon className="h-[21px] w-[21px]" strokeWidth={2.25} />
                        </span>
                      </motion.div>
                      <span className="mobile-dock-active-label mt-6 text-[10px] font-semibold tracking-[0.02em]">
                        {slot.shortLabel}
                      </span>
                    </>
                  ) : (
                    <motion.div
                      whileTap={{ scale: 0.88 }}
                      className="flex flex-col items-center justify-center gap-0.5"
                    >
                      <span
                        className={cn(
                          'flex h-8 w-8 items-center justify-center rounded-full transition-colors duration-200',
                          slot.isCenter && 'mobile-dock-center-hint',
                        )}
                      >
                        <Icon
                          className="h-[20px] w-[20px]"
                          strokeWidth={slot.isCenter ? 2.05 : 1.85}
                        />
                      </span>
                      <span className="text-[10px] font-medium tracking-[0.01em] opacity-80">
                        {slot.shortLabel}
                      </span>
                    </motion.div>
                  )}
                </div>
              );

              if (slot.id === 'menu') {
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={onOpenSidebar}
                    aria-label={slot.label}
                    aria-expanded={isSidebarOpen}
                    className={cn(
                      'mobile-dock-item relative flex items-center justify-center rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]',
                      isActive ? 'mobile-dock-item-active' : 'mobile-dock-item-idle',
                    )}
                  >
                    {innerContent}
                  </button>
                );
              }

              return (
                <Link
                  key={slot.id}
                  href={slot.href!}
                  aria-label={slot.label}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'mobile-dock-item relative flex items-center justify-center rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]',
                    isActive ? 'mobile-dock-item-active' : 'mobile-dock-item-idle',
                  )}
                >
                  {innerContent}
                </Link>
              );
            })}
          </motion.div>
        </nav>
      )}
    </AnimatePresence>
  );
}
