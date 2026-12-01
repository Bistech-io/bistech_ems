import type { ReactNode } from 'react';
import { FloatingFeedbackButton } from '@/components/layout/floating-feedback-button';
import { MobileAppHeader } from '@/components/layout/mobile-app-header';
import { Sidebar } from '@/components/layout/sidebar';
import { FirstLoginPasswordModal } from '@/features/auth/components/first-login-password-modal';

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-[#0B0F0E] text-[#F0F5F2] md:flex-row md:gap-5 md:p-4">
      <MobileAppHeader />
      <Sidebar />
      <main className="pb-safe-dock min-w-0 flex-1 px-3 pt-2 md:rounded-[2rem] md:border md:border-[#23302B]/70 md:bg-[#131A17]/40 md:p-7">
        <div className="min-h-full rounded-[1.75rem] border border-[#23302B]/70 bg-[#131A17]/40 p-4 sm:p-5 md:rounded-none md:border-0 md:bg-transparent md:p-0">
          {children}
        </div>
      </main>
      <FloatingFeedbackButton />
      <FirstLoginPasswordModal />
    </div>
  );
}

