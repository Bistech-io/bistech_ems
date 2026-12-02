import { redirect } from 'next/navigation';
import { VerifyOtpForm } from '@/features/auth/components/verify-otp-form';
import { getSession } from '@/lib/auth/session';

export const instant = false;

interface VerifyOtpPageProps {
  searchParams: Promise<{ username?: string; email?: string }>;
}

export default async function VerifyOtpPage({ searchParams }: VerifyOtpPageProps) {
  const session = await getSession();
  if (session) {
    redirect('/dashboard');
  }

  const params = await searchParams;
  return <VerifyOtpForm initialUsername={params.username} initialEmail={params.email} />;
}
