import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { FirstLoginPasswordModal } from '@/features/auth/components/first-login-password-modal';
import * as authApi from '@/features/auth/api';
import * as attendanceApi from '@/features/attendance/api';
import { ApiError } from '@/lib/api/errors';

vi.mock('@/providers/auth-provider', () => ({
  useAuth: () => ({
    isAuthenticated: true,
    user: {
      userId: 'user-1',
      name: 'Tariq Hasan',
      username: 'tariq',
      email: 'tariq@bistech.io',
    },
    session: {
      employeeId: 'emp-1',
      user: {
        id: 'user-1',
        name: 'Tariq Hasan',
        username: 'tariq',
        email: 'tariq@bistech.io',
      },
    },
  }),
}));

describe('FirstLoginPasswordModal', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(attendanceApi, 'queryHasUserEverCheckedIn').mockResolvedValue(false);
    vi.spyOn(attendanceApi, 'postCheckIn').mockResolvedValue({} as never);
  });

  it('displays all strong-password requirements and keeps submit disabled until strength, identity, and match rules pass', async () => {
    const user = userEvent.setup();
    render(<FirstLoginPasswordModal />);

    expect(await screen.findByText(/set your password/i)).toBeInTheDocument();
    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/uppercase & lowercase letter/i)).toBeInTheDocument();
    expect(screen.getByText(/at least one number/i)).toBeInTheDocument();
    expect(screen.getByText(/at least one special character/i)).toBeInTheDocument();
    expect(screen.getByText(/cannot contain your name, username, or email/i)).toBeInTheDocument();

    const submitBtn = screen.getByRole('button', { name: /set password & check in/i });
    const newInput = screen.getByLabelText(/^new password$/i);
    const confirmInput = screen.getByLabelText(/^confirm password$/i);

    // 11-char lowercase password (what triggered 400 previously) keeps submit disabled
    await user.type(newInput, 'weakpassone');
    await user.type(confirmInput, 'weakpassone');
    expect(submitBtn).toBeDisabled();

    // Password containing identity token keeps submit disabled
    await user.clear(newInput);
    await user.clear(confirmInput);
    await user.type(newInput, 'TariqPass#2026');
    await user.type(confirmInput, 'TariqPass#2026');
    expect(submitBtn).toBeDisabled();

    // Strong valid password enables submit
    await user.clear(newInput);
    await user.clear(confirmInput);
    await user.type(newInput, 'StrongPass#2026');
    await user.type(confirmInput, 'StrongPass#2026');
    expect(submitBtn).toBeEnabled();
  });

  it('surfaces detailed server validation errors instead of bare "Validation failed"', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'resetPassword').mockRejectedValueOnce(
      new ApiError(
        'VALIDATION_ERROR',
        400,
        [{ field: 'newPassword', message: 'Password must include at least one special character' }],
        'req-1',
        'Validation failed',
      ),
    );

    render(<FirstLoginPasswordModal />);
    await screen.findByText(/set your password/i);

    await user.type(screen.getByLabelText(/^new password$/i), 'StrongPass#2026');
    await user.type(screen.getByLabelText(/^confirm password$/i), 'StrongPass#2026');
    await user.click(screen.getByRole('button', { name: /set password & check in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      /newPassword: Password must include at least one special character/i,
    );
  });

  it('submits strong password, checks in first time, and renders confirmation screen', async () => {
    const user = userEvent.setup();
    const resetSpy = vi.spyOn(authApi, 'resetPassword').mockResolvedValueOnce('Password reset successfully');
    const checkInSpy = vi.spyOn(attendanceApi, 'postCheckIn').mockResolvedValueOnce({} as never);

    render(<FirstLoginPasswordModal />);
    await screen.findByText(/set your password/i);

    await user.type(screen.getByLabelText(/^new password$/i), 'StrongPass#2026');
    await user.type(screen.getByLabelText(/^confirm password$/i), 'StrongPass#2026');
    await user.click(screen.getByRole('button', { name: /set password & check in/i }));

    await waitFor(() => {
      expect(resetSpy).toHaveBeenCalledWith({ newPassword: 'StrongPass#2026' });
      expect(checkInSpy).toHaveBeenCalledWith('First day check-in');
    });

    expect(await screen.findByText(/password set & checked in/i)).toBeInTheDocument();
  });
});
