import { AttendanceQuickPopup } from '@/features/attendance/components/attendance-quick-popup';
import { FirstLoginPasswordModal } from '@/features/auth/components/first-login-password-modal';

/** The popup must stay first: it listens for the event the password modal sends when it opens. */
export function ShellOverlays() {
  return (
    <>
      <AttendanceQuickPopup />
      <FirstLoginPasswordModal />
    </>
  );
}
