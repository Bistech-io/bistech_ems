'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Check, Loader2, Plus, Utensils, X } from 'lucide-react';
import { BangladeshDateInput } from '@/components/ui/bangladesh-date-input';
import { ApiError, formatApiErrorMessage } from '@/lib/api/errors';
import {
  BACKDROP_TRANSITION,
  MODAL_ANIMATE,
  MODAL_EXIT,
  MODAL_INITIAL,
  MODAL_TRANSITION,
} from '@/lib/ui/motion';
import { cn } from '@/lib/utils';
import { createFoodMenu, updateFoodMenu } from '../api';
import { getDishPictureUrl } from '../art';
import {
  FOOD_CATEGORIES,
  FOOD_CATEGORY_LABELS,
  FOOD_DISHES,
  findDish,
  isOtherDish,
  type FoodDishCode,
} from '../dishes';
import {
  MAX_CUSTOM_NAME_LENGTH,
  MAX_MENU_ITEMS,
  type FoodMenu,
  type FoodMenuItem,
} from '../types';
import '../food-font.css';

const LABEL_CLASS = 'mb-1.5 block text-xs font-medium text-[#A3B3AC]';
const FIELD_CLASS =
  'h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3.5 text-sm text-[#F0F5F2] placeholder-[#6E8078] focus:border-[#4CAF7D] focus:outline-none disabled:opacity-60';

interface PickedDish {
  key: string;
  dish: FoodDishCode;
  customName: string;
}

interface ComposerFormProps {
  menus: FoodMenu[];
  /** Today at the office. Null when the menus could not be loaded. */
  today: string | null;
  /** The menu to change, or null to announce a new one. */
  editingMenu: FoodMenu | null;
  onClose: () => void;
  onSaved: (menu: FoodMenu) => void;
  /** Someone announced this date first: the menus have to be read again. */
  onConflict: () => void;
}

interface FoodMenuComposerProps extends ComposerFormProps {
  open: boolean;
}

