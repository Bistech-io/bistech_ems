'use client';

import { usePathname } from 'next/navigation';
import { AuthThemeToggle } from './auth-theme-toggle';

function resolveHeaderCopy(pathname: string | null): {
  title: string;
  subtitle: string;
} {
  if (pathname?.startsWith('/forgot-password')) {
    return {
      title: 'Reset your password',
      subtitle: 'Enter your details to receive a verification code',
    };
  }
  if (pathname?.startsWith('/verify-otp')) {
    return {
      title: 'Enter verification code',
      subtitle: 'Check your email inbox for the 6-digit code',
    };
  }
  if (pathname?.startsWith('/reset-password')) {
    return {
      title: 'Create a new password',
      subtitle: 'Choose a strong password for your account',
    };
  }
  return {
    title: 'Welcome Back',
    subtitle: 'Sign in to your account to continue',
  };
}

export function AuthCardHeader() {
  const pathname = usePathname();
  const { title, subtitle } = resolveHeaderCopy(pathname);

  return (
    <div className="mb-6 flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="font-heading text-[24px] leading-tight font-bold tracking-[-0.025em] text-[#F0F5F2] sm:text-[26px]">
          {title}
        </h2>
        <p className="mt-1 text-[13px] leading-snug text-[#A3B3AC]">
          {subtitle}
        </p>
      </div>
      <AuthThemeToggle />
    </div>
  );
}
