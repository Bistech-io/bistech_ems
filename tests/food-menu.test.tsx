import { readdirSync } from 'node:fs';
import path from 'node:path';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as boardApi from '@/features/board/api';
import { BoardDashboard } from '@/features/board/components/board-dashboard';
import type { BoardPostItem } from '@/features/board/types';
import * as foodMenuApi from '@/features/food-menu/api';
import { FoodMenuCard } from '@/features/food-menu/components/food-menu-card';
import { FOOD_DISHES, type FoodDishCode } from '@/features/food-menu/dishes';
import {
  formatMenuDate,
  getMenuTitle,
  groupMenuItems,
} from '@/features/food-menu/menu-text';
import { placeDishes } from '@/features/food-menu/plate-layout';
import { PHONE_HEIGHTS, PHONE_SLOTS, WIDE_SLOTS } from '@/features/food-menu/plate-slots';
import { MAX_MENU_ITEMS, type FoodMenu, type FoodMenuItem } from '@/features/food-menu/types';
import { ApiError } from '@/lib/api/errors';
import * as authProvider from '@/providers/auth-provider';
// The page loads this on demand. Loading it here keeps the tests independent of machine speed.
import '@/features/food-menu/components/food-menu-composer';

vi.mock('@/features/board/api', () => ({
  fetchBoardPosts: vi.fn(),
  fetchBoardComments: vi.fn(),
  createBoardPost: vi.fn(),
  createBoardComment: vi.fn(),
}));
vi.mock('@/features/food-menu/api', () => ({
  fetchFoodMenus: vi.fn(),
  createFoodMenu: vi.fn(),
  updateFoodMenu: vi.fn(),
  deleteFoodMenu: vi.fn(),
}));
vi.mock('@/providers/auth-provider', () => ({ useAuth: vi.fn() }));

const TODAY = '2026-12-31';

function item(dish: FoodDishCode, extra: Partial<FoodMenuItem> = {}): FoodMenuItem {
  return { dish, customName: null, isMain: false, ...extra };
}

function menu(id: string, servingDate: string, items: FoodMenuItem[]): FoodMenu {
  return { id, servingDate, announcer: { id: 'nadia', displayName: 'Nadia Rahman' }, items };
}

const LUNCH = menu('m1', TODAY, [
  item('plain-rice'),
  item('goru-vuna', { isMain: true }),
  item('dal'),
]);
const TOMORROW = menu('m2', '2027-01-01', [item('khichuri')]);

const NOTICE: BoardPostItem = {
  id: 'notice-1',
  organizationId: 'org-1',
  isNotice: true,
  kind: 'suggestion',
  category: 'general',
  subject: 'Office closes at five',
  body: 'Please check out before leaving.',
  status: 'open',
  resolutionNote: null,
  pinExpiresAt: null,
  commentCount: 0,
  submitter: { id: 'u-admin', displayName: 'BisTech Admin', email: 'admin@example.com' },
  handler: null,
  handledAt: null,
  createdAt: '2026-12-31T04:00:00Z',
  updatedAt: '2026-12-31T04:00:00Z',
};

function renderBoard(roles: string[], menus: FoodMenu[]) {
  vi.mocked(foodMenuApi.fetchFoodMenus).mockResolvedValue({ today: TODAY, menus });
  vi.mocked(authProvider.useAuth).mockReturnValue({
    user: { userId: 'nadia', roles, permissions: {} },
    activeRole: roles[0],
  } as unknown as ReturnType<typeof authProvider.useAuth>);
  render(<BoardDashboard />);
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(boardApi.fetchBoardPosts).mockResolvedValue([]);
  vi.mocked(boardApi.fetchBoardComments).mockResolvedValue([]);
});

describe('food menu text', () => {
  it('names the day and the date in Bangla', () => {
    expect(getMenuTitle(TODAY, TODAY)).toBe('আজকের মেনু');
    expect(getMenuTitle('2027-01-01', TODAY)).toBe('কালকের মেনু');
    expect(getMenuTitle('2027-01-03', TODAY)).toBe('রবিবারের মেনু');
    expect(formatMenuDate(TODAY)).toBe('বৃহস্পতিবার, ৩১ ডিসেম্বর');
  });

  it('groups the dishes under short headings and leaves the main dish out', () => {
    const groups = groupMenuItems([
      item('dal'),
      item('goru-vuna', { isMain: true }),
      item('murgi-vuna'),
      item('goru-torkari'),
      item('plain-rice'),
      item('vorta-other', { customName: 'শুঁটকি ভর্তা' }),
      item('water'),
    ]);
    expect(groups).toEqual([
      { heading: 'ভাত ও মাংস', names: ['সাদা ভাত', 'মুরগি ভুনা', 'গরুর তরকারি'] },
      { heading: 'ভর্তা ও ডাল', names: ['শুঁটকি ভর্তা', 'ডাল'] },
      { heading: 'পানীয়', names: ['পানি'] },
    ]);
  });
});

