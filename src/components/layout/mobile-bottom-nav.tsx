'use client';

import { useCallback, useMemo, useRef, type PointerEvent } from 'react';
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

const LIQUID_LENS_SPRING = {
  type: 'spring' as const,
  stiffness: 390,
  damping: 28,
  mass: 0.72,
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
  const dockRef = useRef<HTMLDivElement | null>(null);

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

  // Subtle touch/pointer-reactive specular caustic on the glass surface (zero re-renders)
  const handlePointerMove = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const el = dockRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 100;
    const y = ((event.clientY - rect.top) / rect.height) * 100;
    el.style.setProperty('--lg-x', `${x.toFixed(1)}%`);
    el.style.setProperty('--lg-y', `${y.toFixed(1)}%`);
    el.style.setProperty('--lg-caustic', '1');
  }, []);

  const handlePointerLeave = useCallback(() => {
    const el = dockRef.current;
    if (!el) return;
    el.style.setProperty('--lg-caustic', '0');
  }, []);

  return (
    <AnimatePresence>
      {!isSidebarOpen && (
        <nav
          key="mobile-bottom-nav"
          aria-label="Mobile Quick Navigation"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-4 pb-[calc(0.9rem+env(safe-area-inset-bottom,0px))] pt-3 md:hidden"
        >
          <motion.div
            ref={dockRef}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            initial={{ y: 76, opacity: 0, scale: 0.94 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 76, opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.28, ease: DOCK_EASE }}
            className="liquid-dock-shell pointer-events-auto relative h-[64px] w-full max-w-[396px] overflow-hidden rounded-full border border-white/25 bg-white/15 p-1.5 backdrop-blur-2xl"
          >
            {/* Specular curved top highlight arc */}
            <span
              aria-hidden="true"
              className="liquid-dock-sheen pointer-events-none absolute inset-x-3 top-[1px] z-0 h-[44%] rounded-full"
            />

            {/* Top edge Fresnel glass hairline glint */}
            <span
              aria-hidden="true"
              className="liquid-dock-glint pointer-events-none absolute inset-x-8 top-0 z-0 h-[1px]"
            />

            {/* Interactive touch/pointer specular caustic */}
            <span
              aria-hidden="true"
              className="liquid-dock-caustic pointer-events-none absolute inset-0 z-0 rounded-full"
            />

            {/* Dedicated 5-column nav grid (isolated from decorative layers) */}
            <div className="relative z-10 grid h-full w-full grid-cols-5 items-center">
              {slots.map((slot) => {
                const Icon = slot.icon;
                const isActive = activeSlotId === slot.id;

                const innerContent = (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="mobile-liquid-lens"
                        transition={LIQUID_LENS_SPRING}
                        aria-hidden="true"
                        className="liquid-dock-lens pointer-events-none absolute inset-0 z-0 rounded-full border border-white/35 bg-white/20"
                      />
                    )}

                    <motion.span
                      whileTap={{ scale: 0.88 }}
                      animate={{
                        scale: isActive ? 1.05 : 1,
                        y: isActive ? -0.5 : 0,
                      }}
                      transition={LIQUID_LENS_SPRING}
                      className="relative z-10 flex flex-col items-center justify-center gap-[2px]"
                    >
                      <span
                        className={cn(
                          'flex h-7 w-7 items-center justify-center rounded-full transition-colors duration-200',
                          !isActive && slot.isCenter && 'liquid-dock-center-ring',
                        )}
                      >
                        <Icon
                          className="h-[19px] w-[19px]"
                          strokeWidth={isActive ? 2.25 : slot.isCenter ? 1.95 : 1.75}
                        />
                      </span>
                      <span
                        className={cn(
                          'text-[9.5px] leading-none tracking-[0.02em] transition-opacity duration-200',
                          isActive ? 'font-semibold opacity-100' : 'font-medium opacity-75',
                        )}
                      >
                        {slot.shortLabel}
                      </span>
                    </motion.span>
                  </>
                );

                const itemClassName = cn(
                  'liquid-dock-item relative flex h-full w-full items-center justify-center rounded-full select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60',
                  isActive ? 'liquid-dock-item-active' : 'liquid-dock-item-idle',
                );

                if (slot.id === 'menu') {
                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={onOpenSidebar}
                      aria-label={slot.label}
                      aria-expanded={isSidebarOpen}
                      className={itemClassName}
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
                    className={itemClassName}
                  >
                    {innerContent}
                  </Link>
                );
              })}
            </div>
          </motion.div>
        </nav>
      )}
    </AnimatePresence>
  );
}
