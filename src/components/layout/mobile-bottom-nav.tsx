"use client";

import {
    memo,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type ComponentType,
    type PointerEvent,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import {
    CalendarCheck,
    CheckSquare,
    Clock,
    LayoutGrid,
    Menu,
    Pin,
    UserCircle,
} from "lucide-react";
import { RemoteWorkIcon } from "@/components/ui/remote-work-icon";
import { useAuth } from "@/providers/auth-provider";
import { FOOD_ANNOUNCER_ROLE_NAME } from "@/lib/auth/permissions";
import { SMOOTH_EASE_IN_OUT } from "@/lib/ui/motion";
import { cn } from "@/lib/utils";

interface MobileBottomNavProps {
    isSidebarOpen: boolean;
    onOpenSidebar: () => void;
}

type DockSlotId =
    | "menu"
    | "dashboard"
    | "tasks"
    | "board"
    | "remote-workspace"
    | "attendance"
    | "employee-attendance"
    | "profile";

interface DockSlot {
    id: DockSlotId;
    label: string;
    icon: ComponentType<{ className?: string; strokeWidth?: number }>;
    href?: string;
    /** Depends on the role, so a placeholder stands in until the role arrives. */
    isPending?: boolean;
}

const CUTE_SPRING = {
    type: "spring" as const,
    stiffness: 460,
    damping: 22,
    mass: 0.65,
};

const DOCK_EASE = SMOOTH_EASE_IN_OUT;
const DOCK_SHOWN = { y: 0, opacity: 1, scale: 1 };
const DOCK_HIDDEN = { y: 64, opacity: 0, scale: 0.92 };

/** The script in the root layout reads this before the first paint, to keep room for the menu. */
const DOCK_MENU_STORAGE_KEY = "bistech_ems_dock_menu";

function normalizePath(path: string): string {
    if (!path) return "/";
    const cleaned = path.replace(/\/+$/, "");
    return cleaned || "/";
}

function matchesPrefix(pathname: string, prefix: string): boolean {
    const current = normalizePath(pathname);
    const target = normalizePath(prefix);
    return current === target || current.startsWith(`${target}/`);
}

interface DockIconsProps {
    slots: DockSlot[];
    activeSlotId: DockSlotId | null;
    isRoleReady: boolean;
    onOpenMenu: () => void;
    onNavigate: (slotId: DockSlotId) => void;
}

/**
 * Memoized, so opening and closing the menu moves the bar without rendering its icons again.
 * Icons every role has show at once; only role-dependent ones wait.
 */
const DockIcons = memo(function DockIcons({
    slots,
    activeSlotId,
    isRoleReady,
    onOpenMenu,
    onNavigate,
}: DockIconsProps) {
    return (
        <div
            aria-busy={!isRoleReady}
            className="relative z-10 grid h-full auto-cols-fr grid-flow-col items-center gap-0.5"
        >
            {slots.map((slot) => {
                if (slot.isPending) {
                    return (
                        <span
                            key={slot.id}
                            aria-hidden="true"
                            className={cn(
                                "h-11 w-full items-center justify-center",
                                slot.id === "menu"
                                    ? "liquid-dock-menu-room"
                                    : "flex",
                            )}
                        >
                            <span className="liquid-dock-placeholder h-[21px] w-[21px] rounded-[7px]" />
                        </span>
                    );
                }

                const Icon = slot.icon;
                const isActive = activeSlotId === slot.id;

                const innerContent = (
                    <div className="relative flex h-full w-full flex-col items-center justify-center">
                        <motion.span
                            whileTap={{
                                scale: isActive ? 1.12 : 0.84,
                            }}
                            animate={{
                                scale: isActive ? 1.24 : 1,
                                y: isActive ? -2 : 0,
                            }}
                            transition={CUTE_SPRING}
                            className="flex items-center justify-center"
                        >
                            <Icon
                                className="h-[21px] w-[21px]"
                                strokeWidth={
                                    isActive ? 2.45 : 1.85
                                }
                            />
                        </motion.span>

                        {isActive && (
                            <motion.span
                                layoutId="mobile-cute-dot"
                                transition={CUTE_SPRING}
                                aria-hidden="true"
                                className="liquid-dock-dot pointer-events-none absolute bottom-[2px] h-[3.5px] w-[3.5px] rounded-full"
                            />
                        )}
                    </div>
                );

                const itemClassName = cn(
                    "liquid-dock-item relative flex h-11 w-full items-center justify-center rounded-full select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60",
                    isActive
                        ? "liquid-dock-item-active"
                        : "liquid-dock-item-idle",
                );

                if (slot.id === "menu") {
                    return (
                        <button
                            key={slot.id}
                            type="button"
                            onClick={onOpenMenu}
                            aria-label={slot.label}
                            title={slot.label}
                            aria-expanded={false}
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
                        onClick={() => onNavigate(slot.id)}
                        aria-label={slot.label}
                        title={slot.label}
                        aria-current={
                            isActive ? "page" : undefined
                        }
                        className={itemClassName}
                    >
                        {innerContent}
                    </Link>
                );
            })}
        </div>
    );
});

export function MobileBottomNav({
    isSidebarOpen,
    onOpenSidebar,
}: MobileBottomNavProps) {
    const pathname = usePathname();
    const { user, activeRole, isLoading: isAuthLoading } = useAuth();
    const dockRef = useRef<HTMLDivElement | null>(null);
    const [pendingNav, setPendingNav] = useState<{
        slotId: DockSlotId;
        fromPathname: string;
    } | null>(null);

    const isRoleReady =
        !isAuthLoading && Boolean(activeRole || user?.roles?.length);

    const isSuperAdmin =
        activeRole === "super_admin" ||
        Boolean(user?.roles?.includes("super_admin"));

    const isEmployeeOnly =
        activeRole === "employee" &&
        (!user?.roles?.length ||
            user.roles.every(
                (role) =>
                    role === "employee" || role === FOOD_ANNOUNCER_ROLE_NAME,
            ));

    const slots: DockSlot[] = useMemo(() => {
        const items: DockSlot[] = [
            {
                id: "dashboard",
                label: "Dashboard",
                icon: LayoutGrid,
                href: "/dashboard",
            },
            {
                id: "board",
                label: "Public Board",
                icon: Pin,
                href: "/board",
            },
            {
                id: "tasks",
                label: "Task Board",
                icon: CheckSquare,
                href: "/tasks",
            },
            {
                id: "remote-workspace",
                label: "Remote Workspace",
                icon: RemoteWorkIcon,
                href: "/remote-workspace",
            },
            isSuperAdmin
                ? {
                      id: "employee-attendance",
                      label: "Employee Attendance",
                      icon: CalendarCheck,
                      href: "/attendance/employees",
                  }
                : {
                      id: "attendance",
                      label: "Own Attendance",
                      icon: Clock,
                      href: "/attendance",
                      isPending: !isRoleReady,
                  },
            {
                id: "profile",
                label: "My Profile",
                icon: UserCircle,
                href: "/account/profile",
            },
        ];

        if (!isEmployeeOnly) {
            items.unshift({
                id: "menu",
                label: "Open full navigation menu",
                icon: Menu,
                isPending: !isRoleReady,
            });
        }

        return items;
    }, [isEmployeeOnly, isRoleReady, isSuperAdmin]);

    useEffect(() => {
        if (!isRoleReady) return;
        try {
            if (isEmployeeOnly) localStorage.removeItem(DOCK_MENU_STORAGE_KEY);
            else localStorage.setItem(DOCK_MENU_STORAGE_KEY, "1");
        } catch {
            // Storage is blocked: the icons only move a little when the role arrives.
        }
    }, [isEmployeeOnly, isRoleReady]);

    const routeActiveSlotId: DockSlotId | null = useMemo(() => {
        if (matchesPrefix(pathname, "/dashboard")) return "dashboard";
        if (matchesPrefix(pathname, "/tasks")) return "tasks";
        if (matchesPrefix(pathname, "/board")) return "board";
        if (matchesPrefix(pathname, "/remote-workspace")) {
            return "remote-workspace";
        }
        if (isSuperAdmin && matchesPrefix(pathname, "/attendance/employees")) {
            return "employee-attendance";
        }
        if (!isSuperAdmin && matchesPrefix(pathname, "/attendance")) {
            return "attendance";
        }
        if (matchesPrefix(pathname, "/account/profile")) return "profile";
        if (!isRoleReady) return null;
        return isEmployeeOnly ? null : "menu";
    }, [isEmployeeOnly, isRoleReady, isSuperAdmin, pathname]);

    // Optimistic active icon: immediately reflects tapped tab before Next.js route transition finishes
    const activeSlotId: DockSlotId | null =
        pendingNav && pendingNav.fromPathname === pathname
            ? pendingNav.slotId
            : routeActiveSlotId;

    const handleOpenMenu = useCallback(() => {
        setPendingNav(null);
        onOpenSidebar();
    }, [onOpenSidebar]);

    const handleNavigate = useCallback(
        (slotId: DockSlotId) =>
            setPendingNav({ slotId, fromPathname: pathname }),
        [pathname],
    );

    // Subtle touch/pointer-reactive specular caustic on the glass surface (zero re-renders)
    const handlePointerMove = useCallback(
        (event: PointerEvent<HTMLDivElement>) => {
            const el = dockRef.current;
            if (!el) return;
            const rect = el.getBoundingClientRect();
            const x = ((event.clientX - rect.left) / rect.width) * 100;
            const y = ((event.clientY - rect.top) / rect.height) * 100;
            el.style.setProperty("--lg-x", `${x.toFixed(1)}%`);
            el.style.setProperty("--lg-y", `${y.toFixed(1)}%`);
            el.style.setProperty("--lg-caustic", "1");
        },
        [],
    );

    const handlePointerLeave = useCallback(() => {
        const el = dockRef.current;
        if (!el) return;
        el.style.setProperty("--lg-caustic", "0");
    }, []);

    return (
        // Stays mounted while the menu is open: building it again made closing stutter.
        <nav
            aria-label="Mobile Quick Navigation"
            aria-hidden={isSidebarOpen}
            inert={isSidebarOpen}
            className="pointer-events-none fixed inset-x-0 bottom-0 z-[45] flex justify-center px-4 pb-[calc(0.85rem+env(safe-area-inset-bottom,0px))] pt-2 md:hidden"
        >
            <motion.div
                ref={dockRef}
                onPointerMove={handlePointerMove}
                onPointerLeave={handlePointerLeave}
                // No entrance on page load, so the bar is there before the scripts are.
                initial={false}
                animate={isSidebarOpen ? DOCK_HIDDEN : DOCK_SHOWN}
                transition={{ duration: 0.65, ease: DOCK_EASE }}
                // One width for every role, so nothing jumps when the role arrives.
                className="liquid-dock-shell liquid-dock-nav pointer-events-auto relative h-[54px] w-[330px] max-w-full overflow-hidden rounded-full px-2.5 py-1.5 min-[380px]:w-[344px] sm:w-[372px]"
            >
                {/* Specular curved top highlight arc */}
                <span
                    aria-hidden="true"
                    className="liquid-dock-sheen pointer-events-none absolute inset-x-3 top-[1px] z-0 h-[42%] rounded-full"
                />

                {/* Top edge Fresnel glass hairline glint */}
                <span
                    aria-hidden="true"
                    className="liquid-dock-glint pointer-events-none absolute inset-x-6 top-0 z-0 h-[1px]"
                />

                {/* Interactive touch/pointer specular caustic */}
                <span
                    aria-hidden="true"
                    className="liquid-dock-caustic pointer-events-none absolute inset-0 z-0 rounded-full"
                />

                <DockIcons
                    slots={slots}
                    activeSlotId={activeSlotId}
                    isRoleReady={isRoleReady}
                    onOpenMenu={handleOpenMenu}
                    onNavigate={handleNavigate}
                />
            </motion.div>
        </nav>
    );
}