describe('food menu layout', () => {
  it('has a drawing for every dish and no spare ones', () => {
    const files = readdirSync(path.resolve(__dirname, '../src/features/food-menu/art'))
      .filter((file) => file.endsWith('.svg'))
      .map((file) => file.replace('.svg', ''));
    expect(files.sort()).toEqual(
      [...FOOD_DISHES.map((dish) => dish.code), 'tray', 'underline'].sort(),
    );
  });

  it('has a place for every dish of every menu size', () => {
    for (const slots of [PHONE_SLOTS, WIDE_SLOTS]) {
      expect(slots.map((places) => places.length)).toEqual(
        Array.from({ length: MAX_MENU_ITEMS }, (_, index) => index + 1),
      );
    }
    expect(PHONE_HEIGHTS).toHaveLength(MAX_MENU_ITEMS);
  });

  it('gives the main dish the biggest place and lets at most two dishes steam', () => {
    const placed = placeDishes([
      item('water'),
      item('plain-rice'),
      item('dal'),
      item('mach-vuna'),
      item('alu-vorta', { isMain: true }),
    ]);
    expect(placed.map(({ item: { dish } }) => dish)).toEqual([
      'alu-vorta',
      'plain-rice',
      'mach-vuna',
      'dal',
      'water',
    ]);
    expect(placed.filter((dish) => dish.hasSteam)).toHaveLength(2);
  });

  it('shows the main dish once, and every other dish in the list', () => {
    render(<FoodMenuCard menu={LUNCH} today={TODAY} />);
    const card = screen.getByRole('article', { name: 'আজকের মেনু' });
    expect(within(card).getAllByText('গরু ভুনা')).toHaveLength(1);
    expect(within(card).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'সাদা ভাত',
      'ডাল',
    ]);
  });
});

