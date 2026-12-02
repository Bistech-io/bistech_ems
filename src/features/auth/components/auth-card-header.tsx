'use client';

import { usePathname } from 'next/navigation';
import { AuthThemeToggle } from './auth-theme-toggle';

function resolveHeading(pathname: string | null): string {
  if (pathname?.startsWith('/forgot-password')) {
    return 'Reset your password';
  }
  if (pathname?.startsWith('/verify-otp')) {
    return 'Enter verification code';
  }
  if (pathname?.startsWith('/reset-password')) {
    return 'Create a new password';
  }
  return 'Sign in to your account';
}

export function AuthCardHeader() {
  const pathname = usePathname();
  const title = resolveHeading(pathname);

  return (
    <div className="mb-6 flex items-center justify-between gap-3">
      <h2 className="font-heading text-xl font-medium tracking-[-0.02em] text-[#D8E5DF] sm:text-2xl">
        {title}
      </h2>
      <AuthThemeToggle />
    </div>
  );
}
