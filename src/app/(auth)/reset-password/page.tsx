import { ResetPasswordForm } from '@/features/auth/components/reset-password-form';

export const instant = false;

interface ResetPasswordPageProps {
  searchParams: Promise<{ token?: string }>;
}

export default async function ResetPasswordPage({ searchParams }: ResetPasswordPageProps) {
  const params = await searchParams;
  return <ResetPasswordForm token={params.token} />;
}
