'use client';

import {
  memo,
  startTransition,
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  LogOut,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  X,
} from 'lucide-react';
import { LogoutConfirmModal } from '@/components/layout/logout-confirm-modal';
import { MobileBottomNav } from '@/components/layout/mobile-bottom-nav';
import {
  ACCOUNT_NAV_ITEMS,
  getFilteredNavigation,
  type NavItem,
} from '@/config/navigation';
import { useSignOut } from '@/features/auth/hooks';
import { useAuth } from '@/providers/auth-provider';
import { useTheme } from '@/providers/theme-provider';
import {
  BACKDROP_TRANSITION,
  DRAWER_LEFT_ANIMATE,
  DRAWER_LEFT_EXIT,
  SIDE_PANEL_TRANSITION,
  SIDEBAR_LABEL_TRANSITION,
  SIDEBAR_WIDTH_TRANSITION,
  SMOOTH_EASE_IN_OUT,
  SUBMENU_TRANSITION,
} from '@/lib/ui/motion';
import { useBodyScrollLock } from '@/lib/ui/scroll-lock';
import { cn } from '@/lib/utils';

const SIDEBAR_EASE = SMOOTH_EASE_IN_OUT;
const SIDEBAR_WIDTH_DURATION = SIDEBAR_WIDTH_TRANSITION.duration;
const SIDEBAR_LABEL_DURATION = SIDEBAR_LABEL_TRANSITION.duration;
const COLLAPSED_WIDTH = 76;
const EXPANDED_WIDTH = 264;

function normalizePathname(p: string): string {
  if (!p) return '/';
  const cleaned = p.replace(/\/+$/, '');
  return cleaned || '/';
}

function isPathActive(pathname: string, href: string, exact = false): boolean {
  const current = normalizePathname(pathname);
  const target = normalizePathname(href);
  if (exact || target === '/dashboard' || target === '/attendance') {
    return current === target;
  }
  return current === target || current.startsWith(`${target}/`);
}

function isItemOrChildActive(pathname: string, item: NavItem): boolean {
  if (isPathActive(pathname, item.href, Boolean(item.children))) return true;
  if (!item.children) return false;
  return item.children.some((child) => isPathActive(pathname, child.href, true));
}

interface SidebarLabelProps {
  isDrawer: boolean;
  expanded: boolean;
  className: string;
  children: ReactNode;
}

/** Fades with the desktop sidebar. The drawer always shows its labels, so there it is plain text. */
function SidebarLabel({ isDrawer, expanded, className, children }: SidebarLabelProps) {
  if (isDrawer) return <span className={className}>{children}</span>;
  return (
    <AnimatePresence initial={false}>
      {expanded && (
        <motion.span
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -8 }}
          transition={{ duration: SIDEBAR_LABEL_DURATION, ease: SIDEBAR_EASE }}
          className={className}
        >
          {children}
        </motion.span>
      )}
    </AnimatePresence>
  );
}

function SidebarGroupLabel({ isDrawer, expanded, children }: Omit<SidebarLabelProps, 'className'>) {
  const className =
    'px-3 text-[11.5px] font-semibold tracking-[0.08em] text-[#6E8078] uppercase whitespace-nowrap';
  if (isDrawer) return <p className={className}>{children}</p>;
  if (!expanded) return <div className="mx-auto h-px w-6 bg-[#23302B]/70" />;
  return (
    <motion.p
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: SIDEBAR_LABEL_DURATION, ease: SIDEBAR_EASE }}
      className={className}
    >
      {children}
    </motion.p>
  );
}

function SidebarActivePill({ isDrawer }: { isDrawer: boolean }) {
  const className =
    'absolute inset-0 rounded-2xl bg-[#2E8B57] shadow-[0_6px_20px_-4px_rgba(46,139,87,0.5)]';
  if (isDrawer) return <span className={className} />;
  return (
    <motion.span
      layoutId="sidebar-active-pill"
      transition={{ duration: 0.54, ease: SIDEBAR_EASE }}
      className={className}
    />
  );
}

interface SidebarSharedProps {
  openGroups: Record<string, boolean>;
  onToggleGroup: (id: string) => void;
  isSigningOut: boolean;
  onSignOut: () => void;
}

interface SidebarBodyProps extends SidebarSharedProps {
  pathname: string;
  expanded: boolean;
  /** The phone drawer: always expanded, slides in as one piece. */
  isDrawer?: boolean;
  isPinned?: boolean;
  onTogglePin?: () => void;
  onNavigate?: () => void;
}

