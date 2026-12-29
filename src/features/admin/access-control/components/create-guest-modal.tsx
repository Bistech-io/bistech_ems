'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Eye, EyeOff, Loader2, UserPlus, X } from 'lucide-react';
import type { OrgUserItem } from '@/features/admin/leadership/api';
import { formatApiErrorMessage } from '@/lib/api/errors';
import {
  BACKDROP_TRANSITION,
  MODAL_ANIMATE,
  MODAL_EXIT,
  MODAL_INITIAL,
  MODAL_TRANSITION,
} from '@/lib/ui/motion';
import { createGuestAccount } from '../api';

interface CreateGuestModalProps {
  open: boolean;
  onClose: () => void;
  onGuestCreated: (guest: OrgUserItem) => void;
}

const LABEL_CLASS = 'mb-1.5 block text-xs font-medium text-[#A3B3AC]';
const INPUT_CLASS =
  'h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3.5 text-sm text-[#F0F5F2] placeholder-[#6E8078] focus:border-[#4CAF7D] focus:outline-none';

export function CreateGuestModal({ open, onClose, onGuestCreated }: CreateGuestModalProps) {
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => {
      setDisplayName('');
      setUsername('');
      setEmail('');
      setPassword('');
      setShowPassword(false);
      setErrorMessage(null);
    }, 0);
    return () => clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isSubmitting, onClose]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (isSubmitting) return;

    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      const guest = await createGuestAccount({
        displayName: displayName.trim(),
        username: username.trim().toLowerCase(),
        email: email.trim().toLowerCase(),
        password,
      });
      onGuestCreated(guest);
      onClose();
    } catch (err) {
      setErrorMessage(
        formatApiErrorMessage(err, 'Could not create the guest account. Please try again.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Create guest account"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={BACKDROP_TRANSITION}
            onClick={() => !isSubmitting && onClose()}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />

          <motion.div
            initial={MODAL_INITIAL}
            animate={MODAL_ANIMATE}
            exit={MODAL_EXIT}
            transition={MODAL_TRANSITION}
            className="relative z-10 flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-[#23302B] bg-[#131A17] shadow-2xl"
          >
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#23302B] px-6 py-5">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#2E8B57]/40 bg-[#1F5C3A]/35 text-[#4CAF7D]">
                  <UserPlus className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-heading text-lg font-bold text-[#F0F5F2]">
                    Create Guest Account
                  </h2>
                  <p className="text-xs text-[#A3B3AC]">
                    Guests see everything an admin sees, including employee personal details, but
                    cannot change anything.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => !isSubmitting && onClose()}
                aria-label="Close create guest modal"
                className="rounded-xl p-1.5 text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-xs text-[#EF4444]"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="guest-name" className={LABEL_CLASS}>
                    Name
                  </label>
                  <input
                    id="guest-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    autoFocus
                    autoComplete="off"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="guest-username" className={LABEL_CLASS}>
                    Username
                  </label>
                  <input
                    id="guest-username"
                    type="text"
                    required
                    minLength={3}
                    maxLength={64}
                    autoComplete="off"
                    spellCheck={false}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="guest-email" className={LABEL_CLASS}>
                    Email
                  </label>
                  <input
                    id="guest-email"
                    type="email"
                    required
                    maxLength={254}
                    autoComplete="off"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="guest-password" className={LABEL_CLASS}>
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="guest-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      maxLength={128}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={`${INPUT_CLASS} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6E8078] hover:text-[#F0F5F2]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="mt-1.5 text-[12.5px] text-[#6E8078]">
                    At least 8 characters. Share it with the guest yourself; no email is sent.
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 justify-end gap-2.5 border-t border-[#23302B] bg-[#131A17] px-6 py-4">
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
                  {isSubmitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {isSubmitting ? 'Creating...' : 'Create Guest'}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
