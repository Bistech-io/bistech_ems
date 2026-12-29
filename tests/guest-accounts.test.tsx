import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AuthMeData } from '@ems/contracts';
import { GuestViewBanner } from '@/components/layout/guest-view-banner';
import { getFilteredNavigation } from '@/config/navigation';
import * as accessControlApi from '@/features/admin/access-control/api';
import { AccessControlDashboard } from '@/features/admin/access-control/components/access-control-dashboard';
import { PERMISSION_CATALOG } from '@/features/admin/access-control/types';
import * as leadershipApi from '@/features/admin/leadership/api';
import { ApiError } from '@/lib/api/errors';
import {
  authMeToUserContext,
  isCustomRoleName,
  resolvePermissionsForRoles,
} from '@/lib/auth/permissions';
import { AuthProvider } from '@/providers/auth-provider';

vi.mock('next/navigation', () => ({
  usePathname: () => '/admin/access-control',
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

vi.mock('@/features/admin/access-control/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/admin/access-control/api')>()),
  fetchAccessControlRoles: vi.fn(),
  fetchPermissionCatalog: vi.fn(),
  createGuestAccount: vi.fn(),
  deleteGuestAccount: vi.fn(),
}));

vi.mock('@/features/admin/leadership/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/admin/leadership/api')>()),
  fetchOrgUsers: vi.fn(),
}));

function buildSession(role: string): AuthMeData {
  return {
    user: {
      id: '11111111-1111-4111-8111-111111111111',
      username: role,
      email: `${role}@example.com`,
      name: `Test ${role}`,
      accountStatus: 'active',
    },
    employeeId: null,
    roles: [role],
    permissions:
      role === 'guest' ? { 'employee.read': 'org' } : resolvePermissionsForRoles([role]),
    csrfToken: 'csrf',
  };
}

const GUEST = {
  id: 'guest-1',
  username: 'visitor',
  email: 'visitor@example.com',
  displayName: 'Visiting Auditor',
  accountStatus: 'active',
  roles: ['guest'],
};

function renderDashboard(role = 'super_admin') {
  return render(
    <AuthProvider initialSession={buildSession(role)}>
      <AccessControlDashboard />
    </AuthProvider>,
  );
}

describe('guest accounts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(accessControlApi.fetchPermissionCatalog).mockResolvedValue(PERMISSION_CATALOG);
    vi.mocked(accessControlApi.fetchAccessControlRoles).mockResolvedValue(
      ['super_admin', 'guest'].map((name) => ({
        id: name,
        name,
        displayName: name === 'guest' ? 'Guest Role Card' : 'Super Admin',
        description: name,
        isSystem: true,
        userCount: 1,
        permissions: [],
      })),
    );
    vi.mocked(leadershipApi.fetchOrgUsers).mockImplementation(async (params) =>
      params?.role === 'guest' ? [GUEST] : [],
    );
  });

  it('shows guests the same navigation as a Super Admin', () => {
    const guest = authMeToUserContext(buildSession('guest'));
    const admin = authMeToUserContext(buildSession('super_admin'));
    const ids = (user: typeof guest) =>
      getFilteredNavigation(user).flatMap((group) => group.items.map((item) => item.id));

    expect(ids(guest)).toEqual(ids(admin));
    expect(guest.roleTitle).toBe('Guest');
    expect(isCustomRoleName('guest')).toBe(false);
  });

  it('shows the view-only banner to guests only', () => {
    const { unmount } = render(
      <AuthProvider initialSession={buildSession('guest')}>
        <GuestViewBanner />
      </AuthProvider>,
    );
    expect(screen.getByRole('note')).toHaveTextContent(/cannot make changes/i);
    unmount();

    render(
      <AuthProvider initialSession={buildSession('super_admin')}>
        <GuestViewBanner />
      </AuthProvider>,
    );
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('lets an admin create a guest', async () => {
    const user = userEvent.setup();
    vi.mocked(accessControlApi.createGuestAccount).mockResolvedValue({
      ...GUEST,
      id: 'guest-2',
      username: 'client.demo',
      displayName: 'Client Demo',
    });
    renderDashboard();

    await screen.findByText('Visiting Auditor');
    await screen.findByText('Super Admin');
    expect(screen.queryByText('Guest Role Card')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Create Guest' }));
    const dialog = await screen.findByRole('dialog', { name: 'Create guest account' });
    await user.type(within(dialog).getByLabelText('Name'), 'Client Demo');
    await user.type(within(dialog).getByLabelText('Username'), 'Client.Demo');
    await user.type(within(dialog).getByLabelText('Email'), 'client@example.com');
    await user.type(within(dialog).getByLabelText('Password'), 'long-enough-1');
    await user.click(within(dialog).getByRole('button', { name: 'Create Guest' }));

    expect(await screen.findByText('Client Demo')).toBeInTheDocument();
    expect(accessControlApi.createGuestAccount).toHaveBeenCalledWith({
      displayName: 'Client Demo',
      username: 'client.demo',
      email: 'client@example.com',
      password: 'long-enough-1',
    });
  });

  it('asks before deleting, then removes the guest', async () => {
    const user = userEvent.setup();
    vi.mocked(accessControlApi.deleteGuestAccount).mockResolvedValue();
    renderDashboard();

    await user.click(await screen.findByRole('button', { name: 'Delete guest Visiting Auditor' }));
    expect(accessControlApi.deleteGuestAccount).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Confirm Delete' }));
    await waitFor(() => expect(screen.queryByText('Visiting Auditor')).not.toBeInTheDocument());
    expect(accessControlApi.deleteGuestAccount).toHaveBeenCalledWith('guest-1');
  });

  it('shows a guest the section but surfaces the server refusal', async () => {
    const user = userEvent.setup();
    vi.mocked(accessControlApi.deleteGuestAccount).mockRejectedValue(
      new ApiError('FORBIDDEN', 403, [], 'r1', 'Guest accounts are view-only and cannot make changes'),
    );
    renderDashboard('guest');

    await user.click(await screen.findByRole('button', { name: 'Delete guest Visiting Auditor' }));
    await user.click(screen.getByRole('button', { name: 'Confirm Delete' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/view-only/i);
    expect(screen.getByText('Visiting Auditor')).toBeInTheDocument();
  });
});