const SidebarBody = memo(function SidebarBody({
  pathname,
  expanded,
  isDrawer = false,
  isPinned = false,
  onTogglePin,
  onNavigate,
  openGroups,
  onToggleGroup,
  isSigningOut,
  onSignOut,
}: SidebarBodyProps) {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navGroups = useMemo(() => getFilteredNavigation(user), [user]);

  const isSubmenuOpen = (item: NavItem) =>
    openGroups[item.id] ?? isItemOrChildActive(pathname, item);

  return (
    <div className="flex h-full flex-col justify-between overflow-hidden py-5">
      {/* Brand Header */}
      <div className="px-[15px]">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/dashboard"
            onClick={onNavigate}
            className="relative flex h-11 min-w-[44px] items-center rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {expanded ? (
                <motion.div
                  key="brand-wordmark"
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -6 }}
                  transition={{ duration: SIDEBAR_LABEL_DURATION, ease: SIDEBAR_EASE }}
                  className="flex items-center gap-2 overflow-hidden pl-2.5 pr-1 whitespace-nowrap"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/bistech-wordmark.svg"
                    alt="Bistech"
                    draggable={false}
                    className="h-[22px] w-auto shrink-0 select-none object-contain"
                  />
                  <span className="rounded-md border border-[#2E8B57]/40 bg-[#1F5C3A]/35 px-1.5 py-0.5 text-[11px] font-bold tracking-[0.12em] text-[#4CAF7D]">
                    EMS
                  </span>
                </motion.div>
              ) : (
                <motion.div
                  key="brand-icon"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  transition={{ duration: SIDEBAR_LABEL_DURATION, ease: SIDEBAR_EASE }}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[#23302B] bg-[#1A2420] p-2.5 shadow-sm transition-colors duration-200 hover:border-[#2E8B57]/60"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/bistech-logo.svg"
                    alt="Bistech"
                    draggable={false}
                    className="h-full w-full select-none object-contain"
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </Link>

          <AnimatePresence initial={false}>
            {expanded && !isDrawer && (
              <motion.button
                key="pin-button"
                type="button"
                onClick={onTogglePin}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.15 }}
                title={isPinned ? 'Unpin sidebar' : 'Pin sidebar open'}
                aria-label={isPinned ? 'Unpin sidebar' : 'Pin sidebar open'}
                className={cn(
                  'hidden h-8 w-8 shrink-0 items-center justify-center rounded-xl border transition-colors md:flex',
                  isPinned
                    ? 'border-[#2E8B57]/50 bg-[#1F5C3A]/40 text-[#4CAF7D]'
                    : 'border-transparent text-[#6E8078] hover:bg-[#1A2420] hover:text-[#F0F5F2]',
                )}
              >
                {isPinned ? (
                  <PanelLeftClose className="h-4 w-4" />
                ) : (
                  <PanelLeftOpen className="h-4 w-4" />
                )}
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        {/* Subtle Divider */}
        <div className="mx-auto my-4 h-px w-full bg-[#23302B]/80" />
      </div>

      {/* Main RBAC-Filtered Navigation (implemented routes only) */}
      <nav
        aria-label="Primary Navigation"
        className="sidebar-scroll flex-1 space-y-3 overflow-y-auto px-[15px]"
      >
        {navGroups.map((group) => (
          <div key={group.id} className="space-y-1">
            {/* Fixed-height group header slot so icons never jump vertically between collapsed and expanded states */}
            <div className="flex h-5 items-center">
              <SidebarGroupLabel isDrawer={isDrawer} expanded={expanded}>
                {group.label}
              </SidebarGroupLabel>
            </div>

            <ul className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = isItemOrChildActive(pathname, item);
                const hasChildren = Boolean(item.children?.length);
                const submenuExpanded = expanded && hasChildren && isSubmenuOpen(item);

                return (
                  <li key={item.id}>
                    <div className="relative flex items-center">
                      {active && <SidebarActivePill isDrawer={isDrawer} />}

                      <Link
                        href={item.href}
                        onClick={onNavigate}
                        title={!expanded ? item.label : undefined}
                        aria-current={active ? 'page' : undefined}
                        className={cn(
                          'relative z-10 flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm font-medium transition-[background-color,color,transform] duration-200 ease-in-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]',
                          active
                            ? 'sidebar-nav-active text-[#F0F5F2]'
                            : 'text-[#A3B3AC] hover:bg-[#1A2420]/90 hover:text-[#F0F5F2]',
                        )}
                      >
                        <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
                          <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.2 : 1.85} />
                        </span>

                        <SidebarLabel
                          isDrawer={isDrawer}
                          expanded={expanded}
                          className="flex-1 truncate whitespace-nowrap"
                        >
                          {item.label}
                        </SidebarLabel>
                      </Link>

                      {expanded && hasChildren && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            onToggleGroup(item.id);
                          }}
                          aria-label={`Toggle ${item.label} submenu`}
                          aria-expanded={submenuExpanded}
                          className={cn(
                            'relative z-10 mr-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl transition-colors',
                            active
                              ? 'text-[#F0F5F2]/90 hover:bg-white/10'
                              : 'text-[#6E8078] hover:bg-[#1A2420] hover:text-[#F0F5F2]',
                          )}
                        >
                          <ChevronDown
                            className={cn(
                              'h-4 w-4 transition-transform duration-200',
                              submenuExpanded && 'rotate-180',
                            )}
                          />
                        </button>
                      )}
                    </div>

                    {/* Smooth Submenu */}
                    <AnimatePresence initial={false}>
                      {submenuExpanded && item.children && (
                        <motion.ul
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={SUBMENU_TRANSITION}
                          className="mt-1 ml-5 space-y-0.5 overflow-hidden border-l border-[#23302B] pl-3"
                        >
                          {item.children.map((sub) => {
                            const SubIcon = sub.icon;
                            const subActive = isPathActive(pathname, sub.href, true);

                            return (
                              <li key={sub.id}>
                                <Link
                                  href={sub.href}
                                  onClick={onNavigate}
                                  className={cn(
                                    'flex h-9 items-center gap-2.5 rounded-xl px-2.5 text-[13px] transition-colors duration-150',
                                    subActive
                                      ? 'bg-[#1F5C3A]/45 font-medium text-[#4CAF7D]'
                                      : 'text-[#A3B3AC] hover:bg-[#1A2420]/70 hover:text-[#F0F5F2]',
                                  )}
                                >
                                  <SubIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={1.85} />
                                  <span className="truncate whitespace-nowrap">{sub.label}</span>
                                </Link>
                              </li>
                            );
                          })}
                        </motion.ul>
                      )}
                    </AnimatePresence>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Bottom Account & Sign Out Section */}
      <div className="mt-3 space-y-1.5 border-t border-[#23302B]/80 px-[15px] pt-3">
        <div className="flex h-5 items-center">
          <SidebarGroupLabel isDrawer={isDrawer} expanded={expanded}>
            Account
          </SidebarGroupLabel>
        </div>

        <ul className="space-y-1">
          {/* Change Theme Switcher placed directly before Profile button */}
          <li>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Change Theme"
              title={!expanded ? 'Change Theme' : undefined}
              className="flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm font-medium text-[#A3B3AC] transition-colors duration-200 hover:bg-[#1A2420]/90 hover:text-[#F0F5F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
            >
              <span className="relative flex h-5 w-5 shrink-0 items-center justify-center text-[#4CAF7D]">
                <Palette className="h-[19px] w-[19px]" strokeWidth={1.9} />
              </span>
              <SidebarLabel
                isDrawer={isDrawer}
                expanded={expanded}
                className="flex flex-1 items-center justify-between gap-2 truncate whitespace-nowrap"
              >
                <span>Change Theme</span>
                {/* Pill Toggle Switch with Sun (Light) / Moon (Dark) icon inside */}
                <span
                  className={cn(
                    'relative inline-flex h-6 w-12 shrink-0 items-center rounded-full border p-0.5 transition-colors duration-300',
                    theme === 'dark'
                      ? 'border-[#3B4A43] bg-[#1E2924]'
                      : 'border-[#DDD7CA] bg-[#FFFFFF] shadow-inner',
                  )}
                >
                  {/* Sun icon on left (visible in light mode) */}
                  <span
                    className={cn(
                      'flex h-4 w-4 items-center justify-center transition-opacity duration-300',
                      theme === 'light' ? 'opacity-100 text-[#F59E0B]' : 'opacity-0',
                    )}
                  >
                    <Sun className="h-3.5 w-3.5" strokeWidth={2.2} />
                  </span>

                  {/* Moon icon on right (visible in dark mode) */}
                  <span
                    className={cn(
                      'ml-auto flex h-4 w-4 items-center justify-center transition-opacity duration-300',
                      theme === 'dark' ? 'opacity-100 text-[#F0F5F2]' : 'opacity-0',
                    )}
                  >
                    <Moon className="h-3.5 w-3.5" strokeWidth={2.1} />
                  </span>

                  {/* Sliding Circle Knob */}
                  <motion.span
                    initial={false}
                    animate={{ x: theme === 'dark' ? 0 : 24 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className={cn(
                      'pointer-events-none absolute top-0.5 left-0.5 h-[18px] w-[18px] rounded-full border-2 transition-colors duration-300',
                      theme === 'dark'
                        ? 'border-[#F0F5F2] bg-[#1E2924]'
                        : 'border-[#F59E0B] bg-[#FDE68A]/70',
                    )}
                  />
                </span>
              </SidebarLabel>
            </button>
          </li>

          {ACCOUNT_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isPathActive(pathname, item.href, true);

            return (
              <li key={item.id} className="relative flex items-center">
                {active && <SidebarActivePill isDrawer={isDrawer} />}
                <Link
                  href={item.href}
                  onClick={onNavigate}
                  title={!expanded ? item.label : undefined}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'relative z-10 flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm font-medium transition-[background-color,color,transform] duration-200 ease-in-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]',
                    active
                      ? 'sidebar-nav-active text-[#F0F5F2]'
                      : 'text-[#A3B3AC] hover:bg-[#1A2420]/90 hover:text-[#F0F5F2]',
                  )}
                >
                  <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
                    <Icon className="h-[19px] w-[19px]" strokeWidth={active ? 2.2 : 1.85} />
                  </span>
                  <SidebarLabel
                    isDrawer={isDrawer}
                    expanded={expanded}
                    className="flex-1 truncate whitespace-nowrap"
                  >
                    {item.label}
                  </SidebarLabel>
                </Link>
              </li>
            );
          })}

          <li>
            <button
              type="button"
              disabled={isSigningOut}
              onClick={onSignOut}
              title={!expanded ? 'Sign Out' : undefined}
              className="flex h-11 w-full items-center gap-3 rounded-2xl px-3 text-sm font-medium text-[#A3B3AC] transition-colors duration-150 hover:bg-[#EF4444]/10 hover:text-[#EF4444] disabled:opacity-50"
            >
              <span className="relative flex h-5 w-5 shrink-0 items-center justify-center">
                <LogOut className="h-[18px] w-[18px]" strokeWidth={1.85} />
              </span>
              <SidebarLabel
                isDrawer={isDrawer}
                expanded={expanded}
                className="truncate whitespace-nowrap"
              >
                {isSigningOut ? 'Signing Out...' : 'Sign Out'}
              </SidebarLabel>
            </button>
          </li>
        </ul>
      </div>
    </div>
  );
});

