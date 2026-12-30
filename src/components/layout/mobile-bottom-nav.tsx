"use client";

import { useCallback, useMemo, useRef, useState, type PointerEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
    CalendarCheck,
    CheckSquare,
    Clock,
    Laptop,
    LayoutGrid,
    Menu,
    Pin,
    UserCircle,
    type LucideIcon,
} from "lucide-react";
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
    icon: LucideIcon;
    href?: string;
}

const CUTE_SPRING = {
    type: "spring" as const,
    stiffness: 460,
    damping: 22,
    mass: 0.65,
};

const DOCK_EASE = SMOOTH_EASE_IN_OUT;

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
        if (!isRoleReady) return [];

        const items: DockSlot[] = [
            {
                id: "dashboard",
                label: "Dashboard",
                icon: LayoutGrid,
                href: "/dashboard",
            },
            {
                id: "tasks",
                label: "Task Board",
                icon: CheckSquare,
                href: "/tasks",
            },
            {
                id: "board",
                label: "Public Board",
                icon: Pin,
                href: "/board",
            },
            {
                id: "remote-workspace",
                label: "Remote Workspace",
                icon: Laptop,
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
            });
        }

        return items;
    }, [isEmployeeOnly, isRoleReady, isSuperAdmin]);

    const routeActiveSlotId: DockSlotId | null = useMemo(() => {
        if (!isRoleReady) return null;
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
        return isEmployeeOnly ? null : "menu";
    }, [isEmployeeOnly, isRoleReady, isSuperAdmin, pathname]);

    // Optimistic active icon: immediately reflects tapped tab before Next.js route transition finishes
    const activeSlotId: DockSlotId | null =
        pendingNav && pendingNav.fromPathname === pathname
            ? pendingNav.slotId
            : routeActiveSlotId;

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
        <AnimatePresence>
            {!isSidebarOpen && (
                <nav
                    key="mobile-bottom-nav"
                    aria-label="Mobile Quick Navigation"
                    className="pointer-events-none fixed inset-x-0 bottom-0 z-[45] flex justify-center px-4 pb-[calc(0.85rem+env(safe-area-inset-bottom,0px))] pt-2 md:hidden"
                >
                    <motion.div
                        ref={dockRef}
                        onPointerMove={handlePointerMove}
                        onPointerLeave={handlePointerLeave}
                        initial={{ y: 64, opacity: 0, scale: 0.92 }}
                        animate={{ y: 0, opacity: 1, scale: 1 }}
                        exit={{ y: 64, opacity: 0, scale: 0.92 }}
                        transition={{ duration: 0.65, ease: DOCK_EASE }}
                        className="liquid-dock-shell pointer-events-auto relative h-[54px] w-fit max-w-full overflow-hidden rounded-full px-2.5 py-1.5"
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

                        {/* Before role arrives: keep floating Liquid Glass capsule empty; fade icons in once role loads */}
                        {!isRoleReady ? (
                            <div
                                aria-busy="true"
                                className="relative z-10 h-full w-[264px]"
                            />
                        ) : (
                            <motion.div
                                initial={{ opacity: 0, scale: 0.94 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ duration: 0.22, ease: DOCK_EASE }}
                                className={cn(
                                    "relative z-10 grid h-full items-center gap-0.5",
                                    slots.length === 6
                                        ? "grid-cols-6"
                                        : "grid-cols-7",
                                )}
                            >
                                {slots.map((slot) => {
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
                                        "liquid-dock-item relative flex h-11 items-center justify-center rounded-full select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60",
                                        slots.length === 7
                                            ? "w-[42px] min-[380px]:w-11 sm:w-12"
                                            : "w-11 sm:w-12",
                                        isActive
                                            ? "liquid-dock-item-active"
                                            : "liquid-dock-item-idle",
                                    );

                                    if (slot.id === "menu") {
                                        return (
                                            <button
                                                key={slot.id}
                                                type="button"
                                                onClick={() => {
                                                    setPendingNav(null);
                                                    onOpenSidebar();
                                                }}
                                                aria-label={slot.label}
                                                title={slot.label}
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
                                            onClick={() =>
                                                setPendingNav({
                                                    slotId: slot.id,
                                                    fromPathname: pathname,
                                                })
                                            }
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
                            </motion.div>
                        )}
                    </motion.div>
                </nav>
            )}
        </AnimatePresence>
    );
}
