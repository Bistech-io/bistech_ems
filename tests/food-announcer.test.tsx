import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as accessControlApi from '@/features/admin/access-control/api';
import { FoodAnnouncerSection } from '@/features/admin/access-control/components/food-announcer-section';
import * as leadershipApi from '@/features/admin/leadership/api';
import { isCustomRoleName, resolvePrimaryRole } from '@/lib/auth/permissions';

vi.mock('@/features/admin/access-control/api', () => ({
  assignFoodAnnouncer: vi.fn(),
  deactivateFoodAnnouncer: vi.fn(),
}));
vi.mock('@/features/admin/leadership/api', () => ({ fetchOrgUsers: vi.fn() }));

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

beforeEach(() => {
  vi.clearAllMocks();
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

describe('Food Announcer role', () => {
  it('never treats the role as a primary or custom role', () => {
    expect(resolvePrimaryRole(['food_announcer', 'employee'])).toBe('employee');
    expect(isCustomRoleName('food_announcer')).toBe(false);
  });
});
