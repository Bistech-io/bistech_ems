'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Mail, User } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { ApiError, getErrorMessageForCode } from '@/lib/api/errors';
import { useForgotPasswordMutation } from '../hooks';
import { forgotPasswordRequestSchema, type ForgotPasswordRequest } from '../schemas';

const LAST_USERNAME_STORAGE_KEY = 'ems_last_login_username';

function readStoredUsername(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage?.getItem(LAST_USERNAME_STORAGE_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

interface ForgotPasswordFormProps {
  initialUsername?: string;
}

export function ForgotPasswordForm({ initialUsername }: ForgotPasswordFormProps) {
  const forgotPasswordMutation = useForgotPasswordMutation();

  const [formError, setFormError] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const errorBannerRef = useRef<HTMLDivElement>(null);

  const {
    register,
    handleSubmit,
    setValue,
    setError,
    setFocus,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordRequest>({
    resolver: zodResolver(forgotPasswordRequestSchema),
    defaultValues: {
      username: initialUsername?.trim() ?? '',
      email: '',
    },
  });

  const isBusy = isSubmitting || forgotPasswordMutation.isPending;

  useEffect(() => {
    const resolved = initialUsername?.trim() || readStoredUsername();
    if (resolved) {
      setValue('username', resolved, { shouldDirty: false, shouldTouch: false });
      setFocus('email');
    } else {
      setFocus('username');
    }
  }, [initialUsername, setFocus, setValue]);

  useEffect(() => {
    if (formError) {
      errorBannerRef.current?.focus();
    }
  }, [formError]);

  function handleUsernameKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      setFocus('email');
    }
  }

  function handleEmailKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFocus('username');
    }
  }

  async function onSubmit(values: ForgotPasswordRequest) {
    setFormError(null);

    try {
      const message = await forgotPasswordMutation.mutateAsync({
        username: values.username.trim(),
        email: values.email.trim(),
      });
      setSubmittedMessage(
        message || 'Password reset link has been sent to your email address.',
      );
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'VALIDATION_ERROR' && err.details.length > 0) {
          let focused = false;
          for (const detail of err.details) {
            if (detail.field === 'username' || detail.field === 'email') {
              setError(detail.field, { type: 'server', message: detail.message });
              if (!focused) {
                setFocus(detail.field);
                focused = true;
              }
            }
          }
          setFormError(err.message || getErrorMessageForCode('VALIDATION_ERROR'));
        } else {
          setFormError(err.message || getErrorMessageForCode(err.code));
        }
        return;
      }

      setFormError(getErrorMessageForCode('INTERNAL_ERROR'));
    }
  }

  if (submittedMessage) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="space-y-5"
      >
        <div
          role="status"
          className="flex items-start gap-3 rounded-2xl border border-[#2E8B57]/45 bg-[#1F5C3A]/25 px-4 py-3.5 text-xs leading-relaxed text-[#D8E5DF]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4CAF7D]" />
          <div className="space-y-1">
            <p className="font-medium text-[#F0F5F2]">{submittedMessage}</p>
            <p className="text-[#A3B3AC]">
              Check your inbox and spam folder. The link will expire in 15 minutes.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 pt-1">
          <Link
            href="/login"
            className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#3CA36E] px-5 text-sm font-semibold text-[#0B0F0E] shadow-[0_10px_28px_-6px_rgba(60,163,110,0.6)] transition-colors hover:bg-[#4CAF7D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to sign in</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              const keptUsername = initialUsername?.trim() || readStoredUsername();
              setSubmittedMessage(null);
              reset({ username: keptUsername, email: '' });
            }}
            className="flex h-10 w-full items-center justify-center rounded-xl text-xs font-medium text-[#A3B3AC] transition-colors hover:text-[#F0F5F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
          >
            Try another account
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-5"
    >
      <p className="text-xs leading-relaxed text-[#A3B3AC]">
        Enter your username and registered work email address to receive a password reset link.
      </p>

      {formError && (
        <div
          ref={errorBannerRef}
          tabIndex={-1}
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-2.5 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-xs leading-relaxed text-[#FCA5A5] outline-none"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
          <span>{formError}</span>
        </div>
      )}

      {/* Username */}
      <div className="space-y-2">
        <label htmlFor="forgot-username" className="block text-xs font-medium text-[#A3B3AC]">
          Username
        </label>
        <div className="relative">
          <User className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#6E8078]" />
          <input
            id="forgot-username"
            type="text"
            autoComplete="username"
            disabled={isBusy}
            aria-invalid={Boolean(errors.username)}
            aria-describedby={errors.username ? 'forgot-username-error' : undefined}
            placeholder="Enter your username"
            onKeyDown={handleUsernameKeyDown}
            {...register('username')}
            className="h-12 w-full rounded-2xl border border-[#23302B] bg-[#0B0F0E]/90 pr-4 pl-11 text-sm text-[#F0F5F2] placeholder-[#6E8078] transition-colors outline-none focus:border-[#4CAF7D] disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>
        {errors.username && (
          <p id="forgot-username-error" role="alert" className="text-xs text-[#EF4444]">
            {errors.username.message}
          </p>
        )}
      </div>

      {/* Work Email */}
      <div className="space-y-2">
        <label htmlFor="forgot-email" className="block text-xs font-medium text-[#A3B3AC]">
          Work Email
        </label>
        <div className="relative">
          <Mail className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#6E8078]" />
          <input
            id="forgot-email"
            type="email"
            autoComplete="email"
            disabled={isBusy}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'forgot-email-error' : undefined}
            placeholder="name@company.com"
            onKeyDown={handleEmailKeyDown}
            {...register('email')}
            className="h-12 w-full rounded-2xl border border-[#23302B] bg-[#0B0F0E]/90 pr-4 pl-11 text-sm text-[#F0F5F2] placeholder-[#6E8078] transition-colors outline-none focus:border-[#4CAF7D] disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>
        {errors.email && (
          <p id="forgot-email-error" role="alert" className="text-xs text-[#EF4444]">
            {errors.email.message}
          </p>
        )}
      </div>

      <div className="space-y-3 pt-1">
        <button
          type="submit"
          disabled={isBusy}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#3CA36E] px-5 text-sm font-semibold text-[#0B0F0E] shadow-[0_10px_28px_-6px_rgba(60,163,110,0.6)] transition-colors hover:bg-[#4CAF7D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isBusy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Sending reset link...</span>
            </>
          ) : (
            <span>Send reset link</span>
          )}
        </button>

        <div className="text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A3B3AC] transition-colors hover:text-[#4CAF7D] focus-visible:outline-none focus-visible:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to sign in</span>
          </Link>
        </div>
      </div>
    </motion.form>
  );
}
