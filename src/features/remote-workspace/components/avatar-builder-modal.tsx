'use client';

import { useEffect, useState } from 'react';
import { Loader2, Sparkles, X } from 'lucide-react';
import {
  AvatarPreview,
  DESK_ITEMS,
  DRESS_COLORS,
  DeskTile,
  HAIR_COLORS,
  LABELS,
  MAX_DESK_ITEMS,
  OPTIONS_BY_GENDER,
  type AvatarPreference,
  type DeskItem,
  type DressColor,
  type DressStyle,
  type GenderSet,
  type HairColor,
  type HairStyle,
  type HeadCovering,
} from '@/components/remote-workspace-visuals';
import { useBodyScrollLock } from '@/lib/ui/scroll-lock';
import { cn } from '@/lib/utils';

export interface AvatarBuilderModalProps {
  open: boolean;
  initialPref: AvatarPreference;
  isSaving: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onSave: (pref: AvatarPreference) => Promise<void> | void;
}

export function AvatarBuilderModal({
  open,
  initialPref,
  isSaving,
  errorMessage,
  onClose,
  onSave,
}: AvatarBuilderModalProps) {
  if (!open) return null;

  return (
    <AvatarBuilderDialog
      initialPref={initialPref}
      isSaving={isSaving}
      errorMessage={errorMessage}
      onClose={onClose}
      onSave={onSave}
    />
  );
}

