export type FoodCategory =
  | 'rice'
  | 'vorta'
  | 'dal'
  | 'vaji'
  | 'egg'
  | 'fish'
  | 'chicken'
  | 'beef'
  | 'salad'
  | 'drink';

export const FOOD_CATEGORY_LABELS: Record<FoodCategory, string> = {
  rice: 'ভাত',
  vorta: 'ভর্তা',
  dal: 'ডাল',
  vaji: 'ভাজি',
  egg: 'ডিম',
  fish: 'মাছ',
  chicken: 'মুরগি',
  beef: 'গরুর গোশত',
  salad: 'সালাদ',
  drink: 'পানীয়',
};

export const FOOD_CATEGORIES = Object.keys(FOOD_CATEGORY_LABELS) as FoodCategory[];

export interface FoodDish {
  code: string;
  name: string;
  category: FoodCategory;
  /** Served hot, so steam rises from it. */
  hot?: boolean;
}

/** Every dish that can be announced, in menu order. The server knows the same codes. */
export const FOOD_DISHES = [
  { code: 'plain-rice', name: 'সাদা ভাত', category: 'rice', hot: true },
  { code: 'polao', name: 'পোলাও', category: 'rice', hot: true },
  { code: 'khichuri', name: 'খিচুড়ি', category: 'rice', hot: true },
  { code: 'alu-vorta', name: 'আলু ভর্তা', category: 'vorta' },
  { code: 'begun-vorta', name: 'বেগুন ভর্তা', category: 'vorta' },
  { code: 'vorta-other', name: 'অন্যান্য ভর্তা', category: 'vorta' },
  { code: 'dal', name: 'ডাল', category: 'dal', hot: true },
  { code: 'alu-vaji', name: 'আলু ভাজি', category: 'vaji' },
  { code: 'korola-vaji', name: 'করলা ভাজি', category: 'vaji' },
  { code: 'begun-vaji', name: 'বেগুন ভাজি', category: 'vaji' },
  { code: 'potol-vaji', name: 'পটল ভাজি', category: 'vaji' },
  { code: 'dherosh-vaji', name: 'ঢেঁড়স ভাজি', category: 'vaji' },
  { code: 'chinese-veg', name: 'চাইনিজ ভেজিটেবল', category: 'vaji' },
  { code: 'shak-vaji', name: 'শাক ভাজি', category: 'vaji' },
  { code: 'vaji-other', name: 'অন্যান্য ভাজি', category: 'vaji' },
  { code: 'dim-vaji', name: 'ডিম ভাজি', category: 'egg' },
  { code: 'dim-vuna', name: 'ডিম ভুনা', category: 'egg', hot: true },
  { code: 'mach-vuna', name: 'মাছ ভুনা', category: 'fish', hot: true },
  { code: 'mach-vaji', name: 'মাছ ভাজি', category: 'fish' },
  { code: 'mach-torkari', name: 'মাছের তরকারি', category: 'fish', hot: true },
  { code: 'murgi-vuna', name: 'মুরগি ভুনা', category: 'chicken', hot: true },
  { code: 'murgi-torkari', name: 'মুরগির তরকারি', category: 'chicken', hot: true },
  { code: 'murgi-fry', name: 'মুরগি ফ্রাই', category: 'chicken' },
  { code: 'goru-vuna', name: 'গরু ভুনা', category: 'beef', hot: true },
  { code: 'kala-vuna', name: 'কালা ভুনা', category: 'beef', hot: true },
  { code: 'mezban', name: 'মেজবান', category: 'beef', hot: true },
  { code: 'goru-torkari', name: 'গরুর তরকারি', category: 'beef', hot: true },
  { code: 'shosha', name: 'শসা', category: 'salad' },
  { code: 'gajor', name: 'গাজর', category: 'salad' },
  { code: 'lebu', name: 'লেবু', category: 'salad' },
  { code: 'salad-other', name: 'অন্যান্য সালাদ', category: 'salad' },
  { code: 'water', name: 'পানি', category: 'drink' },
  { code: 'soft-drink', name: 'সফট ড্রিংক', category: 'drink' },
  { code: 'coke', name: 'কোক', category: 'drink' },
  { code: 'borhani', name: 'বোরহানি', category: 'drink' },
] as const satisfies readonly FoodDish[];

export type FoodDishCode = (typeof FOOD_DISHES)[number]['code'];

const DISH_BY_CODE = new Map<string, FoodDish & { code: FoodDishCode }>(
  FOOD_DISHES.map((dish) => [dish.code, dish]),
);

export function findDish(code: string) {
  return DISH_BY_CODE.get(code);
}

/** "Other" dishes need a typed name, because the code alone does not say what is served. */
export function isOtherDish(code: string): boolean {
  return code.endsWith('-other');
}
