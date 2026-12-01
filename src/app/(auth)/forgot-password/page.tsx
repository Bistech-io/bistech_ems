import { redirect } from 'next/navigation';
import { ForgotPasswordForm } from '@/features/auth/components/forgot-password-form';
import { getSession } from '@/lib/auth/session';

export const instant = false;

export default async function ForgotPasswordPage() {
  const session = await getSession();
  if (session) {
    redirect('/dashboard');
  }

  return <ForgotPasswordForm />;
}