function AvatarBuilderDialog({
  initialPref,
  isSaving,
  errorMessage,
  onClose,
  onSave,
}: Omit<AvatarBuilderModalProps, 'open'>) {
  const [draft, setDraft] = useState<AvatarPreference>(initialPref);
  const [previewMode, setPreviewMode] = useState<'desk' | 'closeup'>('desk');

  useBodyScrollLock(true);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSaving) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isSaving, onClose]);

  const genderOptions = OPTIONS_BY_GENDER[draft.genderSet];
  const hairCovered = draft.headCovering === 'hijab' || draft.headCovering === 'orna';

  const handleGenderChange = (nextGender: GenderSet) => {
    if (nextGender === draft.genderSet) return;
    const nextOptions = OPTIONS_BY_GENDER[nextGender];
    setDraft((prev) => ({
      ...prev,
      genderSet: nextGender,
      hairStyle: nextOptions.hairStyle.includes(prev.hairStyle)
        ? prev.hairStyle
        : nextOptions.hairStyle[0]!,
      headCovering: nextOptions.headCovering.includes(prev.headCovering)
        ? prev.headCovering
        : nextOptions.headCovering[0]!,
      dressStyle: nextOptions.dressStyle.includes(prev.dressStyle)
        ? prev.dressStyle
        : nextOptions.dressStyle[0]!,
    }));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Customize Remote Workspace Avatar"
      className="fixed inset-0 z-50 flex items-center justify-center overscroll-contain bg-black/65 p-4 backdrop-blur-xs"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) onClose();
      }}
    >
      <div className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#23302B] bg-[#131A17] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#23302B] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/40 text-[#4CAF7D]">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <h2 className="font-heading text-base font-semibold text-[#F0F5F2]">
                Customize Avatar
              </h2>
              <p className="text-xs text-[#6E8078]">
                Saved permanently across desk sessions.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close avatar builder"
            className="flex h-8 w-8 items-center justify-center rounded-xl text-[#A3B3AC] hover:bg-[#1A2420] hover:text-[#F0F5F2] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body: Live Preview + Clean Controls */}
        <div className="grid flex-1 gap-5 overflow-y-auto overscroll-contain p-5 md:grid-cols-[240px_1fr]">
          {/* Live Preview Panel */}
          <div className="flex flex-col items-center justify-between rounded-2xl border border-[#23302B] bg-[#0B0F0E]/80 p-4">
            <div className="flex w-full items-center justify-center gap-1 rounded-xl border border-[#23302B] bg-[#131A17] p-1">
              <button
                type="button"
                onClick={() => setPreviewMode('desk')}
                className={cn(
                  'flex-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors',
                  previewMode === 'desk'
                    ? 'bg-[#1F5C3A]/55 text-[#F0F5F2]'
                    : 'text-[#6E8078] hover:text-[#A3B3AC]',
                )}
              >
                Desk view
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('closeup')}
                className={cn(
                  'flex-1 rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors',
                  previewMode === 'closeup'
                    ? 'bg-[#1F5C3A]/55 text-[#F0F5F2]'
                    : 'text-[#6E8078] hover:text-[#A3B3AC]',
                )}
              >
                Close-up
              </button>
            </div>

            <div className={cn('my-3', previewMode === 'desk' ? 'w-48' : 'w-40')}>
              {previewMode === 'desk' ? (
                <DeskTile
                  name="You"
                  designation="Preview"
                  state="active"
                  pref={draft}
                  animationDelaySec={0}
                />
              ) : (
                <AvatarPreview pref={draft} state="active" />
              )}
            </div>

            <div className="w-full text-center">
              <p className="text-xs font-medium text-[#A3B3AC]">Back-view desk preview</p>
              <p className="mt-0.5 text-[11px] text-[#6E8078]">
                {draft.deskItems.length > 0
                  ? `Desk props (${draft.deskItems.length}/${MAX_DESK_ITEMS}): ${draft.deskItems
                      .map((item) => LABELS[item])
                      .join(', ')}`
                  : 'No desk props selected'}
              </p>
            </div>
          </div>

          {/* Customization Controls */}
          <div className="space-y-4">
            {/* 1. Style Set (Male / Female) */}
            <div>
              <p className="mb-1.5 text-xs font-semibold text-[#A3B3AC]">Avatar Set</p>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Avatar set">
                {(['male', 'female'] as const).map((g) => (
                  <button
                    key={g}
                    type="button"
                    role="radio"
                    aria-checked={draft.genderSet === g}
                    onClick={() => handleGenderChange(g)}
                    className={cn(
                      'rounded-xl border px-3 py-2 text-xs font-semibold transition-colors',
                      draft.genderSet === g
                        ? 'border-[#4CAF7D] bg-[#1F5C3A]/45 text-[#F0F5F2]'
                        : 'border-[#23302B] bg-[#0B0F0E] text-[#A3B3AC] hover:border-[#2E8B57]/50',
                    )}
                  >
                    {LABELS[g]}
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Hair Style & Colour */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#A3B3AC]">Hair Style & Colour</p>
                {hairCovered && (
                  <span className="text-[11px] text-[#6E8078]">Hidden under {LABELS[draft.headCovering]}</span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {genderOptions.hairStyle.map((style: HairStyle) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, hairStyle: style }))}
                    className={cn(
                      'rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors',
                      draft.hairStyle === style
                        ? 'border-[#4CAF7D] bg-[#1F5C3A]/40 text-[#F0F5F2]'
                        : 'border-[#23302B] bg-[#0B0F0E] text-[#A3B3AC] hover:border-[#2E8B57]/50',
                    )}
                  >
                    {LABELS[style]}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {HAIR_COLORS.map((swatch) => (
                  <button
                    key={swatch.key}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, hairColor: swatch.key as HairColor }))
                    }
                    title={swatch.label}
                    aria-label={`Hair colour ${swatch.label}`}
                    aria-pressed={draft.hairColor === swatch.key}
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded-full border-2 transition-transform',
                      draft.hairColor === swatch.key
                        ? 'scale-110 border-[#4CAF7D]'
                        : 'border-[#23302B] hover:scale-105',
                    )}
                  >
                    <span
                      className="h-5 w-5 rounded-full border border-white/15"
                      style={{ backgroundColor: swatch.hex }}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* 3. Head Covering */}
            <div>
              <p className="mb-1.5 text-xs font-semibold text-[#A3B3AC]">Head Covering</p>
              <div className="flex flex-wrap gap-1.5">
                {genderOptions.headCovering.map((covering: HeadCovering) => (
                  <button
                    key={covering}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, headCovering: covering }))}
                    className={cn(
                      'rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors',
                      draft.headCovering === covering
                        ? 'border-[#4CAF7D] bg-[#1F5C3A]/40 text-[#F0F5F2]'
                        : 'border-[#23302B] bg-[#0B0F0E] text-[#A3B3AC] hover:border-[#2E8B57]/50',
                    )}
                  >
                    {LABELS[covering]}
                  </button>
                ))}
              </div>
            </div>

            {/* 4. Dress Style & 8 Swatches */}
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#A3B3AC]">Dress Style & Colour</p>
              <div className="flex flex-wrap gap-1.5">
                {genderOptions.dressStyle.map((style: DressStyle) => (
                  <button
                    key={style}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, dressStyle: style }))}
                    className={cn(
                      'rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors',
                      draft.dressStyle === style
                        ? 'border-[#4CAF7D] bg-[#1F5C3A]/40 text-[#F0F5F2]'
                        : 'border-[#23302B] bg-[#0B0F0E] text-[#A3B3AC] hover:border-[#2E8B57]/50',
                    )}
                  >
                    {LABELS[style]}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {DRESS_COLORS.map((swatch) => (
                  <button
                    key={swatch.key}
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, dressColor: swatch.key as DressColor }))
                    }
                    title={swatch.label}
                    aria-label={`Dress colour ${swatch.label}`}
                    aria-pressed={draft.dressColor === swatch.key}
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded-full border-2 transition-transform',
                      draft.dressColor === swatch.key
                        ? 'scale-110 border-[#4CAF7D]'
                        : 'border-[#23302B] hover:scale-105',
                    )}
                  >
                    <span
                      className="h-5 w-5 rounded-full border border-white/15"
                      style={{ backgroundColor: swatch.hex }}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* 5. Desk Props (up to 4 simultaneous) */}
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-[#A3B3AC]">
                  Desk Props (up to {MAX_DESK_ITEMS})
                </p>
                <span className="text-[11px] text-[#6E8078]">
                  {draft.deskItems.length}/{MAX_DESK_ITEMS} selected
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  aria-pressed={draft.deskItems.length === 0}
                  onClick={() => setDraft((prev) => ({ ...prev, deskItems: [] }))}
                  className={cn(
                    'rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors',
                    draft.deskItems.length === 0
                      ? 'border-[#4CAF7D] bg-[#1F5C3A]/40 text-[#F0F5F2]'
                      : 'border-[#23302B] bg-[#0B0F0E] text-[#A3B3AC] hover:border-[#2E8B57]/50',
                  )}
                >
                  None
                </button>
                {DESK_ITEMS.map((item: DeskItem) => {
                  const isSelected = draft.deskItems.includes(item);
                  const isAtLimit = !isSelected && draft.deskItems.length >= MAX_DESK_ITEMS;
                  return (
                    <button
                      key={item}
                      type="button"
                      disabled={isAtLimit}
                      aria-pressed={isSelected}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          deskItems: prev.deskItems.includes(item)
                            ? prev.deskItems.filter((existing) => existing !== item)
                            : prev.deskItems.length < MAX_DESK_ITEMS
                              ? [...prev.deskItems, item]
                              : prev.deskItems,
                        }))
                      }
                      className={cn(
                        'rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors',
                        isSelected
                          ? 'border-[#4CAF7D] bg-[#1F5C3A]/40 text-[#F0F5F2]'
                          : isAtLimit
                            ? 'cursor-not-allowed border-[#23302B]/50 bg-[#0B0F0E]/50 text-[#6E8078]/60'
                            : 'border-[#23302B] bg-[#0B0F0E] text-[#A3B3AC] hover:border-[#2E8B57]/50',
                      )}
                    >
                      {LABELS[item]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#23302B] px-5 py-3.5">
          {errorMessage ? (
            <p className="text-xs text-[var(--color-danger)]">{errorMessage}</p>
          ) : (
            <span className="text-xs text-[#6E8078]">Changes sync to your desk immediately.</span>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-xl border border-[#23302B] bg-[#0B0F0E] px-4 py-2 text-xs font-medium text-[#A3B3AC] hover:text-[#F0F5F2] disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => void onSave(draft)}
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2E8B57] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3CA36E] disabled:opacity-50"
            >
              {isSaving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Save Avatar</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