function getLocalToday(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function getPickedName(picked: PickedDish): string {
  return picked.customName.trim() || findDish(picked.dish)?.name || '';
}

function ComposerForm({
  menus,
  today,
  editingMenu,
  onClose,
  onSaved,
  onConflict,
}: ComposerFormProps) {
  const [firstDay] = useState(() => today ?? getLocalToday());
  const [servingDate, setServingDate] = useState(editingMenu?.servingDate ?? firstDay);
  const [picked, setPicked] = useState<PickedDish[]>(() =>
    (editingMenu?.items ?? []).map((item, index) => ({
      key: `${item.dish}:${index}`,
      dish: item.dish,
      customName: item.customName ?? '',
    })),
  );
  const [mainKey, setMainKey] = useState(() => {
    const index = editingMenu?.items.findIndex((item) => item.isMain) ?? -1;
    return index < 0 ? '' : picked[index].key;
  });
  const [nextKey, setNextKey] = useState(MAX_MENU_ITEMS);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const existingMenu =
    editingMenu ?? menus.find((menu) => menu.servingDate === servingDate) ?? null;
  const isFull = picked.length >= MAX_MENU_ITEMS;

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isSubmitting, onClose]);

  function addDish(dish: FoodDishCode) {
    setPicked((prev) => [...prev, { key: `${dish}:${nextKey}`, dish, customName: '' }]);
    setNextKey((prev) => prev + 1);
    setErrorMessage(null);
  }

  function removeDishes(shouldRemove: (item: PickedDish) => boolean) {
    setPicked((prev) => prev.filter((item) => !shouldRemove(item)));
    if (picked.some((item) => item.key === mainKey && shouldRemove(item))) setMainKey('');
    setErrorMessage(null);
  }

  function renameDish(key: string, customName: string) {
    setPicked((prev) => prev.map((item) => (item.key === key ? { ...item, customName } : item)));
    setErrorMessage(null);
  }

  /** The menu always follows the order of the dish list, whatever was clicked first. */
  function getItems(): FoodMenuItem[] {
    return FOOD_DISHES.flatMap(({ code }) =>
      picked
        .filter((item) => item.dish === code)
        .map((item) => ({
          dish: item.dish,
          customName: item.customName.trim() || null,
          isMain: item.key === mainKey,
        })),
    );
  }

  function findProblem(items: FoodMenuItem[]): string | null {
    if (!servingDate) return 'Please choose the date the food will be served.';
    if (!editingMenu && servingDate < firstDay) return 'The date cannot be in the past.';
    if (items.length === 0) return 'Please choose at least one dish.';
    if (items.some((item) => isOtherDish(item.dish) && !item.customName)) {
      return 'Please type the name of every "other" dish.';
    }
    const names = items.map((item) => `${item.dish}:${item.customName ?? ''}`);
    if (new Set(names).size < names.length) return 'The same dish is on the menu twice.';
    return null;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isSubmitting) return;
    const items = getItems();
    const problem = findProblem(items);
    setErrorMessage(problem);
    if (problem) return;

    setIsSubmitting(true);
    try {
      const saved = existingMenu
        ? await updateFoodMenu(existingMenu.id, items)
        : await createFoodMenu(servingDate, items);
      onSaved(saved);
      onClose();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'CONFLICT') {
        onConflict();
        setErrorMessage('This date already has a menu. Save again to replace it.');
      } else {
        setErrorMessage(formatApiErrorMessage(err, 'Could not save the menu. Please try again.'));
      }
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4 sm:p-6">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="food-menu-date" className={LABEL_CLASS}>
              Date <span className="text-[#EF4444]">*</span>
            </label>
            <BangladeshDateInput
              id="food-menu-date"
              required
              min={firstDay}
              value={servingDate}
              disabled={editingMenu !== null}
              onChange={(isoDate) => {
                setServingDate(isoDate);
                setErrorMessage(null);
              }}
              className={FIELD_CLASS}
            />
          </div>
          <div>
            <label htmlFor="food-menu-main" className={LABEL_CLASS}>
              Main dish (optional, shown big)
            </label>
            <select
              id="food-menu-main"
              value={mainKey}
              disabled={picked.length === 0}
              onChange={(event) => setMainKey(event.target.value)}
              className={cn(FIELD_CLASS, 'food-font')}
            >
              <option value="">No main dish</option>
              {picked.map((item) => (
                <option key={item.key} value={item.key} lang="bn">
                  {getPickedName(item)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!editingMenu && existingMenu && (
          <p className="rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-4 py-3 text-xs text-[#F0F5F2]">
            This date already has a menu. Saving replaces its dishes.
          </p>
        )}

        {FOOD_CATEGORIES.map((category) => {
          const dishes = FOOD_DISHES.filter((dish) => dish.category === category);
          return (
            <fieldset key={category}>
              <legend lang="bn" className="food-font mb-2 text-base font-bold text-[#F0F5F2]">
                {FOOD_CATEGORY_LABELS[category]}
              </legend>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                {dishes.map(({ code, name }) => {
                  const isPicked = picked.some((item) => item.dish === code);
                  return (
                    <button
                      key={code}
                      type="button"
                      aria-pressed={isPicked}
                      disabled={!isPicked && isFull}
                      onClick={() =>
                        isPicked ? removeDishes((item) => item.dish === code) : addDish(code)
                      }
                      className={cn(
                        'relative flex flex-col items-center rounded-2xl border-2 bg-[#F8F1E1] px-1.5 pb-2 pt-1 text-[#1C1512] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D] disabled:opacity-40',
                        isPicked
                          ? 'border-[#2E8B57]'
                          : 'border-transparent hover:border-[#2E8B57]/50',
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- small local SVG */}
                      <img
                        src={getDishPictureUrl(code)}
                        alt=""
                        width={72}
                        height={72}
                        loading="lazy"
                        decoding="async"
                        className="h-[72px] w-[72px]"
                      />
                      <span
                        lang="bn"
                        className="food-font text-center text-[15px] font-semibold leading-tight"
                      >
                        {name}
                      </span>
                      {isPicked && (
                        <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#1F5C3A] text-white">
                          <Check aria-hidden="true" className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {dishes.filter((dish) => isOtherDish(dish.code)).map(({ code, name }) => {
                const others = picked.filter((item) => item.dish === code);
                if (others.length === 0) return null;
                return (
                  <div key={code} className="mt-2.5 space-y-2">
                    {others.map((item, index) => (
                      <div key={item.key} className="flex gap-2">
                        <input
                          type="text"
                          lang="bn"
                          value={item.customName}
                          maxLength={MAX_CUSTOM_NAME_LENGTH}
                          onChange={(event) => renameDish(item.key, event.target.value)}
                          aria-label={`${name}: name ${index + 1}`}
                          placeholder="Name of the dish in Bangla"
                          className={cn(FIELD_CLASS, 'food-font min-w-0 flex-1')}
                        />
                        <button
                          type="button"
                          onClick={() => removeDishes((other) => other.key === item.key)}
                          aria-label={`Remove ${getPickedName(item)}`}
                          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#23302B] text-[#A3B3AC] hover:text-[#F0F5F2]"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      disabled={isFull}
                      onClick={() => addDish(code)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-[#4CAF7D] disabled:opacity-40"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add another
                    </button>
                  </div>
                );
              })}
            </fieldset>
          );
        })}
      </div>

      <div className="shrink-0 space-y-3 border-t border-[#23302B] px-4 py-4 sm:px-6">
        {errorMessage && (
          <div
            role="alert"
            className="flex items-center gap-2 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-xs text-[#EF4444]"
          >
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}
        <div className="flex items-center justify-between gap-2.5">
          <p aria-live="polite" className="text-xs text-[#A3B3AC]">
            {picked.length} of {MAX_MENU_ITEMS} dishes
          </p>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="h-10 rounded-xl border border-[#23302B] bg-[#0B0F0E] px-4 text-xs font-medium text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#2E8B57] px-4 text-xs font-semibold text-[#F0F5F2] shadow-sm transition-colors hover:bg-[#349960] disabled:opacity-50"
            >
              {isSubmitting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Utensils className="h-3.5 w-3.5" />
              )}
              {isSubmitting ? 'Saving...' : existingMenu ? 'Save Menu' : 'Announce'}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}

export function FoodMenuComposer({ open, ...formProps }: FoodMenuComposerProps) {
  const title = formProps.editingMenu ? 'Edit the food menu' : 'Announce the food menu';

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={BACKDROP_TRANSITION}
            onClick={formProps.onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />
          <motion.div
            initial={MODAL_INITIAL}
            animate={MODAL_ANIMATE}
            exit={MODAL_EXIT}
            transition={MODAL_TRANSITION}
            className="relative z-10 flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#23302B] bg-[#131A17] shadow-2xl"
          >
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#23302B] px-4 py-4 sm:px-6 sm:py-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#FBBF24]">
                  <Utensils className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-heading text-lg font-bold text-[#F0F5F2]">{title}</h2>
                  <p className="text-xs text-[#A3B3AC]">
                    Pick the dishes. The card on the board goes away when its date is over.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={formProps.onClose}
                aria-label="Close food menu form"
                className="rounded-xl p-1.5 text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ComposerForm {...formProps} />
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
