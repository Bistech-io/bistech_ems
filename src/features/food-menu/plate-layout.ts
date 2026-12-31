import { findDish, type FoodCategory } from './dishes';
import { PHONE_SLOTS, WIDE_SLOTS, type PlateSlot } from './plate-slots';
import type { FoodMenuItem } from './types';

/** How big a dish may be drawn. Glasses are the smallest, so plates get the room. */
const CATEGORY_RANK: Record<FoodCategory, number> = {
  rice: 5,
  beef: 4,
  chicken: 4,
  fish: 4,
  egg: 3,
  dal: 3,
  vaji: 3,
  vorta: 2,
  salad: 3,
  drink: 1,
};

function getRank(item: FoodMenuItem): number {
  if (item.isMain) return 10;
  if (item.dish === 'lebu') return 0;
  const dish = findDish(item.dish);
  return dish ? CATEGORY_RANK[dish.category] : 0;
}

const MAX_STEAMING = 2;

export interface PlacedDish {
  item: FoodMenuItem;
  phone: PlateSlot;
  wide: PlateSlot;
  hasSteam: boolean;
}

/** Gives every dish a place on the card. The main dish and the rice get the biggest places. */
export function placeDishes(items: FoodMenuItem[]): PlacedDish[] {
  const phone = PHONE_SLOTS[items.length - 1];
  const wide = WIDE_SLOTS[items.length - 1];
  let steaming = 0;

  return [...items]
    .sort((a, b) => getRank(b) - getRank(a))
    .map((item, index) => {
      const hasSteam = Boolean(findDish(item.dish)?.hot) && steaming < MAX_STEAMING;
      if (hasSteam) steaming += 1;
      return { item, phone: phone[index], wide: wide[index], hasSteam };
    });
}