/**
 * Desktop sticky floating pill sidebar. Memoized, so opening the phone drawer does not render it again.
 * - Unpinned: the layout spacer stays at COLLAPSED_WIDTH, so hover-expanding overlays the page without shrinking it.
 * - Pinned: the layout spacer expands to EXPANDED_WIDTH, so the page sits beside the locked sidebar.
 */
const DesktopSidebar = memo(function DesktopSidebar(shared: SidebarSharedProps) {
  const pathname = usePathname();
  const [isHovered, setIsHovered] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const isExpanded = isHovered || isPinned;

  return (
    <motion.div
      data-testid="desktop-sidebar-spacer"
      data-pinned={isPinned ? 'true' : 'false'}
      initial={false}
      animate={{ width: isPinned ? EXPANDED_WIDTH : COLLAPSED_WIDTH }}
      transition={{ duration: SIDEBAR_WIDTH_DURATION, ease: SIDEBAR_EASE }}
      className="sticky top-4 z-40 hidden h-[calc(100vh-2rem)] shrink-0 overflow-visible md:block"
    >
      <motion.aside
        aria-label="Sidebar"
        data-expanded={isExpanded ? 'true' : 'false'}
        data-overlay={isHovered && !isPinned ? 'true' : 'false'}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        initial={false}
        animate={{ width: isExpanded ? EXPANDED_WIDTH : COLLAPSED_WIDTH }}
        transition={{ duration: SIDEBAR_WIDTH_DURATION, ease: SIDEBAR_EASE }}
        className={cn(
          'sidebar-overlay-panel absolute top-0 left-0 h-full rounded-[2rem] border border-[#23302B] bg-[#131A17]/95 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.65)] backdrop-blur-md',
          isHovered && !isPinned && 'sidebar-overlay-elevated',
        )}
      >
        <SidebarBody
          pathname={pathname}
          expanded={isExpanded}
          isPinned={isPinned}
          onTogglePin={() => setIsPinned((prev) => !prev)}
          {...shared}
        />
      </motion.aside>
    </motion.div>
  );
});

