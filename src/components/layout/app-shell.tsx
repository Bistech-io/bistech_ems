import type { ReactNode } from 'react';
import { FloatingFeedbackButton } from '@/components/layout/floating-feedback-button';
import { MobileAppHeader } from '@/components/layout/mobile-app-header';
import { OverlayScrollLockGuard } from '@/components/layout/scroll-lock-guard';
import { Sidebar } from '@/components/layout/sidebar';
import { AttendanceQuickPopup } from '@/features/attendance/components/attendance-quick-popup';
import { FirstLoginPasswordModal } from '@/features/auth/components/first-login-password-modal';

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col bg-[#0B0F0E] text-[#F0F5F2] md:flex-row md:gap-5 md:p-4">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col md:gap-4">
        <MobileAppHeader />
        <main className="app-shell-main pb-safe-dock mx-3 mt-1.5 min-w-0 flex-1 rounded-[1.5rem] p-4 sm:p-5 md:mx-0 md:mt-0 md:rounded-[2rem] md:p-7">
          {children}
        </main>
      </div>
      <FloatingFeedbackButton />
      <AttendanceQuickPopup />
      <FirstLoginPasswordModal />
      <OverlayScrollLockGuard />
    </div>
  );
}
