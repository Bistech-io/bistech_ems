'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowRight, Check, Eye, EyeOff, Loader2, Lock, User } from 'lucide-react';
import { useForm, useWatch } from 'react-hook-form';
import { ApiError, getErrorMessageForCode } from '@/lib/api/errors';
import { useAuth } from '@/providers/auth-provider';
import { useLoginMutation } from '../hooks';
import { loginRequestSchema, type LoginRequest } from '../schemas';

const LAST_USERNAME_STORAGE_KEY = 'ems_last_login_username';

function readStoredUsername(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage?.getItem(LAST_USERNAME_STORAGE_KEY)?.trim() ?? '';
  } catch {
    return '';
  }
}

function writeStoredUsername(username: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = username.trim();
    if (trimmed) {
      window.localStorage?.setItem(LAST_USERNAME_STORAGE_KEY, trimmed);
    }
  } catch {
    // Ignore storage quota or private mode errors
  }
}

function clearStoredUsername(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.removeItem(LAST_USERNAME_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

interface LoginFormProps {
  nextPath?: string;
}

export function getSafeNextPath(nextParam?: string | null): string {
  if (!nextParam) return '/dashboard';
  if (!nextParam.startsWith('/') || nextParam.startsWith('//')) return '/dashboard';
  if (nextParam.startsWith('/login')) return '/dashboard';
  return nextParam;
}

export function LoginForm({ nextPath }: LoginFormProps) {
  const router = useRouter();
  const { setSession } = useAuth();
  const loginMutation = useLoginMutation();

  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const errorBannerRef = useRef<HTMLDivElement>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<LoginRequest>({
    resolver: zodResolver(loginRequestSchema),
    defaultValues: {
      username: '',
      password: '',
    },
  });

  const watchedUsername = useWatch({ control, name: 'username' });
  const forgotPasswordHref = watchedUsername?.trim()
    ? `/forgot-password?username=${encodeURIComponent(watchedUsername.trim())}`
    : '/forgot-password';

  const isBusy = isSubmitting || loginMutation.isPending;

  // UX-LOGIN-01..04: Pre-fill last logged-in username from localStorage and autofocus password (or username if empty)
  useEffect(() => {
    const stored = readStoredUsername();
    if (stored) {
      setValue('username', stored, { shouldDirty: false, shouldTouch: false });
      setFocus('password');
    } else {
      setFocus('username');
    }
  }, [setFocus, setValue]);

  useEffect(() => {
    if (formError) {
      errorBannerRef.current?.focus();
    }
  }, [formError]);

  function handleUsernameKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // UX-LOGIN-05 & UX-LOGIN-07: Enter or ArrowDown in username moves focus to password without submitting
    if (e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      setFocus('password');
    }
  }

  function handlePasswordKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // UX-LOGIN-07: ArrowUp in password moves focus back to username
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFocus('username');
    }
  }

  async function onSubmit(values: LoginRequest) {
    setFormError(null);

    try {
      const authMe = await loginMutation.mutateAsync(values);
      if (rememberMe) {
        writeStoredUsername(authMe.user.username || values.username);
      } else {
        clearStoredUsername();
      }
      setSession(authMe);
      router.replace(getSafeNextPath(nextPath));
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.code === 'VALIDATION_ERROR' && err.details.length > 0) {
          let focused = false;
          for (const detail of err.details) {
            if (
              detail.field === 'username' ||
              detail.field === 'password' ||
              detail.field === 'organizationSlug'
            ) {
              setError(detail.field, { type: 'server', message: detail.message });
              if (!focused) {
                setFocus(detail.field);
                focused = true;
              }
            }
          }
          setFormError(getErrorMessageForCode('VALIDATION_ERROR'));
        } else if (
          (err.code === 'INVALID_CREDENTIALS' && /\d+\s+attempt/i.test(err.message)) ||
          (err.code === 'ACCOUNT_LOCKED' && /try again in \d+\s+minute/i.test(err.message))
        ) {
          setFormError(err.message);
        } else {
          setFormError(getErrorMessageForCode(err.code));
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
      <div className="space-y-1.5">
        <label htmlFor="login-username" className="sr-only">
          Username
        </label>
        <div className="relative">
          <User className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#6E8078]" />
          <input
            id="login-username"
            type="text"
            autoComplete="username"
            disabled={isBusy}
            aria-invalid={Boolean(errors.username)}
            aria-describedby={errors.username ? 'login-username-error' : undefined}
            placeholder="Username"
            onKeyDown={handleUsernameKeyDown}
            {...register('username')}
            className="h-12 w-full rounded-2xl border border-[#23302B] bg-[#0B0F0E]/90 pr-4 pl-11 text-sm text-[#F0F5F2] placeholder-[#6E8078] transition-colors outline-none focus:border-[#4CAF7D] disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>
        {errors.username && (
          <p id="login-username-error" role="alert" className="text-xs text-[#EF4444]">
            {errors.username.message}
          </p>
        )}
      </div>

      {/* Password */}
      <div className="space-y-1.5">
        <label htmlFor="login-password" className="sr-only">
          Password
        </label>
        <div className="relative">
          <Lock className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#6E8078]" />
          <input
            id="login-password"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            disabled={isBusy}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? 'login-password-error' : undefined}
            placeholder="Enter your password"
            onKeyDown={handlePasswordKeyDown}
            {...register('password')}
            className="h-12 w-full rounded-2xl border border-[#23302B] bg-[#0B0F0E]/90 pr-12 pl-11 text-sm text-[#F0F5F2] placeholder-[#6E8078] transition-colors outline-none focus:border-[#4CAF7D] disabled:cursor-not-allowed disabled:opacity-60"
          />
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? 'Hide password' : 'Show password'}
            className="absolute top-1/2 right-3.5 -translate-y-1/2 rounded-lg p-1 text-[#6E8078] transition-colors hover:text-[#F0F5F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D]"
          >
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        {errors.password && (
          <p id="login-password-error" role="alert" className="text-xs text-[#EF4444]">
            {errors.password.message}
          </p>
        )}
      </div>

      {/* Remember me & Forgot password */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <label
          htmlFor="login-remember-me"
          className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#A3B3AC] select-none"
        >
          <span className="relative inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center">
            <input
              id="login-remember-me"
              type="checkbox"
              checked={rememberMe}
              disabled={isBusy}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className="flex h-[18px] w-[18px] items-center justify-center rounded-[5px] border border-[#23302B] bg-[#0B0F0E]/90 transition-colors peer-checked:border-[#2E8B57] peer-checked:bg-[#2E8B57] peer-focus-visible:ring-2 peer-focus-visible:ring-[#4CAF7D]"
            >
              {rememberMe && <Check className="h-3 w-3 stroke-[3] text-white" />}
            </span>
          </span>
          <span>Remember me</span>
        </label>

        <Link
          href={forgotPasswordHref}
          className="text-xs font-medium text-[#4CAF7D] transition-colors hover:text-[#6EE7A8] focus-visible:outline-none focus-visible:underline"
        >
          Forgot password?
        </Link>
      </div>

      <div className="pt-1.5">
        <button
          type="submit"
          disabled={isBusy}
          className="auth-submit-btn flex h-12 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4CAF7D] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isBusy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <span>Sign In</span>
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
      </div>
    </motion.form>
  );
}
