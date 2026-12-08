'use client';

import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  RotateCcw,
} from 'lucide-react';
import { formatApiErrorMessage, getErrorMessageForCode } from '@/lib/api/errors';
import { useForgotPasswordMutation, useVerifyOtpMutation } from '../hooks';
import { verifyOtpRequestSchema } from '../schemas';

const OTP_LENGTH = 6;
const OTP_VALIDITY_SECONDS = 5 * 60;
const RESEND_COOLDOWN_SECONDS = 60;

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, totalSeconds);
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

interface VerifyOtpFormProps {
  initialUsername?: string;
  initialEmail?: string;
}

export function VerifyOtpForm({ initialUsername, initialEmail }: VerifyOtpFormProps) {
  const router = useRouter();
  const verifyOtpMutation = useVerifyOtpMutation();
  const resendOtpMutation = useForgotPasswordMutation();

  const normalizedInitialEmail = initialEmail?.trim() ?? '';
  const normalizedInitialUsername = initialUsername?.trim() ?? '';

  const [email, setEmail] = useState(normalizedInitialEmail);
  const [digits, setDigits] = useState<string[]>(() => Array(OTP_LENGTH).fill(''));
  const [remainingSeconds, setRemainingSeconds] = useState(OTP_VALIDITY_SECONDS);
  const [resendCooldown, setResendCooldown] = useState(
    normalizedInitialEmail ? RESEND_COOLDOWN_SECONDS : 0,
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const errorBannerRef = useRef<HTMLDivElement>(null);
  const isSubmittingRef = useRef(false);

  const isExpired = remainingSeconds <= 0;
  const otpValue = digits.join('');
  const isBusy = verifyOtpMutation.isPending || resendOtpMutation.isPending;

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setRemainingSeconds((prev) => (prev > 0 ? prev - 1 : 0));
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (formError) {
      errorBannerRef.current?.focus();
    }
  }, [formError]);

  function applyPastedCode(rawText: string, startIndex = 0) {
    const cleaned = rawText.replace(/\D/g, '');
    if (!cleaned) return;

    setFormError(null);
    const next = [...digits];
    if (cleaned.length >= OTP_LENGTH) {
      for (let i = 0; i < OTP_LENGTH; i++) {
        next[i] = cleaned[i] ?? '';
      }
      setDigits(next);
      inputRefs.current[OTP_LENGTH - 1]?.focus();
      void submitOtpCode(next.join(''));
      return;
    }

    let cursor = startIndex;
    for (const ch of cleaned) {
      if (cursor >= OTP_LENGTH) break;
      next[cursor] = ch;
      cursor += 1;
    }
    setDigits(next);

    if (next.every((d) => d.length === 1)) {
      inputRefs.current[OTP_LENGTH - 1]?.focus();
      void submitOtpCode(next.join(''));
      return;
    }

    const targetFocus = Math.min(cursor, OTP_LENGTH - 1);
    inputRefs.current[targetFocus]?.focus();
  }

  function handleDigitChange(index: number, rawValue: string) {
    setFormError(null);
    const cleaned = rawValue.replace(/\D/g, '');
    if (cleaned.length > 1) {
      applyPastedCode(cleaned, index);
      return;
    }

    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);

    if (next.every((d) => d.length === 1)) {
      void submitOtpCode(next.join(''));
      return;
    }

    if (cleaned && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleDigitKeyDown(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        const next = [...digits];
        next[index] = '';
        setDigits(next);
        e.preventDefault();
      } else if (index > 0) {
        const next = [...digits];
        next[index - 1] = '';
        setDigits(next);
        inputRefs.current[index - 1]?.focus();
        e.preventDefault();
      }
      return;
    }

    if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      e.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  }

  function handleDigitPaste(index: number, e: ClipboardEvent<HTMLInputElement>) {
    e.preventDefault();
    const text = e.clipboardData?.getData('text') ?? '';
    applyPastedCode(text, index);
  }

  async function handleResendOtp() {
    if (!normalizedInitialUsername || !email.trim() || resendCooldown > 0 || isBusy) {
      return;
    }
    setFormError(null);
    setStatusMessage(null);

    try {
      const msg = await resendOtpMutation.mutateAsync({
        username: normalizedInitialUsername,
        email: email.trim(),
      });
      setDigits(Array(OTP_LENGTH).fill(''));
      setRemainingSeconds(OTP_VALIDITY_SECONDS);
      setResendCooldown(RESEND_COOLDOWN_SECONDS);
      setStatusMessage(msg || 'A new 6-digit verification code has been sent to your email.');
      inputRefs.current[0]?.focus();
    } catch (err) {
      setFormError(formatApiErrorMessage(err, getErrorMessageForCode('INTERNAL_ERROR')));
    }
  }

  async function submitOtpCode(code: string) {
    if (isBusy || isSubmittingRef.current) {
      return;
    }

    setFormError(null);
    setStatusMessage(null);

    if (isExpired) {
      setFormError('Your 6-digit verification code has expired. Please request a new code.');
      return;
    }

    const candidatePayload = {
      ...(normalizedInitialUsername ? { username: normalizedInitialUsername } : {}),
      email: email.trim(),
      otp: code,
    };

    const parsed = verifyOtpRequestSchema.safeParse(candidatePayload);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setFormError(firstIssue?.message || 'Enter the 6-digit verification code');
      if (code.length < OTP_LENGTH) {
        inputRefs.current[Math.min(code.length, OTP_LENGTH - 1)]?.focus();
      }
      return;
    }

    isSubmittingRef.current = true;
    try {
      const result = await verifyOtpMutation.mutateAsync(parsed.data);
      router.push(`/reset-password?token=${encodeURIComponent(result.resetToken)}`);
    } catch (err) {
      setFormError(formatApiErrorMessage(err, getErrorMessageForCode('INTERNAL_ERROR')));
      setDigits(Array(OTP_LENGTH).fill(''));
      inputRefs.current[0]?.focus();
    } finally {
      isSubmittingRef.current = false;
    }
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await submitOtpCode(otpValue);
  }

  return (
    <motion.form
      onSubmit={onSubmit}
      noValidate
      initial={false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-5"
    >
      {normalizedInitialEmail ? (
        <div className="flex items-start justify-between gap-3 rounded-2xl border border-[#23302B] bg-[#0B0F0E]/70 px-4 py-3 text-xs leading-relaxed text-[#A3B3AC]">
          <div className="space-y-0.5">
            <p className="text-[#D8E5DF]">
              Enter the 6-digit code sent to{' '}
              <span className="font-semibold text-[#F0F5F2]">{email}</span>
            </p>
            {normalizedInitialUsername && (
              <p className="text-[11px] text-[#6E8078]">
                Account: <span className="text-[#A3B3AC]">@{normalizedInitialUsername}</span>
              </p>
            )}
          </div>
          <Link
            href={
              normalizedInitialUsername
                ? `/forgot-password?username=${encodeURIComponent(normalizedInitialUsername)}`
                : '/forgot-password'
            }
            className="shrink-0 text-[11px] font-medium text-[#4CAF7D] hover:underline"
          >
            Change
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          <label htmlFor="verify-otp-email" className="block text-xs font-medium text-[#A3B3AC]">
            Work Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#6E8078]" />
            <input
              id="verify-otp-email"
              type="email"
              autoComplete="email"
              disabled={isBusy}
              value={email}
              onChange={(event) => {
                setFormError(null);
                setEmail(event.target.value);
              }}
              placeholder="name@company.com"
              className="h-12 w-full rounded-2xl border border-[#23302B] bg-[#0B0F0E]/90 pr-4 pl-11 text-sm text-[#F0F5F2] placeholder-[#6E8078] transition-colors outline-none focus:border-[#4CAF7D] disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-[#2E8B57]/45 bg-[#1F5C3A]/25 px-4 py-3 text-xs leading-relaxed text-[#D8E5DF]"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#4CAF7D]" />
          <span>{statusMessage}</span>
        </div>
      )}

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

      {/* Inbox / Spam hint */}
      <div className="flex items-start gap-2 rounded-2xl border border-[#23302B] bg-[#0B0F0E]/60 px-3.5 py-2.5 text-xs leading-relaxed text-[#A3B3AC]">
        <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#4CAF7D]" />
        <span>
          Please check your <strong className="font-medium text-[#D8E5DF]">Inbox</strong> or{' '}
          <strong className="font-medium text-[#D8E5DF]">Spam / Junk</strong> folder for the
          6-digit verification code.
        </span>
      </div>

      {/* 6-digit OTP boxes */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-[#A3B3AC]">6-Digit Verification Code</span>
          <span
            data-testid="otp-countdown"
            className={`inline-flex items-center gap-1 font-mono text-[11px] tabular-nums ${
              isExpired ? 'text-[#EF4444]' : remainingSeconds <= 60 ? 'text-[#F59E0B]' : 'text-[#4CAF7D]'
            }`}
          >
            <Clock className="h-3 w-3" />
            {isExpired ? 'Expired (00:00)' : `Expires in ${formatCountdown(remainingSeconds)}`}
          </span>
        </div>

        <div className="grid grid-cols-6 gap-2 sm:gap-2.5" role="group" aria-label="6-digit verification code">
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              maxLength={6}
              disabled={isBusy || isExpired}
              value={digit}
              aria-label={`OTP digit ${index + 1}`}
              onChange={(event) => handleDigitChange(index, event.target.value)}
              onKeyDown={(event) => handleDigitKeyDown(index, event)}
              onPaste={(event) => handleDigitPaste(index, event)}
              className="h-12 w-full rounded-xl border border-[#23302B] bg-[#0B0F0E]/90 text-center font-mono text-lg font-semibold text-[#F0F5F2] transition-colors outline-none focus:border-[#4CAF7D] disabled:cursor-not-allowed disabled:opacity-60"
            />
          ))}
        </div>

        {verifyOtpMutation.isPending && (
          <div
            role="status"
            className="flex items-center justify-center gap-2 pt-1 text-xs font-medium text-[#4CAF7D]"
          >
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Verifying code...</span>
          </div>
        )}

        {isExpired && (
          <p className="text-[11px] text-[#FCA5A5]">
            This 5-minute verification code has expired. Request a new code to continue.
          </p>
        )}
      </div>

      <div className="space-y-3 pt-1">
        <div className="flex items-center justify-between pt-0.5 text-xs">
          {normalizedInitialUsername ? (
            <button
              type="button"
              disabled={isBusy || resendCooldown > 0}
              onClick={handleResendOtp}
              className="inline-flex items-center gap-1.5 font-medium text-[#A3B3AC] transition-colors hover:text-[#4CAF7D] focus-visible:outline-none focus-visible:underline disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>
                {resendOtpMutation.isPending
                  ? 'Sending new code...'
                  : resendCooldown > 0
                    ? `Resend OTP in ${resendCooldown}s`
                    : 'Resend 6-digit OTP'}
              </span>
            </button>
          ) : (
            <Link
              href="/forgot-password"
              className="inline-flex items-center gap-1.5 font-medium text-[#A3B3AC] transition-colors hover:text-[#4CAF7D]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Request new code</span>
            </Link>
          )}

          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 font-medium text-[#A3B3AC] transition-colors hover:text-[#4CAF7D] focus-visible:outline-none focus-visible:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to sign in</span>
          </Link>
        </div>
      </div>
    </motion.form>
  );
}
