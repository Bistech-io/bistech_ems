import { Suspense, type ReactNode } from 'react';
import { connection } from 'next/server';
import { AppShell } from '@/components/layout/app-shell';
import { getSession } from '@/lib/auth/session';
import { AuthProvider, SessionHydrationFallback } from '@/providers/auth-provider';

async function SessionHydratedShell({ children }: { children: ReactNode }) {
  // The session request is never cached and reads the clock, so keep it out of prerendering.
  await connection();
  const session = await getSession();

  if (!session) {
    return (
      <>
        <SessionHydrationFallback />
        <AppShell>{children}</AppShell>
      </>
    );
  }

  return (
    <AuthProvider initialSession={session}>
      <AppShell>{children}</AppShell>
    </AuthProvider>
  );
}

export default function AuthenticatedLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AppShell>{children}</AppShell>}>
      <SessionHydratedShell>{children}</SessionHydratedShell>
    </Suspense>
  );
}
