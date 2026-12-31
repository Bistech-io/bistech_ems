import { findDish, type FoodCategory } from './dishes';
import type { FoodMenuItem } from './types';

const DAY_MS = 86_400_000;

/** Names used in the small headings of the card. All meat shares one word. */
const HEADING_NAMES: Record<FoodCategory, string> = {
  rice: 'ভাত',
  egg: 'ডিম',
  fish: 'মাছ',
  chicken: 'মাংস',
  beef: 'মাংস',
  vorta: 'ভর্তা',
  vaji: 'ভাজি',
  dal: 'ডাল',
  salad: 'সালাদ',
  drink: 'পানীয়',
};

const CARD_GROUPS: ReadonlyArray<readonly FoodCategory[]> = [
  ['rice', 'egg', 'fish', 'chicken', 'beef'],
  ['vorta', 'vaji', 'dal'],
  ['salad'],
  ['drink'],
];

function parseDay(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00Z`);
}

function formatPart(date: Date, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('bn-BD', { ...options, timeZone: 'UTC' }).format(date);
}

function getWeekday(isoDate: string): string {
  return formatPart(parseDay(isoDate), { weekday: 'long' });
}

function getDaysFromToday(servingDate: string, today: string): number {
  return Math.round((parseDay(servingDate).getTime() - parseDay(today).getTime()) / DAY_MS);
}

export function getDishName(item: Pick<FoodMenuItem, 'dish' | 'customName'>): string {
  return item.customName ?? findDish(item.dish)?.name ?? '';
}

/** বৃহস্পতিবার, ৩১ ডিসেম্বর */
export function formatMenuDate(servingDate: string): string {
  const date = parseDay(servingDate);
  const day = formatPart(date, { day: 'numeric' });
  const month = formatPart(date, { month: 'long' });
  return `${getWeekday(servingDate)}, ${day} ${month}`;
}

export function getMenuTitle(servingDate: string, today: string): string {
  const days = getDaysFromToday(servingDate, today);
  if (days === 0) return 'আজকের মেনু';
  if (days === 1) return 'কালকের মেনু';
  return `${getWeekday(servingDate)}ের মেনু`;
}

function joinNames(names: string[]): string {
  if (names.length < 2) return names.join('');
  return `${names.slice(0, -1).join(', ')} ও ${names[names.length - 1]}`;
}

export interface MenuGroup {
  heading: string;
  names: string[];
}

/** The dishes under their headings. The main dish is left out, because the card shows it on its own. */
export function groupMenuItems(items: FoodMenuItem[]): MenuGroup[] {
  return CARD_GROUPS.map((categories) => {
    const members = categories.flatMap((category) =>
      items.filter((item) => !item.isMain && findDish(item.dish)?.category === category),
    );
    const headings = members.map((item) => HEADING_NAMES[findDish(item.dish)!.category]);
    return { heading: joinNames([...new Set(headings)]), names: members.map(getDishName) };
  }).filter((group) => group.names.length > 0);
}

/** Makes long text smaller: 1 up to `fullLength` characters, never below `min`. */
export function getTextScale(text: string, fullLength: number, min: number): number {
  return Math.max(min, Math.min(1, fullLength / text.length));
}
