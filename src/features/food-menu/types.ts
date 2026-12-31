import type { FoodDishCode } from './dishes';

export const MAX_MENU_ITEMS = 12;
export const MAX_CUSTOM_NAME_LENGTH = 40;

export interface FoodMenuItem {
  dish: FoodDishCode;
  /** Typed name of an "other" dish. */
  customName: string | null;
  isMain: boolean;
}

export interface FoodMenu {
  id: string;
  /** YYYY-MM-DD */
  servingDate: string;
  announcer: { id: string; displayName: string };
  items: FoodMenuItem[];
}

export interface FoodMenuList {
  /** Today at the office, as YYYY-MM-DD. */
  today: string;
  /** Today's menu and later ones, earliest first. */
  menus: FoodMenu[];
}
