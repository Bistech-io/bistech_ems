import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { ForgotPasswordForm } from '@/features/auth/components/forgot-password-form';
import { ResetPasswordForm } from '@/features/auth/components/reset-password-form';
import { VerifyOtpForm } from '@/features/auth/components/verify-otp-form';
import { authHandlers } from '@/mocks/handlers';
import { buildErrorEnvelope } from '@/mocks/scenarios';
import { QueryProvider } from '@/providers/query-provider';

const pushMock = vi.fn();
const replaceMock = vi.fn();
const refreshMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: pushMock,
    replace: replaceMock,
    refresh: refreshMock,
  }),
  usePathname: () => '/forgot-password',
}));

const server = setupServer(...authHandlers);
const storageMap = new Map<string, string>();

beforeAll(() => {
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: vi.fn((key: string) => storageMap.get(key) ?? null),
      setItem: vi.fn((key: string, val: string) => {
        storageMap.set(key, String(val));
      }),
      removeItem: vi.fn((key: string) => {
        storageMap.delete(key);
      }),
      clear: vi.fn(() => {
        storageMap.clear();
      }),
    },
  });
  server.listen({ onUnhandledRequest: 'error' });
});
afterEach(() => {
  vi.useRealTimers();
  storageMap.clear();
  pushMock.mockReset();
  replaceMock.mockReset();
  refreshMock.mockReset();
  server.resetHandlers();
});
afterAll(() => server.close());

