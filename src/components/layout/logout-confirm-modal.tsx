'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Loader2, LogOut, X } from 'lucide-react';

interface LogoutConfirmModalProps {
  open: boolean;
  isPending?: boolean;
  userName?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

const MODAL_EASE = [0.22, 1, 0.36, 1] as const;
const EMPTY_SUBSCRIBE = () => () => {};

export function LogoutConfirmModal({
  open,
  isPending = false,
  userName,
  onCancel,
  onConfirm,
}: LogoutConfirmModalProps) {
  const isClient = useSyncExternalStore(
    EMPTY_SUBSCRIBE,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isPending) {
        onCancel();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isPending, onCancel]);

  if (!isClient) {
    return null;
  }

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="logout-confirm-title"
          aria-describedby="logout-confirm-description"
        >
          {/* Blurred backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={() => {
              if (!isPending) onCancel();
            }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />

          {/* Modal panel */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 8 }}
            transition={{ duration: 0.22, ease: MODAL_EASE }}
            className="relative z-10 w-full max-w-[360px] rounded-3xl border border-[#23302B] bg-[#131A17] p-6 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.75)]"
          >
            <button
              type="button"
              disabled={isPending}
              onClick={onCancel}
              aria-label="Close sign out confirmation"
              className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-xl text-[#6E8078] transition-colors hover:bg-[#1A2420] hover:text-[#F0F5F2] disabled:opacity-40"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex flex-col items-center text-center">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#EF4444]/25 bg-[#EF4444]/12 text-[#EF4444]">
                <LogOut className="h-5 w-5" strokeWidth={2} />
              </div>

              <h2
                id="logout-confirm-title"
                className="text-lg font-semibold text-[#F0F5F2]"
              >
                Sign out of BisTech EMS?
              </h2>

              <p
                id="logout-confirm-description"
                className="mt-2 text-sm leading-relaxed text-[#A3B3AC]"
              >
                {userName
                  ? `You're currently signed in as ${userName}. You'll need to sign in again to access your workspace.`
                  : "You'll need to sign in again to access your workspace on this device."}
              </p>

              <div className="mt-6 grid w-full grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={onCancel}
                  className="inline-flex h-10 items-center justify-center rounded-2xl border border-[#23302B] bg-[#1A2420] px-4 text-sm font-medium text-[#F0F5F2] transition-colors hover:border-[#34463F] hover:bg-[#22302A] disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={onConfirm}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-2xl bg-[#EF4444] px-4 text-sm font-semibold text-white shadow-[0_6px_18px_-4px_rgba(239,68,68,0.5)] transition-colors hover:bg-[#DC2626] disabled:opacity-60"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Signing out...</span>
                    </>
                  ) : (
                    <span>Sign Out</span>
                  )}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
