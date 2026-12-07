import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setupServer } from 'msw/node';
import { LoginForm } from '@/features/auth/components/login-form';
import { getErrorMessageForCode } from '@/lib/api/errors';
import { authHandlers, resetMockSessionState } from '@/mocks/handlers';
import { buildErrorEnvelope, DEV_PASSWORD, MOCK_ACCOUNTS } from '@/mocks/scenarios';
import { AuthProvider } from '@/providers/auth-provider';
import { QueryProvider } from '@/providers/query-provider';

const replaceMock = vi.fn();
const refreshMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: replaceMock,
    refresh: refreshMock,
  }),
  usePathname: () => '/login',
}));

const server = setupServer(...authHandlers);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  resetMockSessionState();
  replaceMock.mockReset();
  refreshMock.mockReset();
  try {
    window.localStorage?.clear?.();
    window.sessionStorage?.clear?.();
  } catch {
    // Ignore when storage is unavailable
  }
});
afterAll(() => server.close());

function renderLoginForm(nextPath?: string) {
  return render(
    <QueryProvider>
      <AuthProvider>
        <LoginForm nextPath={nextPath} />
      </AuthProvider>
    </QueryProvider>,
  );
}

describe('LoginForm', () => {
  it('validates empty/invalid fields client-side with accessible errors', async () => {
    const user = userEvent.setup();
    renderLoginForm();

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText(/username is required/i)).toBeInTheDocument();
    expect(await screen.findByText(/password is required/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/username/i)).toHaveAttribute('aria-invalid', 'true');
  });

  it('toggles password visibility', async () => {
    const user = userEvent.setup();
    renderLoginForm();

    const passwordInput = screen.getByLabelText(/^password$/i);
    expect(passwordInput).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: /show password/i }));
    expect(passwordInput).toHaveAttribute('type', 'text');
  });

  it('renders mapped error messages for INVALID_CREDENTIALS, ACCOUNT_LOCKED, RATE_LIMITED, and VALIDATION_ERROR', async () => {
    const user = userEvent.setup();
    renderLoginForm();

    const usernameInput = screen.getByLabelText(/username/i);
    const passwordInput = screen.getByLabelText(/^password$/i);
    const submitBtn = screen.getByRole('button', { name: /sign in/i });

    // 1. Wrong password -> INVALID_CREDENTIALS
    await user.type(usernameInput, MOCK_ACCOUNTS.admin);
    await user.type(passwordInput, 'WrongPassword!');
    await user.click(submitBtn);
    expect(await screen.findByText(getErrorMessageForCode('INVALID_CREDENTIALS'))).toBeInTheDocument();

    // 2. Locked account -> ACCOUNT_LOCKED
    await user.clear(usernameInput);
    await user.type(usernameInput, MOCK_ACCOUNTS.locked);
    await user.click(submitBtn);
    expect(await screen.findByText(getErrorMessageForCode('ACCOUNT_LOCKED'))).toBeInTheDocument();

    // 3. Rate limited -> RATE_LIMITED
    await user.clear(usernameInput);
    await user.type(usernameInput, MOCK_ACCOUNTS.rateLimited);
    await user.click(submitBtn);
    expect(await screen.findByText(getErrorMessageForCode('RATE_LIMITED'))).toBeInTheDocument();

    // 4. Server field validation -> VALIDATION_ERROR mapped to username field
    await user.clear(usernameInput);
    await user.type(usernameInput, MOCK_ACCOUNTS.validationError);
    await user.click(submitBtn);
    expect(
      await screen.findByText(/this username is not allowed for this workspace/i),
    ).toBeInTheDocument();
  });

  it('submits valid credentials and redirects to safe nextPath or /dashboard', async () => {
    const user = userEvent.setup();
    renderLoginForm('/employees');

    await user.type(screen.getByLabelText(/username/i), MOCK_ACCOUNTS.admin);
    await user.type(screen.getByLabelText(/^password$/i), DEV_PASSWORD);
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/employees');
    });
  });

  it('renders Forgot password link forwarding typed username and omits demo buttons', async () => {
    const user = userEvent.setup();
    renderLoginForm();
    const forgotLink = screen.getByRole('link', { name: /forgot password\?/i });
    expect(forgotLink).toHaveAttribute('href', '/forgot-password');

    await user.type(screen.getByLabelText(/username/i), 'siam');
    expect(screen.getByRole('link', { name: /forgot password\?/i })).toHaveAttribute(
      'href',
      '/forgot-password?username=siam',
    );

    expect(screen.queryByText(/quick demo sign-in/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /super admin/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /hr manager/i })).not.toBeInTheDocument();
  });

  it('switches focus between username and password using ArrowDown, ArrowUp, and Enter', async () => {
    const user = userEvent.setup();
    renderLoginForm();

    const usernameInput = screen.getByLabelText(/username/i);
    const passwordInput = screen.getByLabelText(/^password$/i);

    usernameInput.focus();
    expect(usernameInput).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    expect(passwordInput).toHaveFocus();

    await user.keyboard('{ArrowUp}');
    expect(usernameInput).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(passwordInput).toHaveFocus();
  });

  it('displays server lockout countdown message when provided by backend', async () => {
    const user = userEvent.setup();
    server.use(
      http.post('*/api/v1/auth/login', () =>
        HttpResponse.json(
          buildErrorEnvelope(
            'ACCOUNT_LOCKED',
            'Account temporarily locked due to multiple failed login attempts. Please try again in 15 minutes.',
          ),
          { status: 401 },
        ),
      ),
    );

    renderLoginForm();
    await user.type(screen.getByLabelText(/username/i), 'ashik');
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPassword!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(
      await screen.findByText(/please try again in 15 minutes/i),
    ).toBeInTheDocument();
  });

  it('displays server remaining-attempts message after wrong credentials', async () => {
    const user = userEvent.setup();
    server.use(
      http.post('*/api/v1/auth/login', () =>
        HttpResponse.json(
          buildErrorEnvelope(
            'INVALID_CREDENTIALS',
            'Invalid username or password. 4 attempts remaining before a 15-minute lockout.',
          ),
          { status: 401 },
        ),
      ),
    );

    renderLoginForm();
    await user.type(screen.getByLabelText(/username/i), 'ashik');
    await user.type(screen.getByLabelText(/^password$/i), 'WrongPassword!');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(
      await screen.findByText(/4 attempts remaining before a 15-minute lockout/i),
    ).toBeInTheDocument();
  });

  it('respects Remember me toggle when saving or clearing last login username', async () => {
    const user = userEvent.setup();
    const store = new Map<string, string>([['ems_last_login_username', 'previous_user']]);
    const originalDescriptor = Object.getOwnPropertyDescriptor(window, 'localStorage');
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, val: string) => store.set(key, val),
        removeItem: (key: string) => store.delete(key),
        clear: () => store.clear(),
      },
    });

    try {
      renderLoginForm();

      const rememberCheckbox = screen.getByLabelText(/remember me/i);
      expect(rememberCheckbox).toBeChecked();

      await user.click(rememberCheckbox);
      expect(rememberCheckbox).not.toBeChecked();

      const usernameInput = screen.getByLabelText(/username/i);
      expect(usernameInput).toHaveValue('previous_user');
      await user.clear(usernameInput);
      await user.type(usernameInput, MOCK_ACCOUNTS.admin);
      await user.type(screen.getByLabelText(/^password$/i), DEV_PASSWORD);
      await user.click(screen.getByRole('button', { name: /sign in/i }));

      await waitFor(() => {
        expect(replaceMock).toHaveBeenCalledWith('/dashboard');
      });
      expect(store.get('ems_last_login_username')).toBeUndefined();
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(window, 'localStorage', originalDescriptor);
      }
    }
  });
});
