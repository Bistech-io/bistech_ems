'use client';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, Trash2 } from 'lucide-react';
import {
  BACKDROP_TRANSITION,
  MODAL_ANIMATE,
  MODAL_EXIT,
  MODAL_INITIAL,
  MODAL_TRANSITION,
} from '@/lib/ui/motion';

interface ConfirmDeleteTaskModalProps {
  open: boolean;
  titleId: string;
  title: string;
  description: ReactNode;
  confirmationPhrase: string;
  confirmButtonLabel: string;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void> | void;
}

/** GitHub-style destructive confirmation modal requiring an exact typed phrase before deleting. */
export function ConfirmDeleteTaskModal({
  open,
  titleId,
  title,
  description,
  confirmationPhrase,
  confirmButtonLabel,
  isDeleting,
  onCancel,
  onConfirm,
}: ConfirmDeleteTaskModalProps) {
  const [typedPhrase, setTypedPhrase] = useState('');

  useEffect(() => {
    if (!open) {
      const timer = setTimeout(() => setTypedPhrase(''), 0);
      return () => clearTimeout(timer);
    }
  }, [open]);

  const isMatched = typedPhrase.trim() === confirmationPhrase;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!isMatched || isDeleting) return;
    void onConfirm();
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={BACKDROP_TRANSITION}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <motion.form
            onSubmit={handleSubmit}
            initial={MODAL_INITIAL}
            animate={MODAL_ANIMATE}
            exit={MODAL_EXIT}
            transition={MODAL_TRANSITION}
            className="w-full max-w-md rounded-2xl border border-[#23302B] bg-[#131A17] p-6 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/15 text-[#EF4444]">
                <Trash2 className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h3
                  id={titleId}
                  className="font-heading text-base font-bold text-[#F0F5F2]"
                >
                  {title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#A3B3AC]">
                  {description}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 rounded-xl border border-[#EF4444]/25 bg-[#0B0F0E]/80 p-3.5">
              <label
                htmlFor={`${titleId}-input`}
                className="block text-xs text-[#A3B3AC]"
              >
                To confirm, type{' '}
                <code className="rounded bg-[#1A2420] px-1.5 py-0.5 font-mono text-[12.5px] font-semibold text-[#FCA5A5] select-all">
                  {confirmationPhrase}
                </code>{' '}
                below:
              </label>
              <input
                id={`${titleId}-input`}
                type="text"
                value={typedPhrase}
                onChange={(e) => setTypedPhrase(e.target.value)}
                placeholder={confirmationPhrase}
                autoComplete="off"
                spellCheck={false}
                autoFocus
                disabled={isDeleting}
                aria-label={`Type ${confirmationPhrase} to confirm`}
                className="h-9 w-full rounded-xl border border-[#23302B] bg-[#131A17] px-3 font-mono text-xs text-[#F0F5F2] placeholder-[#6E8078] outline-none focus:border-[#EF4444] disabled:opacity-50"
              />
            </div>

            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeleting}
                onClick={onCancel}
                className="rounded-xl border border-[#23302B] px-4 py-2 text-xs font-medium text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2] disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isMatched || isDeleting}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#EF4444] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#DC2626] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>{confirmButtonLabel}</span>
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