export function Sidebar() {
  // The closed drawer follows a page change only after the page itself has rendered.
  const drawerPathname = useDeferredValue(usePathname());
  const { user } = useAuth();
  const { signOut, isPending: isSigningOut } = useSignOut();

  const [mobileOpen, setMobileOpen] = useState(false);
  /** Stays true until the closing slide has finished. */
  const [drawerShown, setDrawerShown] = useState(false);
  const [drawerReady, setDrawerReady] = useState(false);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});

  useBodyScrollLock(mobileOpen);

  // Phones build the drawer's content once the page is idle, so a tap only has to slide it in.
  useEffect(() => {
    if (window.matchMedia?.('(min-width: 768px)').matches) return;
    const prepare = () => startTransition(() => setDrawerReady(true));
    // Safari has no requestIdleCallback.
    if (!window.requestIdleCallback) {
      const timer = window.setTimeout(prepare, 1000);
      return () => window.clearTimeout(timer);
    }
    const idle = window.requestIdleCallback(prepare, { timeout: 3000 });
    return () => window.cancelIdleCallback(idle);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !logoutConfirmOpen) setMobileOpen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
    };
  }, [mobileOpen, logoutConfirmOpen]);

  const toggleGroup = useCallback((id: string) => {
    setOpenGroups((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  }, []);
  const openMobile = useCallback(() => {
    setDrawerReady(true);
    setDrawerShown(true);
    setMobileOpen(true);
  }, []);
  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const askSignOut = useCallback(() => setLogoutConfirmOpen(true), []);

  const shared: SidebarSharedProps = {
    openGroups,
    onToggleGroup: toggleGroup,
    isSigningOut,
    onSignOut: askSignOut,
  };

  return (
    <>
      <DesktopSidebar {...shared} />

      {/* Mobile Floating Instagram-Style Notched Bottom Navbar (hidden when sidebar drawer opens) */}
      <MobileBottomNav
        isSidebarOpen={mobileOpen}
        onOpenSidebar={openMobile}
      />

      {/* Mobile Full Side Navbar Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={BACKDROP_TRANSITION}
            onClick={closeMobile}
            className="fixed inset-0 z-50 touch-none overscroll-none bg-black/60 backdrop-blur-xs md:hidden"
          />
        )}
      </AnimatePresence>
      <motion.aside
        data-scroll-lock={mobileOpen ? 'true' : undefined}
        aria-label="Mobile Navigation Drawer"
        aria-hidden={!mobileOpen}
        inert={!mobileOpen}
        initial={false}
        animate={mobileOpen ? DRAWER_LEFT_ANIMATE : DRAWER_LEFT_EXIT}
        transition={SIDE_PANEL_TRANSITION}
        onAnimationComplete={() => {
          if (!mobileOpen) setDrawerShown(false);
        }}
        className={cn(
          'fixed top-3 bottom-3 z-50 w-[276px] overscroll-contain rounded-[2rem] border border-[#23302B] bg-[#131A17] shadow-2xl md:hidden',
          // Closed, it waits far enough outside that its links do not count as near the screen, which
          // would preload every page. Hiding it instead costs a full restyle on each tap.
          drawerShown ? 'left-3' : '-left-[600px]',
        )}
      >
        <button
          type="button"
          onClick={closeMobile}
          aria-label="Close navigation menu"
          className="absolute top-5 right-4 z-20 flex h-8 w-8 items-center justify-center rounded-xl text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2]"
        >
          <X className="h-4 w-4" />
        </button>
        {drawerReady && (
          <SidebarBody
            pathname={drawerPathname}
            expanded
            isDrawer
            onNavigate={closeMobile}
            {...shared}
          />
        )}
      </motion.aside>

      {/* Sign Out Confirmation Modal */}
      <LogoutConfirmModal
        open={logoutConfirmOpen}
        isPending={isSigningOut}
        userName={user?.name}
        onCancel={() => setLogoutConfirmOpen(false)}
        onConfirm={() => {
          signOut(() => {
            setLogoutConfirmOpen(false);
            setMobileOpen(false);
          });
        }}
      />
    </>
  );
}
