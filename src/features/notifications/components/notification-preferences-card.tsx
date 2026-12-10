'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BellRing, Check, Loader2, Mail, Save } from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatApiErrorMessage } from '@/lib/api/errors';
import {
  fetchNotificationPreferences,
  NOTIFICATION_MUTEABLE_CATEGORIES,
  updateNotificationPreferences,
} from '../api';
import type {
  NotificationDigestMode,
  NotificationMuteableCategory,
} from '../types';

const CATEGORY_METADATA: Record<
  NotificationMuteableCategory,
  { label: string; description: string }
> = {
  tasks: {
    label: 'Tasks & Reviews',
    description: 'Assignments, status changes, due-soon/overdue alerts, comments, and reviews.',
  },
  subtasks: {
    label: 'Sub-task Milestones',
    description: 'New sub-tasks added and 100% sub-task completion milestones.',
  },
  teams: {
    label: 'Teams',
    description: 'Team creation and team membership updates.',
  },
  board: {
    label: 'Public Board',
    description: 'Pinned notices and replies on board posts.',
  },
  attendance: {
    label: 'Attendance',
    description: 'Late check-in notices, missed check-outs, and attendance pattern alerts.',
  },
  organization: {
    label: 'Organization & Holidays',
    description: 'Shift schedule updates and upcoming holiday announcements.',
  },
};

const DIGEST_OPTIONS: Array<{
  value: NotificationDigestMode;
  label: string;
  description: string;
}> = [
  {
    value: 'immediate',
    label: 'Immediate alerts',
    description: 'Send urgent emails as events happen.',
  },
  {
    value: 'daily',
    label: 'Daily digest summary',
    description: 'Send one daily summary email of unread notifications.',
  },
  {
    value: 'off',
    label: 'Email alerts off',
    description: 'Keep notifications in-app only without email delivery.',
  },
];

