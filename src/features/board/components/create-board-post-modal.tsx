'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  Clock,
  FileText,
  Loader2,
  Pin,
  StickyNote,
  Utensils,
  X,
} from 'lucide-react';
import { BangladeshDateInput } from '@/components/ui/bangladesh-date-input';
import { formatApiErrorMessage } from '@/lib/api/errors';
import {
  BACKDROP_TRANSITION,
  MODAL_ANIMATE,
  MODAL_EXIT,
  MODAL_INITIAL,
  MODAL_TRANSITION,
} from '@/lib/ui/motion';
import { cn } from '@/lib/utils';
import { createBoardPost } from '../api';
import {
  BOARD_CATEGORY_LABELS,
  NOTICE_PIN_DURATION_OPTIONS,
  getFoodExpiryIso,
  type BoardCategory,
  type BoardKind,
  type BoardPostItem,
  type NoticePinDurationPreset,
} from '../types';

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatExpiryPreview(iso: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}


interface CreateBoardPostModalProps {
  open: boolean;
  initialMode: 'notice' | 'opinion' | 'food';
  canPostNotice: boolean;
  /** Current time, kept fresh by the board. The food date defaults to this day. */
  nowMs: number;
  onClose: () => void;
  onPostCreated: (post: BoardPostItem) => void;
}

const CATEGORIES: BoardCategory[] = [
  'general',
  'workplace',
  'tasks',
  'attendance',
  'system',
  'other',
];

