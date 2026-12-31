export type GenderSet = 'male' | 'female';

export type HairStyle =
  | 'small'
  | 'medium'
  | 'big'
  | 'female_long'
  | 'female_bun';

export type HairColor = 'black' | 'dark_brown' | 'brown' | 'grey';

export type HeadCovering =
  | 'none'
  | 'tupi'
  | 'cap'
  | 'hijab'
  | 'orna';

export type DressStyle =
  | 'shirt'
  | 'tshirt'
  | 'panjabi'
  | 'kameez'
  | 'kurti'
  | 'abaya';

export type DressColor =
  | 'white'
  | 'sky'
  | 'navy'
  | 'maroon'
  | 'green'
  | 'mustard'
  | 'grey'
  | 'black';

export type DeskItem =
  | 'plant'
  | 'rubiks_cube'
  | 'toy_car'
  | 'coffee_mug'
  | 'table_lamp'
  | 'pen_pot'
  | 'clock'
  | 'calendar'
  | 'notebook_stack'
  | 'water_bottle';

export const MAX_DESK_ITEMS = 4;

export type AvatarPreference = {
  genderSet: GenderSet;
  hairStyle: HairStyle;
  hairColor: HairColor;
  headCovering: HeadCovering;
  dressStyle: DressStyle;
  dressColor: DressColor;
  deskItems: DeskItem[];
};

export type VisualState =
  | 'active'
  | 'brb'
  | 'in_call'
  | 'prayer'
  | 'lunch'
  | 'meeting'
  | 'dnd'
  | 'sleeping';

export type SeatedVisualState =
  | 'active'
  | 'in_call'
  | 'meeting'
  | 'dnd'
  | 'sleeping';

export type SignKind = 'brb' | 'prayer' | 'lunch' | 'dnd';

export type LaptopMode = 'open' | 'closed' | 'dimmed' | 'video';

export interface ColorSwatch<TKey extends string> {
  key: TKey;
  label: string;
  hex: string;
}

export interface GenderOptionLists {
  hairStyle: readonly HairStyle[];
  headCovering: readonly HeadCovering[];
  dressStyle: readonly DressStyle[];
}

export const OPTIONS_BY_GENDER: Record<GenderSet, GenderOptionLists> = {
  male: {
    hairStyle: ['small', 'medium', 'big'],
    headCovering: ['none', 'tupi', 'cap'],
    dressStyle: ['shirt', 'tshirt', 'panjabi'],
  },
  female: {
    hairStyle: ['female_long', 'female_bun'],
    headCovering: ['none', 'hijab', 'orna'],
    dressStyle: ['kameez', 'kurti', 'abaya'],
  },
};

export const DESK_ITEMS: readonly DeskItem[] = [
  'plant',
  'coffee_mug',
  'table_lamp',
  'pen_pot',
  'clock',
  'calendar',
  'notebook_stack',
  'water_bottle',
  'rubiks_cube',
  'toy_car',
];

export const HAIR_COLORS: readonly ColorSwatch<HairColor>[] = [
  { key: 'black', label: 'Soft black', hex: '#262428' },
  { key: 'dark_brown', label: 'Warm espresso', hex: '#463125' },
  { key: 'brown', label: 'Chestnut', hex: '#775239' },
  { key: 'grey', label: 'Silver grey', hex: '#8e9094' },
];

export const DRESS_COLORS: readonly ColorSwatch<DressColor>[] = [
  { key: 'white', label: 'Warm cream', hex: '#f1ede2' },
  { key: 'sky', label: 'Soft sky', hex: '#8dbcd8' },
  { key: 'navy', label: 'Slate navy', hex: '#394f73' },
  { key: 'maroon', label: 'Terracotta wine', hex: '#8c3b46' },
  { key: 'green', label: 'Sage emerald', hex: '#458361' },
  { key: 'mustard', label: 'Honey ochre', hex: '#d3a349' },
  { key: 'grey', label: 'Pebble grey', hex: '#8b9198' },
  { key: 'black', label: 'Charcoal', hex: '#35383d' },
];

export const LABELS: Record<
  | GenderSet
  | HairStyle
  | HairColor
  | HeadCovering
  | DressStyle
  | DressColor
  | DeskItem
  | VisualState,
  string
> = {
  // Gender sets
  male: 'Male',
  female: 'Female',

  // Hair styles
  small: 'Small',
  medium: 'Medium',
  big: 'Big',
  female_long: 'Long',
  female_bun: 'Bun',

  // Hair colours
  black: 'Soft black',
  dark_brown: 'Warm espresso',
  brown: 'Chestnut',
  grey: 'Silver grey',

  // Head coverings
  none: 'None',
  tupi: 'Tupi',
  cap: 'Cap',
  hijab: 'Hijab',
  orna: 'Orna',

  // Dress styles
  shirt: 'Shirt',
  tshirt: 'T-shirt',
  panjabi: 'Panjabi',
  kameez: 'Kameez',
  kurti: 'Kurti',
  abaya: 'Abaya',

  // Dress colours
  white: 'Warm cream',
  sky: 'Soft sky',
  navy: 'Slate navy',
  maroon: 'Terracotta wine',
  green: 'Sage emerald',
  mustard: 'Honey ochre',

  // Desk items
  plant: 'Potted plant',
  coffee_mug: 'Coffee mug',
  table_lamp: 'Desk lamp',
  pen_pot: 'Pen pot',
  clock: 'Desk clock',
  calendar: 'Calendar',
  notebook_stack: 'Pile of notebooks',
  water_bottle: 'Water bottle',
  rubiks_cube: "Rubik's cube",
  toy_car: 'Toy car',

  // Visual states
  active: 'Active',
  brb: 'Be right back',
  in_call: 'In a call',
  prayer: 'On prayer break',
  lunch: 'Lunch',
  meeting: 'In a meeting',
  dnd: 'Do not disturb',
  sleeping: 'Sleeping',
};
