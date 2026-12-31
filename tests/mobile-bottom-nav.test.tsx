import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FloatingFeedbackButton } from '@/components/layout/floating-feedback-button';
import { Sidebar } from '@/components/layout/sidebar';
import * as authProvider from '@/providers/auth-provider';

vi.mock('@/lib/env', () => ({
  publicEnv: {
    NEXT_PUBLIC_FEEDBACK_FORM_URL: 'https://forms.example.com/bistech-feedback',
  },
}));

let mockPathname = '/board';

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@/providers/auth-provider', () => ({
  useAuth: vi.fn(),
}));

vi.mock('@/providers/theme-provider', () => ({
  useTheme: () => ({ theme: 'dark', toggleTheme: vi.fn() }),
}));

const mockSignOut = vi.fn();

vi.mock('@/features/auth/hooks', () => ({
  useSignOut: () => ({ signOut: mockSignOut, isPending: false }),
}));

describe('MobileBottomNav & Sidebar Mobile Toggle', () => {
  beforeEach(() => {
    mockPathname = '/board';
    mockSignOut.mockReset();
    vi.mocked(authProvider.useAuth).mockReturnValue({
      user: {
        userId: 'u-head',
        name: 'Farhan Ahmed',
        email: 'head@bistech.io',
        roles: ['dept_head'],
        permissions: {
          'dashboard.read': 'department',
          'feedback.read': 'own',
          'attendance.self': 'own',
          'team.read': 'department',
          'task.read': 'department',
        },
      },
      activeRole: 'dept_head',
    } as unknown as ReturnType<typeof authProvider.useAuth>);
  });

  it('renders 7 items in exact order for non-employee roles: hamburger, dashboard, board, tasks (middle), remote-workspace, own attendance, profile', () => {
    render(<Sidebar />);

    const mobileNav = screen.getByRole('navigation', { name: /Mobile Quick Navigation/i });
    const controls = Array.from(mobileNav.querySelectorAll('button, a'));
    expect(controls).toHaveLength(7);

    expect(controls[0]).toHaveAttribute('aria-label', 'Open full navigation menu');
    expect(controls[1]).toHaveAttribute('href', '/dashboard');
    expect(controls[2]).toHaveAttribute('href', '/board');
    expect(controls[2]).toHaveAttribute('aria-current', 'page');
    expect(controls[3]).toHaveAttribute('href', '/tasks');
    expect(controls[4]).toHaveAttribute('href', '/remote-workspace');
    expect(controls[5]).toHaveAttribute('href', '/attendance');
    expect(controls[6]).toHaveAttribute('href', '/account/profile');
  });

  it('removes hamburger from bottom navbar for employee role only (6 items including dashboard and remote-workspace)', () => {
    mockPathname = '/dashboard';
    vi.mocked(authProvider.useAuth).mockReturnValue({
      user: {
        userId: 'u-emp',
        name: 'Saad Ferozee',
        email: 'saad@bistech.io',
        roles: ['employee'],
        permissions: {
          'dashboard.read': 'own',
          'feedback.read': 'own',
          'attendance.self': 'own',
          'task.read': 'own',
        },
      },
      activeRole: 'employee',
    } as unknown as ReturnType<typeof authProvider.useAuth>);

    render(<Sidebar />);

    const mobileNav = screen.getByRole('navigation', { name: /Mobile Quick Navigation/i });
    const controls = Array.from(mobileNav.querySelectorAll('button, a'));
    expect(controls).toHaveLength(6);
    expect(
      screen.queryByRole('button', { name: /Open full navigation menu/i }),
    ).not.toBeInTheDocument();

    expect(controls[0]).toHaveAttribute('href', '/dashboard');
    expect(controls[0]).toHaveAttribute('aria-current', 'page');
    expect(controls[1]).toHaveAttribute('href', '/board');
    expect(controls[2]).toHaveAttribute('href', '/tasks');
    expect(controls[3]).toHaveAttribute('href', '/remote-workspace');
    expect(controls[4]).toHaveAttribute('href', '/attendance');
    expect(controls[5]).toHaveAttribute('href', '/account/profile');
  });

  it('expands full side navbar and hides bottom bar on hamburger click, then restores bottom bar when closed', async () => {
    render(<Sidebar />);

    // Its content is prepared ahead of time, but closed it must stay out of reach.
    const openDrawer = () =>
      screen.queryByRole('complementary', { name: /Mobile Navigation Drawer/i });
    expect(openDrawer()).not.toBeInTheDocument();

    const hamburger = screen.getByRole('button', { name: /Open full navigation menu/i });
    fireEvent.click(hamburger);

    // Full mobile side navbar drawer opens
    expect(openDrawer()).toBeInTheDocument();
    expect(within(openDrawer()!).getByRole('link', { name: /My Profile/i })).toBeInTheDocument();

    // Bottom navbar hides while drawer is open
    await waitFor(() => {
      expect(
        screen.queryByRole('navigation', { name: /Mobile Quick Navigation/i }),
      ).not.toBeInTheDocument();
    });

    // Close drawer -> bottom navbar returns
    fireEvent.click(screen.getByRole('button', { name: /Close navigation menu/i }));

    expect(
      await screen.findByRole('navigation', { name: /Mobile Quick Navigation/i }),
    ).toBeInTheDocument();
    expect(openDrawer()).not.toBeInTheDocument();
  });

  it('shows Employee Attendance (/attendance/employees) instead of Own Attendance for Super Admin only', () => {
    mockPathname = '/attendance/employees';
    vi.mocked(authProvider.useAuth).mockReturnValue({
      user: {
        userId: 'u-admin',
        name: 'BisTech Admin',
        email: 'admin@bistech.io',
        roles: ['super_admin'],
        permissions: {
          'dashboard.read': 'org',
          'feedback.read': 'org',
          'attendance.read': 'org',
          'task.read': 'org',
        },
      },
      activeRole: 'super_admin',
    } as unknown as ReturnType<typeof authProvider.useAuth>);

    render(<Sidebar />);

    const mobileNav = screen.getByRole('navigation', { name: /Mobile Quick Navigation/i });
    const links = Array.from(mobileNav.querySelectorAll('a'));
    expect(links[0]).toHaveAttribute('href', '/dashboard');
    expect(links[1]).toHaveAttribute('href', '/board');
    expect(links[2]).toHaveAttribute('href', '/tasks');
    expect(links[3]).toHaveAttribute('href', '/remote-workspace');
    expect(links[4]).toHaveAttribute('href', '/attendance/employees');
    expect(links[4]).toHaveAttribute('aria-label', 'Employee Attendance');
    expect(links[4]).toHaveAttribute('aria-current', 'page');
  });

  it('highlights Remote Workspace tab in mobile bottom nav when on /remote-workspace', () => {
    mockPathname = '/remote-workspace';
    render(<Sidebar />);

    const mobileNav = screen.getByRole('navigation', { name: /Mobile Quick Navigation/i });
    const rwLink = within(mobileNav).getByRole('link', { name: /Remote Workspace/i });
    expect(rwLink).toHaveAttribute('href', '/remote-workspace');
    expect(rwLink).toHaveAttribute('aria-current', 'page');
  });

  it('keeps Own Attendance (/attendance) for non-Super-Admin roles like HR Manager', () => {
    mockPathname = '/attendance';
    vi.mocked(authProvider.useAuth).mockReturnValue({
      user: {
        userId: 'u-hr',
        name: 'Nadia Rahman',
        email: 'hr@bistech.io',
        roles: ['hr_manager'],
        permissions: {
          'dashboard.read': 'org',
          'feedback.read': 'org',
          'attendance.self': 'own',
          'attendance.read': 'org',
          'task.read': 'org',
        },
      },
      activeRole: 'hr_manager',
    } as unknown as ReturnType<typeof authProvider.useAuth>);

    render(<Sidebar />);

    const mobileNav = screen.getByRole('navigation', { name: /Mobile Quick Navigation/i });
    const links = Array.from(mobileNav.querySelectorAll('a'));
    expect(links[0]).toHaveAttribute('href', '/dashboard');
    expect(links[3]).toHaveAttribute('href', '/remote-workspace');
    expect(links[4]).toHaveAttribute('href', '/attendance');
    expect(links[4]).toHaveAttribute('aria-label', 'Own Attendance');
    expect(links[4]).toHaveAttribute('aria-current', 'page');
  });

  it('hides the FloatingFeedbackButton on mobile viewports and shows it on desktop (md+)', () => {
    render(<FloatingFeedbackButton />);

    const feedbackLink = screen.getByRole('link', {
      name: /Share your thoughts about BisTech EMS/i,
    });
    expect(feedbackLink.className).toContain('hidden');
    expect(feedbackLink.className).toContain('md:inline-flex');
  });

  it('opens a confirmation modal on Sign Out and only calls signOut after confirmation', async () => {
    render(<Sidebar />);

    // Open mobile drawer and click Sign Out inside it
    fireEvent.click(screen.getByRole('button', { name: /Open full navigation menu/i }));
    const drawer = await screen.findByLabelText(/Mobile Navigation Drawer/i);
    fireEvent.click(within(drawer).getByRole('button', { name: /Sign Out/i }));

    // Confirmation dialog opens; signOut has NOT been called yet
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(/Sign out of BisTech EMS\?/i);
    expect(mockSignOut).not.toHaveBeenCalled();

    // Cancel closes dialog without signing out
    fireEvent.click(within(dialog).getByRole('button', { name: /^Cancel$/i }));
    await waitFor(
      () => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
      },
      { timeout: 2500 },
    );
    expect(mockSignOut).not.toHaveBeenCalled();

    // Re-open and confirm -> signOut is called
    fireEvent.click(within(drawer).getByRole('button', { name: /Sign Out/i }));
    const confirmDialog = await screen.findByRole('dialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /^Sign Out$/i }));
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it('shows the icons every role has before the role loads, and placeholders only for the others', () => {
    vi.mocked(authProvider.useAuth).mockReturnValue({
      user: null,
      activeRole: null,
      isLoading: true,
    } as unknown as ReturnType<typeof authProvider.useAuth>);

    const { rerender } = render(<Sidebar />);
    const before = document.querySelector('.liquid-dock-nav')!.className;

    const mobileNav = screen.getByRole('navigation', { name: /Mobile Quick Navigation/i });
    expect(mobileNav).toBeInTheDocument();
    const hrefs = () =>
      Array.from(mobileNav.querySelectorAll('a')).map((link) => link.getAttribute('href'));
    expect(hrefs()).toEqual(['/dashboard', '/board', '/tasks', '/remote-workspace', '/account/profile']);
    expect(within(mobileNav).getByRole('link', { name: /Public Board/i })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(within(mobileNav).queryByRole('button')).not.toBeInTheDocument();
    // Attendance, and the menu button that CSS only shows when this browser had it last time.
    expect(mobileNav.querySelectorAll('.liquid-dock-placeholder')).toHaveLength(2);
    expect(mobileNav.querySelectorAll('.liquid-dock-menu-room')).toHaveLength(1);

    vi.mocked(authProvider.useAuth).mockReturnValue({
      user: { userId: 'u-emp', name: 'Saad', roles: ['employee'], permissions: {} },
      activeRole: 'employee',
      isLoading: false,
    } as unknown as ReturnType<typeof authProvider.useAuth>);
    rerender(<Sidebar />);
    expect(mobileNav.querySelectorAll('.liquid-dock-placeholder')).toHaveLength(0);
    expect(mobileNav.querySelectorAll('button, a')).toHaveLength(6);
    expect(document.querySelector('.liquid-dock-nav')!.className).toBe(before);
  });

  it('remembers whether the menu button was shown, so its room is kept on the next load', () => {
    const saved = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
      removeItem: (key: string) => saved.delete(key),
    });
    const { unmount } = render(<Sidebar />);
    expect(saved.get('bistech_ems_dock_menu')).toBe('1');
    unmount();

    vi.mocked(authProvider.useAuth).mockReturnValue({
      user: { userId: 'u-emp', name: 'Test Employee', roles: ['employee'], permissions: {} },
      activeRole: 'employee',
      isLoading: false,
    } as unknown as ReturnType<typeof authProvider.useAuth>);
    render(<Sidebar />);
    expect(saved.has('bistech_ems_dock_menu')).toBe(false);
    vi.unstubAllGlobals();
  });

  it('immediately highlights a clicked icon before pathname finishes updating', () => {
    mockPathname = '/board';
    render(<Sidebar />);

    const mobileNav = screen.getByRole('navigation', { name: /Mobile Quick Navigation/i });
    const tasksLink = within(mobileNav).getByRole('link', { name: /^Task Board$/i });
    const boardLink = within(mobileNav).getByRole('link', { name: /Public Board/i });

    expect(boardLink).toHaveAttribute('aria-current', 'page');
    expect(tasksLink).not.toHaveAttribute('aria-current', 'page');

    // Tap Tasks while pathname is still '/board' -> Tasks immediately becomes active
    fireEvent.click(tasksLink);

    expect(tasksLink).toHaveAttribute('aria-current', 'page');
    expect(boardLink).not.toHaveAttribute('aria-current', 'page');
  });

  it('overlays desktop sidebar on top of content on hover without shrinking page, and docks when pinned', async () => {
    render(<Sidebar />);

    const spacer = screen.getByTestId('desktop-sidebar-spacer');
    const aside = screen.getByLabelText(/^Sidebar$/i);

    // Initially collapsed and unpinned
    expect(spacer).toHaveAttribute('data-pinned', 'false');
    expect(aside).toHaveAttribute('data-expanded', 'false');
    expect(aside).toHaveAttribute('data-overlay', 'false');

    // Hovering expands the floating panel in overlay mode while keeping layout spacer unpinned
    fireEvent.mouseEnter(aside);
    expect(aside).toHaveAttribute('data-expanded', 'true');
    expect(aside).toHaveAttribute('data-overlay', 'true');
    expect(spacer).toHaveAttribute('data-pinned', 'false');

    // Clicking Pin locks the sidebar open and switches layout spacer to pinned (docked) mode
    const pinButton = await within(aside).findByRole('button', {
      name: /Pin sidebar open/i,
    });
    fireEvent.click(pinButton);
    expect(spacer).toHaveAttribute('data-pinned', 'true');
    expect(aside).toHaveAttribute('data-expanded', 'true');
    expect(aside).toHaveAttribute('data-overlay', 'false');

    // Moving mouse away while pinned keeps sidebar expanded and docked
    fireEvent.mouseLeave(aside);
    expect(spacer).toHaveAttribute('data-pinned', 'true');
    expect(aside).toHaveAttribute('data-expanded', 'true');

    // Unpinning returns to collapsed unpinned layout
    const unpinButton = within(aside).getByRole('button', { name: /Unpin sidebar/i });
    fireEvent.click(unpinButton);
    expect(spacer).toHaveAttribute('data-pinned', 'false');
    expect(aside).toHaveAttribute('data-expanded', 'false');
  });
});
