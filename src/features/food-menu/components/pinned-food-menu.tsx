'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import { Loader2, Pencil, Trash2 } from 'lucide-react';
import { formatApiErrorMessage } from '@/lib/api/errors';
import { cn } from '@/lib/utils';
import type { FoodMenu } from '../types';

const FoodMenuCard = dynamic(
  () => import('./food-menu-card').then((mod) => mod.FoodMenuCard),
  { ssr: false },
);

const ACTION_CLASS =
  'inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-[#23302B] bg-[#131A17] text-xs font-semibold text-[#A3B3AC] shadow-md transition-colors hover:text-[#F0F5F2] disabled:opacity-50';

interface PinnedFoodMenuProps {
  menu: FoodMenu;
  /** Today at the office, as YYYY-MM-DD. */
  today: string;
  /** Given only to the Food Announcer. */
  onEdit?: (menu: FoodMenu) => void;
  /** Given to the Food Announcer and to board managers. */
  onRemove?: (id: string) => Promise<void>;
}

/** The menu of one day, pinned on the board like a notice and as big as one. */
export function PinnedFoodMenu({ menu, today, onEdit, onRemove }: PinnedFoodMenuProps) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  async function handleRemove() {
    if (!onRemove) return;
    setIsRemoving(true);
    setErrorMessage(null);
    try {
      await onRemove(menu.id);
    } catch (err) {
      setErrorMessage(formatApiErrorMessage(err, 'Could not remove the menu. Please try again.'));
      setIsRemoving(false);
      setIsConfirming(false);
    }
  }

  return (
    <div className="relative">
      <span
        aria-hidden="true"
        className="absolute -top-2 left-1/2 z-10 h-5 w-5 -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_35%_30%,#FCA5A5,#DC2626_65%,#991B1B)] shadow-[0_5px_8px_rgba(0,0,0,0.42)]"
      />

      <FoodMenuCard menu={menu} today={today} />

      {(onEdit || onRemove) && (
        <div className="absolute -top-3 right-2 z-10 flex gap-1.5">
          {isConfirming ? (
            <>
              <button
                type="button"
                onClick={() => setIsConfirming(false)}
                disabled={isRemoving}
                className={cn(ACTION_CLASS, 'px-2.5')}
              >
                Keep
              </button>
              <button
                type="button"
                onClick={handleRemove}
                disabled={isRemoving}
                className={cn(ACTION_CLASS, 'border-[#EF4444]/60 px-2.5 text-[#EF4444]')}
              >
                {isRemoving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Confirm Remove
              </button>
            </>
          ) : (
            <>
              {onEdit && (
                <button
                  type="button"
                  onClick={() => onEdit(menu)}
                  aria-label="Edit food menu"
                  title="Edit"
                  className={cn(ACTION_CLASS, 'w-8')}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
              )}
              {onRemove && (
                <button
                  type="button"
                  onClick={() => setIsConfirming(true)}
                  aria-label="Remove food menu"
                  title="Remove"
                  className={cn(ACTION_CLASS, 'w-8')}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </>
          )}
        </div>
      )}

      {errorMessage && (
        <p
          role="alert"
          className="mt-2 rounded-xl border border-[#EF4444]/40 bg-[#131A17] px-3.5 py-2.5 text-xs text-[#EF4444]"
        >
          {errorMessage}
        </p>
      )}
    </div>
  );
}
