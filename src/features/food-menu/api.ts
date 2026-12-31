import { z } from 'zod';
import { successEnvelopeSchema } from '@ems/contracts';
import { apiRequest } from '@/lib/api/client';
import { LIST_STALE_MS } from '@/lib/api/stale-times';
import { findDish, type FoodDishCode } from './dishes';
import type { FoodMenu, FoodMenuItem, FoodMenuList } from './types';

const foodMenuSchema = z.object({
  id: z.string(),
  servingDate: z.string(),
  announcer: z.object({ id: z.string(), displayName: z.string() }),
  items: z
    .array(
      z.object({
        dish: z.string(),
        customName: z.string().nullable(),
        isMain: z.boolean(),
      }),
    )
    // A newer server may know dishes this page has no drawing for yet
    .transform((items) =>
      items.filter((item): item is FoodMenuItem & { dish: FoodDishCode } =>
        Boolean(findDish(item.dish)),
      ),
    ),
});

const foodMenuListResponseSchema = successEnvelopeSchema(
  z.object({ today: z.string(), menus: z.array(foodMenuSchema) }),
);
const foodMenuResponseSchema = successEnvelopeSchema(foodMenuSchema);
const deleteIdResponseSchema = successEnvelopeSchema(z.object({ id: z.string() }));

function toRequestItems(items: FoodMenuItem[]) {
  return items.map(({ dish, customName, isMain }) => ({
    dish,
    isMain,
    ...(customName ? { customName } : {}),
  }));
}

export async function fetchFoodMenus(): Promise<FoodMenuList> {
  const res = await apiRequest('/food-menus', {
    method: 'GET',
    staleTimeMs: LIST_STALE_MS,
    schema: foodMenuListResponseSchema,
  });
  return res.data;
}

export async function createFoodMenu(
  servingDate: string,
  items: FoodMenuItem[],
): Promise<FoodMenu> {
  const res = await apiRequest('/food-menus', {
    method: 'POST',
    body: { servingDate, items: toRequestItems(items) },
    schema: foodMenuResponseSchema,
  });
  return res.data;
}

export async function updateFoodMenu(id: string, items: FoodMenuItem[]): Promise<FoodMenu> {
  const res = await apiRequest(`/food-menus/${id}`, {
    method: 'PUT',
    body: { items: toRequestItems(items) },
    schema: foodMenuResponseSchema,
  });
  return res.data;
}

export async function deleteFoodMenu(id: string): Promise<void> {
  await apiRequest(`/food-menus/${id}`, { method: 'DELETE', schema: deleteIdResponseSchema });
}
