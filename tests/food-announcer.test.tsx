import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as accessControlApi from '@/features/admin/access-control/api';
import { FoodAnnouncerSection } from '@/features/admin/access-control/components/food-announcer-section';
import * as leadershipApi from '@/features/admin/leadership/api';
import * as boardApi from '@/features/board/api';
import { BoardDashboard } from '@/features/board/components/board-dashboard';
import { getFoodExpiryIso, type BoardPostItem } from '@/features/board/types';
import { isCustomRoleName, resolvePrimaryRole } from '@/lib/auth/permissions';
import * as authProvider from '@/providers/auth-provider';
import '@/features/board/components/create-board-post-modal';

vi.mock('@/features/admin/access-control/api', () => ({
  assignFoodAnnouncer: vi.fn(),
  deactivateFoodAnnouncer: vi.fn(),
}));
vi.mock('@/features/admin/leadership/api', () => ({ fetchOrgUsers: vi.fn() }));
vi.mock('@/features/board/api', () => ({
  fetchBoardPosts: vi.fn(),
  fetchBoardComments: vi.fn(),
  createBoardPost: vi.fn(),
  createBoardComment: vi.fn(),
}));
vi.mock('@/providers/auth-provider', () => ({ useAuth: vi.fn() }));

function orgUser(id: string, displayName: string, withEmployee = true) {
  return {
    id,
    username: id,
    email: `${id}@example.com`,
    displayName,
    accountStatus: 'active',
    roles: ['employee'],
    employee: withEmployee
      ? { id: `e-${id}`, employeeCode: `BST-${id}`, employmentStatus: 'active' as const }
      : null,
  };
}

function foodPost(id: string, subject: string, servingDate: string): BoardPostItem {
  const createdAt = new Date();
  return {
    id,
    organizationId: 'org-1',
    isNotice: true,
    kind: 'suggestion',
    category: 'food',
    subject,
    body: 'Rice, chicken curry and dal',
    status: 'open',
    resolutionNote: null,
    pinExpiresAt: getFoodExpiryIso(servingDate),
    commentCount: 0,
    submitter: { id: 'nadia', displayName: 'Nadia Rahman', email: 'nadia@example.com' },
    handler: null,
    handledAt: null,
    createdAt: createdAt.toISOString(),
    updatedAt: createdAt.toISOString(),
  };
}

function signIn(roles: string[]) {
  vi.mocked(authProvider.useAuth).mockReturnValue({
    user: { userId: 'nadia', roles, permissions: {} },
    activeRole: 'employee',
  } as unknown as ReturnType<typeof authProvider.useAuth>);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(boardApi.fetchBoardComments).mockResolvedValue([]);
});

describe('Food Announcer section', () => {
  it('assigns an employee from the dropdown, then deactivates the role', async () => {
    const user = userEvent.setup();
    const nadia = orgUser('nadia', 'Nadia Rahman');
    vi.mocked(leadershipApi.fetchOrgUsers).mockImplementation(async (params) =>
      params?.role ? [] : [nadia, orgUser('svc', 'No Employee Record', false)],
    );
    vi.mocked(accessControlApi.assignFoodAnnouncer).mockResolvedValue(nadia);
    vi.mocked(accessControlApi.deactivateFoodAnnouncer).mockResolvedValue();
    render(<FoodAnnouncerSection />);

    await screen.findByText(/role is inactive/i);
    await user.click(screen.getByRole('button', { name: 'Assign Role' }));
    const dropdown = screen.getByLabelText("Employee's name");
    expect(within(dropdown).queryByText(/No Employee Record/)).not.toBeInTheDocument();
    await user.selectOptions(dropdown, 'nadia');
    await user.click(screen.getByRole('button', { name: 'Assign' }));
    expect(accessControlApi.assignFoodAnnouncer).toHaveBeenCalledWith('nadia');

    await user.click(
      await screen.findByRole('button', { name: 'Deactivate Food Announcer role for Nadia Rahman' }),
    );
    expect(accessControlApi.deactivateFoodAnnouncer).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Confirm Deactivate' }));
    await waitFor(() => expect(screen.getByText(/role is inactive/i)).toBeInTheDocument());
    expect(accessControlApi.deactivateFoodAnnouncer).toHaveBeenCalledWith('nadia');
  });
});

describe('food announcements on the board', () => {
  it('drops an announcement once its date is over, and hides the button from others', async () => {
    const midnight = new Date();
    midnight.setHours(0, 0, 0, 0);
    vi.mocked(boardApi.fetchBoardPosts).mockResolvedValue([
      foodPost('today', 'Lunch today', '2099-05-20'),
      { ...foodPost('yesterday', 'Lunch yesterday', ''), pinExpiresAt: midnight.toISOString() },
    ]);
    signIn(['employee']);
    render(<BoardDashboard />);

    expect((await screen.findByText('Lunch today')).closest('.board-food-paper')).not.toBeNull();
    expect(screen.getByText(/20\/05\/2099/)).toBeInTheDocument();
    expect(screen.queryByText('Lunch yesterday')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Announce Food' })).not.toBeInTheDocument();
  });

  it('lets the assigned employee announce food from the button left of Remote Workspace', async () => {
    const user = userEvent.setup();
    vi.mocked(boardApi.fetchBoardPosts).mockResolvedValue([]);
    vi.mocked(boardApi.createBoardPost).mockResolvedValue(
      foodPost('new', "Today's Lunch", '2099-05-20'),
    );
    signIn(['employee', 'food_announcer']);
    render(<BoardDashboard />);

    const button = await screen.findByRole('button', { name: 'Announce Food' });
    expect(button.nextElementSibling).toHaveTextContent('Remote Workspace');
    await user.click(button);
    const dialog = await screen.findByRole('dialog', { name: 'Announce food on the board' });
    expect(within(dialog).queryByLabelText('Category')).not.toBeInTheDocument();
    const date = within(dialog).getByLabelText(/^Date/);
    const now = new Date();
    const today = [now.getDate(), now.getMonth() + 1, now.getFullYear()]
      .map((n) => String(n).padStart(2, '0'))
      .join('/');
    expect(date).toHaveValue(today);
    fireEvent.change(date, { target: { value: '20/05/2099' } });
    await user.type(within(dialog).getByLabelText(/Menu Title/), 'Dal');
    await user.type(within(dialog).getByLabelText(/Food Items/), 'egg');
    await user.click(within(dialog).getByRole('button', { name: 'Announce' }));

    expect(await screen.findByText('Food Menu')).toBeInTheDocument();
    expect(boardApi.createBoardPost).toHaveBeenCalledWith({
      isNotice: true,
      kind: 'suggestion',
      category: 'food',
      subject: 'Dal',
      body: 'egg',
      pinExpiresAt: new Date(2099, 4, 21).toISOString(),
    });
  });

  it('never treats the role as a primary or custom role', () => {
    expect(resolvePrimaryRole(['food_announcer', 'employee'])).toBe('employee');
    expect(isCustomRoleName('food_announcer')).toBe(false);
  });
});