describe('Forgot, Verify OTP & Reset Password Forms', () => {
  it.each([
    ['ForgotPasswordForm', <ForgotPasswordForm key="forgot" />],
    ['ResetPasswordForm', <ResetPasswordForm key="reset" token="reset-token" />],
  ])('%s posts so a submit before hydration keeps values out of the URL', (_name, form) => {
    const { container } = render(<QueryProvider>{form}</QueryProvider>);

    expect(container.querySelector('form')).toHaveAttribute('method', 'post');
  });

  it('auto-fills username from initialUsername, validates mismatch, requests 6-digit OTP, and redirects to /verify-otp', async () => {
    const user = userEvent.setup();
    let submittedPayload: { username: string; email: string } | null = null;

    server.use(
      http.post('/api/v1/auth/forgot-password', async ({ request }) => {
        const body = (await request.json()) as { username: string; email: string };
        submittedPayload = body;
        if (body.email !== 'siam@bistech.io') {
          return HttpResponse.json(
            buildErrorEnvelope('VALIDATION_ERROR', 'Wrong email address provided for this username', [
              { field: 'email', message: 'Wrong email address provided for this username' },
            ]),
            { status: 400 },
          );
        }
        return HttpResponse.json({
          success: true,
          message: 'A 6-digit verification code has been sent to your email address.',
          data: null,
          meta: null,
        });
      }),
    );

    render(
      <QueryProvider>
        <ForgotPasswordForm initialUsername="siam" />
      </QueryProvider>,
    );

    const usernameInput = screen.getByLabelText(/username/i);
    expect(usernameInput).toHaveValue('siam');

    await user.click(screen.getByRole('button', { name: /send 6-digit otp/i }));
    expect(await screen.findByText(/valid email is required/i)).toBeInTheDocument();

    // Wrong email for username displays inline error
    await user.type(screen.getByLabelText(/work email/i), 'wrong@bistech.io');
    await user.click(screen.getByRole('button', { name: /send 6-digit otp/i }));
    expect(
      await screen.findAllByText(/wrong email address provided for this username/i),
    ).toHaveLength(2);

    // Matching email succeeds and redirects to /verify-otp
    const emailInput = screen.getByLabelText(/work email/i);
    await user.clear(emailInput);
    await user.type(emailInput, 'siam@bistech.io');
    await user.click(screen.getByRole('button', { name: /send 6-digit otp/i }));

    await waitFor(() => {
      expect(submittedPayload).toEqual({ username: 'siam', email: 'siam@bistech.io' });
      expect(pushMock).toHaveBeenCalledWith(
        '/verify-otp?username=siam&email=siam%40bistech.io',
      );
    });
    expect(screen.getByRole('link', { name: /back to sign in/i })).toHaveAttribute('href', '/login');
  });

  it('auto-fills username from stored login username when initialUsername is omitted and handles 429 rate limit', async () => {
    const user = userEvent.setup();
    storageMap.set('ems_last_login_username', 'cached_user');

    server.use(
      http.post('/api/v1/auth/forgot-password', () =>
        HttpResponse.json(
          buildErrorEnvelope('RATE_LIMITED', 'Too many requests. Please wait a moment and try again.'),
          { status: 429 },
        ),
      ),
    );

    render(
      <QueryProvider>
        <ForgotPasswordForm />
      </QueryProvider>,
    );

    expect(screen.getByLabelText(/username/i)).toHaveValue('cached_user');
    await user.type(screen.getByLabelText(/work email/i), 'cached@bistech.io');
    await user.click(screen.getByRole('button', { name: /send 6-digit otp/i }));

    expect(
      await screen.findByText(/too many requests\. please wait a moment/i),
    ).toBeInTheDocument();
  });

  it('supports typing and pasting 6-digit OTP, shows OTP_INVALID error, and redirects to /reset-password on match', async () => {
    const user = userEvent.setup();
    let verifiedPayload: { username?: string; email?: string; otp?: string } | null = null;

    server.use(
      http.post('/api/v1/auth/verify-otp', async ({ request }) => {
        const body = (await request.json()) as { username?: string; email?: string; otp?: string };
        verifiedPayload = body;
        if (body.otp === '000000') {
          return HttpResponse.json(
            buildErrorEnvelope('OTP_INVALID', 'Invalid 6-digit verification code. You have 4 attempts remaining.'),
            { status: 422 },
          );
        }
        return HttpResponse.json({
          success: true,
          message: 'OTP verified successfully',
          data: { resetToken: 'verified-otp-reset-token' },
          meta: null,
        });
      }),
    );

    render(
      <QueryProvider>
        <VerifyOtpForm initialUsername="siam" initialEmail="siam@bistech.io" />
      </QueryProvider>,
    );

    expect(screen.getByTestId('otp-countdown')).toHaveTextContent('Expires in 05:00');
    expect(screen.getByText(/check your/i)).toHaveTextContent(/inbox or spam \/ junk/i);
    expect(screen.queryByRole('button', { name: /verify otp/i })).not.toBeInTheDocument();
    const digit1 = screen.getByLabelText('OTP digit 1');

    // Paste wrong code 000000 -> auto-submits and displays OTP_INVALID banner
    await user.click(digit1);
    await user.paste('000000');

    expect(await screen.findByText(/you have 4 attempts remaining/i)).toBeInTheDocument();

    // Type valid code digit-by-digit -> auto-submits when all 6 digits are entered
    const digits = ['4', '8', '2', '9', '1', '0'];
    for (let i = 0; i < digits.length; i++) {
      const box = screen.getByLabelText(`OTP digit ${i + 1}`);
      await user.type(box, digits[i]);
    }

    await waitFor(() => {
      expect(verifiedPayload).toEqual({
        username: 'siam',
        email: 'siam@bistech.io',
        otp: '482910',
      });
      expect(pushMock).toHaveBeenCalledWith(
        '/reset-password?token=verified-otp-reset-token',
      );
    });
  });

  it('tracks 5-minute countdown expiry and 60s Resend OTP cooldown cleanly', async () => {
    vi.useFakeTimers();

    render(
      <QueryProvider>
        <VerifyOtpForm initialUsername="siam" initialEmail="siam@bistech.io" />
      </QueryProvider>,
    );

    const resendBtn = screen.getByRole('button', { name: /resend otp in 60s/i });
    expect(resendBtn).toBeDisabled();

    // Advance 60 seconds -> cooldown clears, 04:00 remains
    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(screen.getByTestId('otp-countdown')).toHaveTextContent('Expires in 04:00');
    const enabledResend = screen.getByRole('button', { name: /resend 6-digit otp/i });
    expect(enabledResend).toBeEnabled();

    // Advance remaining 240 seconds -> OTP expires at 00:00 and Verify OTP stays disabled
    act(() => {
      vi.advanceTimersByTime(240_000);
    });

    expect(screen.getByTestId('otp-countdown')).toHaveTextContent('Expired (00:00)');
    expect(screen.getByLabelText('OTP digit 1')).toBeDisabled();

    // Click Resend OTP with real timers restored for async fetch
    vi.useRealTimers();
    fireEvent.click(screen.getByRole('button', { name: /resend 6-digit otp/i }));

    expect(
      await screen.findByText(/a 6-digit verification code has been sent to your email address/i),
    ).toBeInTheDocument();
    expect(screen.getByTestId('otp-countdown')).toHaveTextContent('Expires in 05:00');
  });

  it('shows missing token notice and link when ResetPasswordForm has no token', () => {
    render(
      <QueryProvider>
        <ResetPasswordForm />
      </QueryProvider>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/session is missing or has expired/i);
    expect(screen.getByRole('link', { name: /request new verification code/i })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
  });

  it('validates password strength and submits token + newPassword to POST /auth/reset-password', async () => {
    const user = userEvent.setup();
    let capturedPayload: { token?: string; newPassword?: string } | null = null;

    server.use(
      http.post('/api/v1/auth/reset-password', async ({ request }) => {
        capturedPayload = (await request.json()) as { token?: string; newPassword?: string };
        return HttpResponse.json({
          success: true,
          message: 'Password reset successfully',
          data: null,
          meta: null,
        });
      }),
    );

    render(
      <QueryProvider>
        <ResetPasswordForm token="raw-reset-token-abc" />
      </QueryProvider>,
    );

    expect(screen.getByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(screen.queryByText(/uppercase & lowercase letter/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/at least one number/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/at least one special character/i)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/^new password$/i), 'simplepass');
    await user.type(screen.getByLabelText(/^confirm new password$/i), 'differentpass');
    await user.click(screen.getByRole('button', { name: /reset password/i }));
    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();

    const confirmInput = screen.getByLabelText(/^confirm new password$/i);
    await user.clear(confirmInput);
    await user.type(confirmInput, 'simplepass');
    await user.click(screen.getByRole('button', { name: /reset password/i }));

    await waitFor(() => {
      expect(capturedPayload).toEqual({
        token: 'raw-reset-token-abc',
        newPassword: 'simplepass',
      });
    });

    expect(await screen.findByText(/password reset successfully/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /continue to sign in/i })).toHaveAttribute(
      'href',
      '/login',
    );
  });
});