export function NotificationPreferencesCard() {
  const [availableCategories, setAvailableCategories] = useState<NotificationMuteableCategory[]>(
    NOTIFICATION_MUTEABLE_CATEGORIES,
  );
  const [mutedCategories, setMutedCategories] = useState<NotificationMuteableCategory[]>([]);
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [digestMode, setDigestMode] = useState<NotificationDigestMode>('immediate');
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchNotificationPreferences()
      .then((prefs) => {
        if (!active) return;
        setAvailableCategories(
          prefs.availableCategories.length > 0
            ? prefs.availableCategories
            : NOTIFICATION_MUTEABLE_CATEGORIES,
        );
        setMutedCategories(prefs.mutedCategories);
        setEmailEnabled(prefs.emailEnabled);
        setDigestMode(prefs.digestMode);
      })
      .catch(() => {
        // Keep safe defaults if preferences endpoint is unavailable during offline/test renders.
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const toggleCategoryMute = (category: NotificationMuteableCategory) => {
    setStatusMessage(null);
    setErrorMessage(null);
    setMutedCategories((prev) =>
      prev.includes(category) ? prev.filter((item) => item !== category) : [...prev, category],
    );
  };

  const handleSave = async () => {
    setIsSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const updated = await updateNotificationPreferences({
        mutedCategories,
        emailEnabled,
        digestMode,
      });
      setMutedCategories(updated.mutedCategories);
      setEmailEnabled(updated.emailEnabled);
      setDigestMode(updated.digestMode);
      setStatusMessage('Notification preferences saved.');
    } catch (error) {
      setErrorMessage(formatApiErrorMessage(error, 'Could not update notification preferences.'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section
      id="notifications"
      className="scroll-mt-6 rounded-3xl border border-[#23302B] bg-[#131A17] p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[#2E8B57]/30 bg-[#1F5C3A]/35 text-[#4CAF7D]">
            <BellRing className="h-4.5 w-4.5" />
          </span>
          <div>
            <h2 className="font-heading text-base font-semibold text-[#F0F5F2]">
              Notification Preferences
            </h2>
            <p className="text-xs text-[#6E8078]">
              Control category alerts and email delivery cadence. Security and role notices remain always active.
            </p>
          </div>
        </div>

        <Link
          href="/notifications"
          className="rounded-xl border border-[#23302B] bg-[#0B0F0E] px-3 py-1.5 text-xs font-medium text-[#A3B3AC] transition-colors hover:border-[#2E8B57]/50 hover:text-[#F0F5F2]"
        >
          View history
        </Link>
      </div>

      <div className="mt-5 space-y-5">
        {/* Email Delivery & Digest Mode */}
        <div className="rounded-2xl border border-[#23302B] bg-[#0B0F0E]/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Mail className="h-4 w-4 text-[#4CAF7D]" />
              <div>
                <p className="text-xs font-semibold text-[#F0F5F2]">Email notifications</p>
                <p className="text-[11px] text-[#6E8078]">
                  Allow BisTech EMS to email unread alerts or daily summaries.
                </p>
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#A3B3AC]">
              <input
                type="checkbox"
                checked={emailEnabled}
                onChange={(event) => {
                  setStatusMessage(null);
                  setEmailEnabled(event.target.checked);
                }}
                className="h-4 w-4 rounded border-[#23302B] bg-[#0B0F0E] accent-[#2E8B57]"
              />
              <span>{emailEnabled ? 'Enabled' : 'Disabled'}</span>
            </label>
          </div>

          <div className="mt-4 grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Email digest mode">
            {DIGEST_OPTIONS.map((option) => {
              const selected = digestMode === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    setStatusMessage(null);
                    setDigestMode(option.value);
                  }}
                  aria-pressed={selected}
                  className={cn(
                    'flex flex-col items-start rounded-xl border p-3 text-left transition-colors',
                    selected
                      ? 'border-[#2E8B57]/70 bg-[#1F5C3A]/25 text-[#F0F5F2]'
                      : 'border-[#23302B] bg-[#131A17] text-[#A3B3AC] hover:border-[#2E8B57]/35',
                  )}
                >
                  <span className="text-xs font-semibold">{option.label}</span>
                  <span className="mt-1 text-[11px] leading-snug text-[#6E8078]">
                    {option.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Muted Categories */}
        <div>
          <p className="mb-2.5 text-xs font-semibold uppercase tracking-wider text-[#6E8078]">
            Category Subscriptions
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {availableCategories.map((category) => {
              const info = CATEGORY_METADATA[category] ?? {
                label: category,
                description: 'Category notifications',
              };
              const isMuted = mutedCategories.includes(category);
              return (
                <label
                  key={category}
                  className={cn(
                    'flex cursor-pointer items-start justify-between gap-3 rounded-2xl border p-3.5 transition-colors',
                    isMuted
                      ? 'border-[#23302B] bg-[#0B0F0E]/50 opacity-75'
                      : 'border-[#2E8B57]/40 bg-[#1F5C3A]/15',
                  )}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#F0F5F2]">{info.label}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#6E8078]">
                      {info.description}
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    aria-label={`Enable ${info.label} notifications`}
                    checked={!isMuted}
                    onChange={() => toggleCategoryMute(category)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#23302B] bg-[#0B0F0E] accent-[#2E8B57]"
                  />
                </label>
              );
            })}
          </div>
        </div>

        {errorMessage && (
          <p className="rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-3 py-2 text-xs text-[#EF4444]">
            {errorMessage}
          </p>
        )}

        {statusMessage && (
          <p className="flex items-center gap-1.5 rounded-xl border border-[#2E8B57]/40 bg-[#1F5C3A]/25 px-3 py-2 text-xs text-[#4CAF7D]">
            <Check className="h-3.5 w-3.5" />
            <span>{statusMessage}</span>
          </p>
        )}

        <button
          type="button"
          onClick={() => void handleSave()}
          disabled={isSaving || isLoading}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#2E8B57] px-5 text-xs font-semibold text-[#F0F5F2] shadow-[0_6px_20px_-6px_rgba(46,139,87,0.55)] transition-colors hover:bg-[#4CAF7D] hover:text-[#0B0F0E] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSaving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Saving Preferences...</span>
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              <span>Save Notification Preferences</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
