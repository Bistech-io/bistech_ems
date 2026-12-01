import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { ForgotPasswordForm } from '@/features/auth/components/forgot-password-form';
import { ResetPasswordForm } from '@/features/auth/components/reset-password-form';
import { authHandlers } from '@/mocks/handlers';
import { buildErrorEnvelope } from '@/mocks/scenarios';
import { QueryProvider } from '@/providers/query-provider';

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
  storageMap.clear();
  server.resetHandlers();
});
afterAll(() => server.close());

describe('Forgot & Reset Password Forms', () => {
  it('auto-fills username from initialUsername or localStorage, validates fields, shows mismatch error, and sends reset link on match', async () => {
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
          message: 'Password reset link has been sent to your email address.',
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

    await user.click(screen.getByRole('button', { name: /send reset link/i }));
    expect(await screen.findByText(/valid email is required/i)).toBeInTheDocument();

    // Wrong email for username displays inline error
    await user.type(screen.getByLabelText(/work email/i), 'wrong@bistech.io');
    await user.click(screen.getByRole('button', { name: /send reset link/i }));
    expect(
      await screen.findAllByText(/wrong email address provided for this username/i),
    ).toHaveLength(2);

    // Matching email succeeds
    const emailInput = screen.getByLabelText(/work email/i);
    await user.clear(emailInput);
    await user.type(emailInput, 'siam@bistech.io');
    await user.click(screen.getByRole('button', { name: /send reset link/i }));

    expect(
      await screen.findByText(/password reset link has been sent to your email address/i),
    ).toBeInTheDocument();
    expect(submittedPayload).toEqual({ username: 'siam', email: 'siam@bistech.io' });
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
    await user.click(screen.getByRole('button', { name: /send reset link/i }));

    expect(
      await screen.findByText(/too many requests\. please wait a moment/i),
    ).toBeInTheDocument();
  });

  it('shows missing token notice and link when ResetPasswordForm has no token', () => {
    render(
      <QueryProvider>
        <ResetPasswordForm />
      </QueryProvider>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(/missing a token or is invalid/i);
    expect(screen.getByRole('link', { name: /request new reset link/i })).toHaveAttribute(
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

    await user.type(screen.getByLabelText(/^new password$/i), 'StrongPass#2026');
    await user.type(screen.getByLabelText(/^confirm new password$/i), 'DifferentPass#2026');
    await user.click(screen.getByRole('button', { name: /reset password/i }));
    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();

    const confirmInput = screen.getByLabelText(/^confirm new password$/i);
    await user.clear(confirmInput);
    await user.type(confirmInput, 'StrongPass#2026');
    await user.click(screen.getByRole('button', { name: /reset password/i }));

    await waitFor(() => {
      expect(capturedPayload).toEqual({
        token: 'raw-reset-token-abc',
        newPassword: 'StrongPass#2026',
      });
    });

    expect(await screen.findByText(/password reset successfully/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /continue to sign in/i })).toHaveAttribute(
      'href',
      '/login',
    );
  });
});
