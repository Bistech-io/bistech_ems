'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { deleteFoodMenu, fetchFoodMenus } from './api';
import { getDishName } from './menu-text';
import type { FoodMenu, FoodMenuList } from './types';

/** The server decides which day it is, so the menus are read again this often to follow it. */
const REFRESH_MS = 30 * 60_000;

export interface FoodMenus {
  /** Today at the office, as YYYY-MM-DD. Null until the menus are loaded. */
  today: string | null;
  /** Earliest first. */
  menus: FoodMenu[];
  refresh: () => Promise<void>;
  remove: (id: string) => Promise<void>;
}

/**
 * Today's food menu and later ones. When they cannot be loaded, for example because the server has
 * no food menus yet, the list stays empty and the board works without them.
 *
 * @param nowMs Current time, kept fresh by the caller.
 */
export function useFoodMenus(nowMs: number): FoodMenus {
  const [list, setList] = useState<FoodMenuList | null>(null);

  const refresh = useCallback(async () => {
    try {
      setList(await fetchFoodMenus());
    } catch {
      // Keep what is already on show
    }
  }, []);

  const period = Math.floor(nowMs / REFRESH_MS);
  useEffect(() => {
    let cancelled = false;
    fetchFoodMenus()
      .then((next) => {
        if (!cancelled) setList(next);
      })
      .catch(() => {
        // Keep what is already on show
      });
    return () => {
      cancelled = true;
    };
  }, [period]);

  const remove = useCallback(async (id: string) => {
    await deleteFoodMenu(id);
    setList((prev) =>
      prev ? { ...prev, menus: prev.menus.filter((menu) => menu.id !== id) } : prev,
    );
  }, []);

  const menus = useMemo(
    () => (list?.menus ?? []).filter((menu) => menu.items.length > 0),
    [list],
  );

  return {
    today: list?.today ?? null,
    menus,
    refresh,
    remove,
  };
}

/** True when the name of a dish on the menu contains the text. */
export function menuMatches(menu: FoodMenu, text: string): boolean {
  return menu.items.some((item) => getDishName(item).toLowerCase().includes(text));
}
