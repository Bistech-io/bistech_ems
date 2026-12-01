import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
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

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
});
afterAll(() => server.close());

describe('Forgot & Reset Password Forms', () => {
  it('validates email, submits POST /auth/forgot-password, and shows generic confirmation', async () => {
    const user = userEvent.setup();
    let submittedEmail: string | null = null;

    server.use(
      http.post('/api/v1/auth/forgot-password', async ({ request }) => {
        const body = (await request.json()) as { email: string };
        submittedEmail = body.email;
        return HttpResponse.json({
          success: true,
          message: 'If an account with that email exists, a password reset link has been sent.',
          data: null,
          meta: null,
        });
      }),
    );

    render(
      <QueryProvider>
        <ForgotPasswordForm />
      </QueryProvider>,
    );

    await user.click(screen.getByRole('button', { name: /send reset link/i }));
    expect(await screen.findByText(/valid email is required/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/work email/i), 'siam@bistech.io');
    await user.click(screen.getByRole('button', { name: /send reset link/i }));

    expect(
      await screen.findByText(/if an account with that email exists, a password reset link has been sent/i),
    ).toBeInTheDocument();
    expect(submittedEmail).toBe('siam@bistech.io');
    expect(screen.getByRole('link', { name: /back to sign in/i })).toHaveAttribute('href', '/login');
  });

  it('displays rate limit error message on 429 response in ForgotPasswordForm', async () => {
    const user = userEvent.setup();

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

    await user.type(screen.getByLabelText(/work email/i), 'siam@bistech.io');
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

    // Mismatch check
    await user.type(screen.getByLabelText(/^new password$/i), 'StrongPass#2026');
    await user.type(screen.getByLabelText(/^confirm new password$/i), 'DifferentPass#2026');
    await user.click(screen.getByRole('button', { name: /reset password/i }));
    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();

    // Matching valid password submits token + newPassword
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
