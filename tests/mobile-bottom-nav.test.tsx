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
  });

  it('renders 5 items in exact order: hamburger, tasks, board, own attendance, profile', () => {
    render(<Sidebar />);

    const mobileNav = screen.getByRole('navigation', { name: /Mobile Quick Navigation/i });
    const controls = Array.from(mobileNav.querySelectorAll('button, a'));
    expect(controls).toHaveLength(5);

    expect(controls[0]).toHaveAttribute('aria-label', 'Open full navigation menu');
    expect(controls[1]).toHaveAttribute('href', '/tasks');
    expect(controls[2]).toHaveAttribute('href', '/board');
    expect(controls[2]).toHaveAttribute('aria-current', 'page');
    expect(controls[3]).toHaveAttribute('href', '/attendance');
    expect(controls[4]).toHaveAttribute('href', '/account/profile');
  });

  it('expands full side navbar and hides bottom bar on hamburger click, then restores bottom bar when closed', async () => {
    render(<Sidebar />);

    const hamburger = screen.getByRole('button', { name: /Open full navigation menu/i });
    fireEvent.click(hamburger);

    // Full mobile side navbar drawer opens
    expect(await screen.findByLabelText(/Mobile Navigation Drawer/i)).toBeInTheDocument();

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
  });

  it('shows Organization Management (/admin/organization) instead of Own Attendance for Super Admin only', () => {
    mockPathname = '/admin/organization';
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
          'org.settings.manage': 'org',
          'task.read': 'org',
        },
      },
      activeRole: 'super_admin',
    } as unknown as ReturnType<typeof authProvider.useAuth>);

    render(<Sidebar />);

    const mobileNav = screen.getByRole('navigation', { name: /Mobile Quick Navigation/i });
    const links = Array.from(mobileNav.querySelectorAll('a'));
    expect(links[0]).toHaveAttribute('href', '/tasks');
    expect(links[2]).toHaveAttribute('href', '/admin/organization');
    expect(links[2]).toHaveAttribute('aria-label', 'Organization Management');
    expect(links[2]).toHaveAttribute('aria-current', 'page');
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
          'org.settings.manage': 'org',
          'task.read': 'org',
        },
      },
      activeRole: 'hr_manager',
    } as unknown as ReturnType<typeof authProvider.useAuth>);

    render(<Sidebar />);

    const mobileNav = screen.getByRole('navigation', { name: /Mobile Quick Navigation/i });
    const links = Array.from(mobileNav.querySelectorAll('a'));
    expect(links[2]).toHaveAttribute('href', '/attendance');
    expect(links[2]).toHaveAttribute('aria-label', 'Own Attendance');
    expect(links[2]).toHaveAttribute('aria-current', 'page');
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
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(mockSignOut).not.toHaveBeenCalled();

    // Re-open and confirm -> signOut is called
    fireEvent.click(within(drawer).getByRole('button', { name: /Sign Out/i }));
    const confirmDialog = await screen.findByRole('dialog');
    fireEvent.click(within(confirmDialog).getByRole('button', { name: /^Sign Out$/i }));
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });
});