describe('food menu on the board', () => {
  it('pins today and the next day after the notices, and later days under the Food tab', async () => {
    const user = userEvent.setup();
    vi.mocked(boardApi.fetchBoardPosts).mockResolvedValue([NOTICE]);
    renderBoard(['employee'], [LUNCH, TOMORROW, menu('m3', '2027-01-03', [item('polao')])]);

    const today = await screen.findByRole('article', { name: 'আজকের মেনু' });
    const tomorrow = screen.getByRole('article', { name: 'কালকের মেনু' });
    const notice = (await screen.findByText(NOTICE.subject)).closest('article')!;
    // One grid: the notice first, then the menus in the order of their days
    const grid = notice.parentElement!;
    const places = [notice, today, tomorrow].map((card) =>
      [...grid.children].findIndex((child) => child.contains(card)),
    );
    expect(places).toEqual([0, 1, 2]);
    expect(screen.queryByRole('article', { name: 'রবিবারের মেনু' })).not.toBeInTheDocument();

    expect(screen.queryByRole('button', { name: 'Announce Food' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit food menu' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove food menu' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Food (3)' }));
    expect(await screen.findByRole('article', { name: 'রবিবারের মেনু' })).toBeInTheDocument();
  });

  it('sits on the cork board and follows the tabs and the search', async () => {
    const user = userEvent.setup();
    renderBoard(['employee'], [LUNCH]);
    const card = await screen.findByRole('article', { name: 'আজকের মেনু' });
    expect(card.closest('.board-cork-surface')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'All (1)' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Notices (0)' }));
    expect(screen.queryByRole('article', { name: 'আজকের মেনু' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Food (1)' }));
    expect(await screen.findByRole('article', { name: 'আজকের মেনু' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Search board'), 'গরু');
    expect(screen.getByRole('article', { name: 'আজকের মেনু' })).toBeInTheDocument();
    await user.type(screen.getByLabelText('Search board'), ' নেই');
    expect(screen.queryByRole('article', { name: 'আজকের মেনু' })).not.toBeInTheDocument();
  });

  it('shows no card when the server has no food menus', async () => {
    renderBoard(['employee'], []);
    vi.mocked(foodMenuApi.fetchFoodMenus).mockRejectedValue(new Error('Not found'));
    expect(await screen.findByText('The Board is Clear!')).toBeInTheDocument();
    expect(screen.queryByRole('article', { name: 'আজকের মেনু' })).not.toBeInTheDocument();
  });

  it('lets the announcer pick dishes, a main dish and a typed name', async () => {
    const user = userEvent.setup();
    const saved = menu('new', '2027-01-02', [item('polao')]);
    vi.mocked(foodMenuApi.createFoodMenu).mockResolvedValue(saved);
    renderBoard(['employee', 'food_announcer'], []);

    const button = await screen.findByRole('button', { name: 'Announce Food' });
    expect(button.nextElementSibling).toHaveTextContent('Remote Workspace');
    await user.click(button);
    const dialog = await screen.findByRole('dialog', { name: 'Announce the food menu' });
    const announce = within(dialog).getByRole('button', { name: 'Announce' });
    expect(within(dialog).getByLabelText(/^Date/)).toHaveValue('31/12/2026');

    await user.click(announce);
    expect(within(dialog).getByRole('alert')).toHaveTextContent('at least one dish');

    fireEvent.change(within(dialog).getByLabelText(/^Date/), { target: { value: '02/01/2027' } });
    await user.click(within(dialog).getByRole('button', { name: 'মুরগি ফ্রাই' }));
    await user.click(within(dialog).getByRole('button', { name: 'অন্যান্য ভর্তা' }));
    await user.click(within(dialog).getByRole('button', { name: 'পোলাও' }));
    await user.click(within(dialog).getByRole('button', { name: 'কোক' }));
    await user.click(within(dialog).getByRole('button', { name: 'কোক' }));
    await user.selectOptions(within(dialog).getByLabelText(/Main dish/), 'মুরগি ফ্রাই');

    await user.click(announce);
    expect(within(dialog).getByRole('alert')).toHaveTextContent('type the name');
    await user.type(within(dialog).getByLabelText('অন্যান্য ভর্তা: name 1'), 'শুঁটকি ভর্তা');
    vi.mocked(foodMenuApi.fetchFoodMenus).mockResolvedValue({ today: TODAY, menus: [saved] });
    await user.click(announce);

    expect(foodMenuApi.createFoodMenu).toHaveBeenCalledWith('2027-01-02', [
      item('polao'),
      item('vorta-other', { customName: 'শুঁটকি ভর্তা' }),
      item('murgi-fry', { isMain: true }),
    ]);
    expect(await screen.findByRole('article', { name: 'শনিবারের মেনু' })).toBeInTheDocument();
    expect(boardApi.createBoardPost).not.toHaveBeenCalled();
  });

  it('changes a menu with its dishes already picked', async () => {
    const user = userEvent.setup();
    vi.mocked(foodMenuApi.updateFoodMenu).mockResolvedValue(LUNCH);
    renderBoard(['employee', 'food_announcer'], [LUNCH]);

    await user.click(await screen.findByRole('button', { name: 'Edit food menu' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit the food menu' });
    expect(within(dialog).getByLabelText(/^Date/)).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'ডাল' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // Taking the main dish off the menu also clears the choice
    await user.click(within(dialog).getByRole('button', { name: 'গরু ভুনা' }));
    await user.click(within(dialog).getByRole('button', { name: 'Save Menu' }));
    expect(foodMenuApi.updateFoodMenu).toHaveBeenCalledWith('m1', [
      item('plain-rice'),
      item('dal'),
    ]);
    expect(foodMenuApi.createFoodMenu).not.toHaveBeenCalled();
  });

  it('replaces the menu when someone else announced the same date first', async () => {
    const user = userEvent.setup();
    vi.mocked(foodMenuApi.createFoodMenu).mockRejectedValue(new ApiError('CONFLICT', 409));
    vi.mocked(foodMenuApi.updateFoodMenu).mockResolvedValue(LUNCH);
    renderBoard(['employee', 'food_announcer'], []);

    await user.click(await screen.findByRole('button', { name: 'Announce Food' }));
    const dialog = await screen.findByRole('dialog', { name: 'Announce the food menu' });
    await user.click(within(dialog).getByRole('button', { name: 'ডাল' }));
    vi.mocked(foodMenuApi.fetchFoodMenus).mockResolvedValue({ today: TODAY, menus: [LUNCH] });
    await user.click(within(dialog).getByRole('button', { name: 'Announce' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('already has a menu');
    await user.click(await within(dialog).findByRole('button', { name: 'Save Menu' }));
    expect(foodMenuApi.updateFoodMenu).toHaveBeenCalledWith('m1', [item('dal')]);
  });

  it('lets a board manager remove a menu, after confirming, but not change it', async () => {
    const user = userEvent.setup();
    vi.mocked(foodMenuApi.deleteFoodMenu).mockResolvedValue();
    renderBoard(['super_admin'], [LUNCH]);

    await user.click(await screen.findByRole('button', { name: 'Remove food menu' }));
    expect(foodMenuApi.deleteFoodMenu).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Edit food menu' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirm Remove' }));
    expect(foodMenuApi.deleteFoodMenu).toHaveBeenCalledWith('m1');
    await waitFor(() =>
      expect(screen.queryByRole('article', { name: 'আজকের মেনু' })).not.toBeInTheDocument(),
    );
  });
});
