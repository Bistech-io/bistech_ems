'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ApiError, getErrorMessageForCode } from '@/lib/api/errors';
import { cn } from '@/lib/utils';
import { useResetPasswordMutation } from '../hooks';
import { strongPasswordSchema } from '../schemas';

const resetPasswordFormSchema = z
  .object({
    newPassword: strongPasswordSchema,
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

type ResetPasswordFormValues = z.infer<typeof resetPasswordFormSchema>;

interface ResetPasswordFormProps {
  token?: string;
}

export function ResetPasswordForm({ token }: ResetPasswordFormProps) {
  const cleanToken = token?.trim() ?? '';
  const resetPasswordMutation = useResetPasswordMutation();

  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isResetInvalidTokenError, setIsResetInvalidTokenError] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const errorBannerRef = useRef<HTMLDivElement>(null);

  const {
    register,
    handleSubmit,
    watch,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordFormSchema),
    defaultValues: {
      newPassword: '',
      confirmPassword: '',
    },
  });

  const isBusy = isSubmitting || resetPasswordMutation.isPending;
  const watchedNewPassword = watch('newPassword');

  const strengthChecks = useMemo(
    () => [
      { label: 'At least 8 characters', passed: watchedNewPassword.length >= 8 },
      { label: 'Uppercase & lowercase letter', passed: /[a-z]/.test(watchedNewPassword) && /[A-Z]/.test(watchedNewPassword) },
      { label: 'At least one number', passed: /[0-9]/.test(watchedNewPassword) },
      { label: 'At least one special character', passed: /[^A-Za-z0-9]/.test(watchedNewPassword) },
    ],
    [watchedNewPassword],
  );

  useEffect(() => {
    if (cleanToken) {
      setFocus('newPassword');
    }
  }, [cleanToken, setFocus]);

  useEffect(() => {
    if (formError) {
      errorBannerRef.current?.focus();
    }
  }, [formError]);

  if (!cleanToken) {
    return (
      <div className="space-y-5">
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3.5 text-xs leading-relaxed text-[#FCA5A5]"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
          <span>
            This password reset session is missing or has expired. Please request a new verification code.
          </span>
        </div>

        <Link
          href="/forgot-password"
          className="flex h-12 w-full items-center justify-center rounded-2xl bg-[#3CA36E] px-5 text-sm font-semibold text-[#0B0F0E] shadow-[0_10px_28px_-6px_rgba(60,163,110,0.6)] transition-colors hover:bg-[#4CAF7D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
        >
          Request new verification code
        </Link>

        <div className="text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A3B3AC] transition-colors hover:text-[#4CAF7D]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to sign in</span>
          </Link>
        </div>
      </div>
    );
  }

  if (successMessage) {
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
            <p className="font-medium text-[#F0F5F2]">{successMessage}</p>
            <p className="text-[#A3B3AC]">
              All previous sessions have been signed out. You can now sign in with your new password.
            </p>
          </div>
        </div>

        <Link
          href="/login"
          className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#3CA36E] px-5 text-sm font-semibold text-[#0B0F0E] shadow-[0_10px_28px_-6px_rgba(60,163,110,0.6)] transition-colors hover:bg-[#4CAF7D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
        >
          <span>Continue to sign in</span>
        </Link>
      </motion.div>
    );
  }

  async function onSubmit(values: ResetPasswordFormValues) {
    setFormError(null);
    setIsResetInvalidTokenError(false);

    try {
      const msg = await resetPasswordMutation.mutateAsync({
        token: cleanToken,
        newPassword: values.newPassword,
      });
      setSuccessMessage(msg || 'Password reset successfully.');
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'VALIDATION_ERROR' && err.details.length > 0) {
          for (const detail of err.details) {
            if (detail.field === 'newPassword') {
              setError('newPassword', { type: 'server', message: detail.message });
            }
          }
          setFormError(err.message || getErrorMessageForCode('VALIDATION_ERROR'));
        } else {
          if (err.status === 401 || err.message?.toLowerCase().includes('expired')) {
            setIsResetInvalidTokenError(true);
          }
          setFormError(err.message || getErrorMessageForCode(err.code));
        }
        return;
      }

      setFormError(getErrorMessageForCode('INTERNAL_ERROR'));
    }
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
        Choose a strong new password for your BisTech EMS account.
      </p>

      {formError && (
        <div
          ref={errorBannerRef}
          tabIndex={-1}
          role="alert"
          aria-live="assertive"
          className="space-y-2 rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 px-4 py-3 text-xs leading-relaxed text-[#FCA5A5] outline-none"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#EF4444]" />
            <span>{formError}</span>
          </div>
          {isResetInvalidTokenError && (
            <div className="pl-6">
              <Link
                href="/forgot-password"
                className="font-semibold text-[#F0F5F2] underline hover:text-[#4CAF7D]"
              >
                Request a fresh verification code
              </Link>
            </div>
          )}
        </div>
      )}

      {/* New Password */}
      <div className="space-y-2">
        <label htmlFor="reset-new-password" className="block text-xs font-medium text-[#A3B3AC]">
          New Password
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#6E8078]" />
          <input
            id="reset-new-password"
            type={showNewPassword ? 'text' : 'password'}
            autoComplete="new-password"
            disabled={isBusy}
            aria-invalid={Boolean(errors.newPassword)}
            aria-describedby={errors.newPassword ? 'reset-new-password-error' : undefined}
            placeholder="Enter new password"
            {...register('newPassword')}
            className="h-12 w-full rounded-2xl border border-[#23302B] bg-[#0B0F0E]/90 pr-12 pl-11 text-sm text-[#F0F5F2] placeholder-[#6E8078] transition-colors outline-none focus:border-[#4CAF7D] disabled:cursor-not-allowed disabled:opacity-60"
          />
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setShowNewPassword((prev) => !prev)}
            aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
            className="absolute top-1/2 right-3.5 -translate-y-1/2 rounded-lg p-1 text-[#6E8078] transition-colors hover:text-[#F0F5F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
          >
            {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.newPassword && (
          <p id="reset-new-password-error" role="alert" className="text-xs text-[#EF4444]">
            {errors.newPassword.message}
          </p>
        )}

        {/* Strength hints */}
        <ul className="space-y-1 pt-1 text-[11px]">
          {strengthChecks.map((rule) => (
            <li
              key={rule.label}
              className={cn(
                'flex items-center gap-1.5 transition-colors',
                rule.passed ? 'text-[#4CAF7D]' : 'text-[#6E8078]',
              )}
            >
              <CheckCircle2 className="h-3 w-3 shrink-0" />
              <span>{rule.label}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Confirm Password */}
      <div className="space-y-2">
        <label htmlFor="reset-confirm-password" className="block text-xs font-medium text-[#A3B3AC]">
          Confirm New Password
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#6E8078]" />
          <input
            id="reset-confirm-password"
            type={showConfirmPassword ? 'text' : 'password'}
            autoComplete="new-password"
            disabled={isBusy}
            aria-invalid={Boolean(errors.confirmPassword)}
            aria-describedby={errors.confirmPassword ? 'reset-confirm-password-error' : undefined}
            placeholder="Confirm new password"
            {...register('confirmPassword')}
            className="h-12 w-full rounded-2xl border border-[#23302B] bg-[#0B0F0E]/90 pr-12 pl-11 text-sm text-[#F0F5F2] placeholder-[#6E8078] transition-colors outline-none focus:border-[#4CAF7D] disabled:cursor-not-allowed disabled:opacity-60"
          />
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setShowConfirmPassword((prev) => !prev)}
            aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
            className="absolute top-1/2 right-3.5 -translate-y-1/2 rounded-lg p-1 text-[#6E8078] transition-colors hover:text-[#F0F5F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
          >
            {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.confirmPassword && (
          <p id="reset-confirm-password-error" role="alert" className="text-xs text-[#EF4444]">
            {errors.confirmPassword.message}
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
              <span>Updating password...</span>
            </>
          ) : (
            <span>Reset password</span>
          )}
        </button>

        <div className="text-center">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#A3B3AC] transition-colors hover:text-[#4CAF7D]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to sign in</span>
          </Link>
        </div>
      </div>
    </motion.form>
  );
}