export function CreateBoardPostModal({
  open,
  initialMode,
  canPostNotice,
  nowMs,
  onClose,
  onPostCreated,
}: CreateBoardPostModalProps) {
  const [modeOverride, setModeOverride] = useState<'notice' | 'opinion' | null>(null);
  const [kind, setKind] = useState<BoardKind>('suggestion');
  const [category, setCategory] = useState<BoardCategory>('general');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [pinDuration, setPinDuration] = useState<NoticePinDurationPreset>('never');
  const [customPinExpiresAt, setCustomPinExpiresAt] = useState('');
  const [pickedFoodDate, setPickedFoodDate] = useState<string | null>(null);
  const [referenceNowMs, setReferenceNowMs] = useState<number>(() => Date.now());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        setModeOverride(null);
        setErrorMessage(null);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, isSubmitting, onClose]);

  const activeMode = modeOverride ?? initialMode;
  const isFood = activeMode === 'food';
  const today = toLocalDateTimeInputValue(new Date(nowMs)).slice(0, 10);
  const foodDate = pickedFoodDate ?? today;
  const isNotice = activeMode === 'notice' && canPostNotice;

  function resetAndClose() {
    setModeOverride(null);
    setSubject('');
    setBody('');
    setCategory('general');
    setKind('suggestion');
    setPinDuration('never');
    setCustomPinExpiresAt('');
    setPickedFoodDate(null);
    setErrorMessage(null);
    onClose();
  }

  function resolvePinExpiresAtIso(): { iso: string | null; error?: string } {
    if (isFood) {
      const iso = getFoodExpiryIso(foodDate);
      if (!iso) return { iso: null, error: 'Please choose the date the food will be served.' };
      if (new Date(iso).getTime() <= Date.now()) {
        return { iso: null, error: 'The date cannot be in the past.' };
      }
      return { iso };
    }

    if (!isNotice || pinDuration === 'never') {
      return { iso: null };
    }

    if (pinDuration === 'custom') {
      if (!customPinExpiresAt.trim()) {
        return { iso: null, error: 'Please select a custom expiry date and time.' };
      }
      const parsed = new Date(customPinExpiresAt);
      if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
        return { iso: null, error: 'Pin expiry date and time must be in the future.' };
      }
      return { iso: parsed.toISOString() };
    }

    const option = NOTICE_PIN_DURATION_OPTIONS.find((item) => item.value === pinDuration);
    if (!option?.hours) {
      return { iso: null };
    }
    return { iso: new Date(Date.now() + option.hours * 3_600_000).toISOString() };
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setErrorMessage(null);

    const trimmedSubject = subject.trim();
    const trimmedBody = body.trim();

    if (isFood && !trimmedSubject) {
      setErrorMessage('Please enter the menu title.');
      return;
    }

    if (!isFood && trimmedSubject.length < 5) {
      setErrorMessage('Title must be at least 5 characters.');
      return;
    }

    if (isFood && !trimmedBody) {
      setErrorMessage('Please enter the food items.');
      return;
    }

    if (!isFood && trimmedBody.length < 10) {
      setErrorMessage('Message must be at least 10 characters.');
      return;
    }

    const resolvedExpiry = resolvePinExpiresAtIso();
    if (resolvedExpiry.error) {
      setErrorMessage(resolvedExpiry.error);
      return;
    }

    setIsSubmitting(true);
    try {
      const created = await createBoardPost({
        isNotice: isNotice || isFood,
        kind: isNotice || isFood ? 'suggestion' : kind,
        category: isFood ? 'food' : category,
        subject: trimmedSubject,
        body: trimmedBody,
        ...(resolvedExpiry.iso ? { pinExpiresAt: resolvedExpiry.iso } : {}),
      });
      onPostCreated(created);
      resetAndClose();
    } catch (err) {
      setErrorMessage(
        formatApiErrorMessage(err, 'Could not post to the board. Please try again.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  const previewExpiryIso = (() => {
    if (!isNotice || pinDuration === 'never') return null;
    if (pinDuration === 'custom') {
      if (!customPinExpiresAt) return null;
      const parsed = new Date(customPinExpiresAt);
      return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
    }
    const option = NOTICE_PIN_DURATION_OPTIONS.find((item) => item.value === pinDuration);
    return option?.hours
      ? new Date(referenceNowMs + option.hours * 3_600_000).toISOString()
      : null;
  })();

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={
            isFood
              ? 'Announce food on the board'
              : isNotice
                ? 'Pin a notice to the board'
                : 'Stick an opinion on the board'
          }
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={BACKDROP_TRANSITION}
            onClick={() => !isSubmitting && resetAndClose()}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />

          <motion.div
            initial={MODAL_INITIAL}
            animate={MODAL_ANIMATE}
            exit={MODAL_EXIT}
            transition={MODAL_TRANSITION}
            className="relative z-10 flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-[#23302B] bg-[#131A17] shadow-2xl"
          >
            {/* Header */}
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#23302B] px-4 py-4 sm:px-6 sm:py-5">
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border',
                    isNotice
                      ? 'border-[#DC2626]/40 bg-[#DC2626]/15 text-[#F87171]'
                      : 'border-[#F59E0B]/40 bg-[#F59E0B]/15 text-[#FBBF24]',
                  )}
                >
                  {isFood ? (
                    <Utensils className="h-5 w-5" />
                  ) : isNotice ? (
                    <Pin className="h-5 w-5" />
                  ) : (
                    <StickyNote className="h-5 w-5" />
                  )}
                </span>
                <div>
                  <h2 className="font-heading text-lg font-bold text-[#F0F5F2]">
                    {isFood
                      ? 'Announce Food Menu'
                      : isNotice
                        ? 'Pin Official Notice'
                        : 'Stick an Opinion Note'}
                  </h2>
                  <p className="text-xs text-[#A3B3AC]">
                    {isFood
                      ? 'Everyone sees it on the board. It is deleted when its date is over.'
                      : isNotice
                        ? 'Appears as a pinned ivory paper memo visible to everyone.'
                        : 'Appears as a colorful sticky note on the company board.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => !isSubmitting && resetAndClose()}
                aria-label="Close board composer"
                className="rounded-xl p-1.5 text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto p-4 sm:p-6">
              {/* Role-gated Template Switcher */}
              {canPostNotice && !isFood && (
                <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#23302B] bg-[#0B0F0E] p-1">
                  <button
                    type="button"
                    onClick={() => setModeOverride('notice')}
                    className={cn(
                      'flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-colors',
                      isNotice
                        ? 'bg-[#2E8B57] text-[#F0F5F2] shadow-sm'
                        : 'text-[#A3B3AC] hover:text-[#F0F5F2]',
                    )}
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Pinned Notice
                  </button>
                  <button
                    type="button"
                    onClick={() => setModeOverride('opinion')}
                    className={cn(
                      'flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition-colors',
                      !isNotice
                        ? 'bg-[#2E8B57] text-[#F0F5F2] shadow-sm'
                        : 'text-[#A3B3AC] hover:text-[#F0F5F2]',
                    )}
                  >
                    <StickyNote className="h-3.5 w-3.5" />
                    Opinion Sticky Note
                  </button>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-xs text-[#EF4444]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Category + Opinion Kind */}
              {!isFood && (
                <div className={cn('grid gap-3', isNotice ? 'grid-cols-1' : 'sm:grid-cols-2')}>
                  <div>
                    <label
                      htmlFor="board-post-category"
                      className="mb-1.5 block text-xs font-medium text-[#A3B3AC]"
                    >
                      Category
                    </label>
                    <select
                      id="board-post-category"
                      value={category}
                      onChange={(e) => setCategory(e.target.value as BoardCategory)}
                      className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-xs text-[#F0F5F2] focus:border-[#4CAF7D] focus:outline-none"
                    >
                      {CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {BOARD_CATEGORY_LABELS[cat]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {!isNotice && (
                    <div>
                      <label
                        htmlFor="board-post-kind"
                        className="mb-1.5 block text-xs font-medium text-[#A3B3AC]"
                      >
                        Note Type
                      </label>
                      <select
                        id="board-post-kind"
                        value={kind}
                        onChange={(e) => setKind(e.target.value as BoardKind)}
                        className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 text-xs text-[#F0F5F2] focus:border-[#4CAF7D] focus:outline-none"
                      >
                        <option value="suggestion">Opinion / Suggestion</option>
                        <option value="issue">Issue / Concern</option>
                      </select>
                    </div>
                  )}
                </div>
              )}

              {/* Pin Timeout (Notices only) */}
              {isNotice && (
                <div className="space-y-2.5 rounded-2xl border border-[#23302B] bg-[#0B0F0E]/65 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F0F5F2]">
                      <Clock className="h-3.5 w-3.5 text-[#4CAF7D]" />
                      Pin Duration
                    </span>
                    <span className="text-[11px] text-[#6E8078]">
                      Auto-deletes on expiry
                    </span>
                  </div>

                  <div
                    role="radiogroup"
                    aria-label="Pin duration"
                    className="flex flex-wrap gap-1.5"
                  >
                    {NOTICE_PIN_DURATION_OPTIONS.map((option) => {
                      const active = pinDuration === option.value;
                      return (
                        <button
                          key={option.value}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            const now = Date.now();
                            setReferenceNowMs(now);
                            setPinDuration(option.value);
                            if (option.value === 'custom' && !customPinExpiresAt) {
                              setCustomPinExpiresAt(
                                toLocalDateTimeInputValue(new Date(now + 24 * 3_600_000)),
                              );
                            }
                            if (errorMessage) setErrorMessage(null);
                          }}
                          className={cn(
                            'rounded-xl border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors',
                            active
                              ? 'border-[#2E8B57] bg-[#1F5C3A]/45 text-[#4CAF7D]'
                              : 'border-[#23302B] bg-[#131A17] text-[#A3B3AC] hover:border-[#2E8B57]/40 hover:text-[#F0F5F2]',
                          )}
                        >
                          {option.label}
                        </button>
                      );
                    })}
                  </div>

                  {pinDuration === 'custom' && (
                    <div>
                      <label
                        htmlFor="board-notice-custom-expiry"
                        className="mb-1.5 block text-[11.5px] font-medium text-[#A3B3AC]"
                      >
                        Expires at <span className="text-[#EF4444]">*</span>
                      </label>
                      <input
                        id="board-notice-custom-expiry"
                        type="datetime-local"
                        value={customPinExpiresAt}
                        min={toLocalDateTimeInputValue(new Date(referenceNowMs + 60_000))}
                        onChange={(e) => {
                          setCustomPinExpiresAt(e.target.value);
                          if (errorMessage) setErrorMessage(null);
                        }}
                        className="h-10 w-full rounded-xl border border-[#23302B] bg-[#131A17] px-3 text-xs text-[#F0F5F2] focus:border-[#4CAF7D] focus:outline-none"
                      />
                    </div>
                  )}

                  <p className="text-[11.5px] text-[#A3B3AC]">
                    {pinDuration === 'never'
                      ? 'Stays pinned on the board until removed manually.'
                      : previewExpiryIso
                        ? `Automatically removed on ${formatExpiryPreview(previewExpiryIso)}.`
                        : 'Choose when this notice should be permanently removed.'}
                  </p>
                </div>
              )}

              {/* Serving date (Food only) */}
              {isFood && (
                <div>
                  <label
                    htmlFor="board-food-date"
                    className="mb-1.5 block text-xs font-medium text-[#A3B3AC]"
                  >
                    Date <span className="text-[#EF4444]">*</span>
                  </label>
                  <BangladeshDateInput
                    id="board-food-date"
                    required
                    min={today}
                    value={foodDate}
                    onChange={(isoDate) => {
                      setPickedFoodDate(isoDate);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3.5 text-sm text-[#F0F5F2] placeholder-[#6E8078] focus:border-[#4CAF7D] focus:outline-none"
                  />
                </div>
              )}

              {/* Title */}
              <div>
                <label
                  htmlFor="board-post-subject"
                  className="mb-1.5 block text-xs font-medium text-[#A3B3AC]"
                >
                  {isFood ? 'Menu Title' : isNotice ? 'Notice Headline' : 'Opinion Title'}{' '}
                  <span className="text-[#EF4444]">*</span>
                </label>
                <input
                  id="board-post-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  maxLength={150}
                  placeholder={
                    isFood
                      ? "e.g. Today's Lunch"
                      : isNotice
                        ? 'e.g. Quarterly All-Hands Meeting This Thursday'
                        : 'e.g. Add a quiet focus corner on Floor 3'
                  }
                  className="h-10 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3.5 text-sm text-[#F0F5F2] placeholder-[#6E8078] focus:border-[#4CAF7D] focus:outline-none"
                />
              </div>

              {/* Body */}
              <div>
                <label
                  htmlFor="board-post-body"
                  className="mb-1.5 block text-xs font-medium text-[#A3B3AC]"
                >
                  {isFood ? 'Food Items' : isNotice ? 'Notice Details' : 'Your Thoughts'}{' '}
                  <span className="text-[#EF4444]">*</span>
                </label>
                <textarea
                  id="board-post-body"
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  maxLength={4000}
                  placeholder={
                    isFood
                      ? 'List the food items that will be served...'
                      : isNotice
                        ? 'Write the announcement details, date, time, or action items...'
                        : 'Share your opinion, suggestion, or workplace feedback with the team...'
                  }
                  className="w-full resize-none rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3.5 py-2.5 text-sm text-[#F0F5F2] placeholder-[#6E8078] focus:border-[#4CAF7D] focus:outline-none"
                />
              </div>

              {/* Footer */}
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={resetAndClose}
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
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Posting...
                    </>
                  ) : isFood ? (
                    <>
                      <Utensils className="h-3.5 w-3.5" />
                      Announce
                    </>
                  ) : isNotice ? (
                    <>
                      <Pin className="h-3.5 w-3.5" />
                      Pin Notice
                    </>
                  ) : (
                    <>
                      <StickyNote className="h-3.5 w-3.5" />
                      Stick Opinion
                    </>
                  )}
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
