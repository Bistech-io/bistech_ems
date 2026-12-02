import { redirect } from 'next/navigation';
import { ForgotPasswordForm } from '@/features/auth/components/forgot-password-form';
import { getSession } from '@/lib/auth/session';

export const instant = false;

interface ForgotPasswordPageProps {
  searchParams: Promise<{ username?: string }>;
}

export default async function ForgotPasswordPage({ searchParams }: ForgotPasswordPageProps) {
  const session = await getSession();
  if (session) {
    redirect('/dashboard');
  }

  const params = await searchParams;
  return <ForgotPasswordForm initialUsername={params.username} />;
}
