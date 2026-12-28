import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { AuthProvider, SessionHydrationFallback } from '@/providers/auth-provider';
import { buildErrorEnvelope } from '@/mocks/scenarios';

const replaceMock = vi.fn();
let currentPathname = '/login';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: replaceMock,
  }),
  usePathname: () => currentPathname,
}));

const server = setupServer();

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  replaceMock.mockReset();
  currentPathname = '/login';
});
afterAll(() => server.close());

describe('AuthProvider public auth routes', () => {
  it('does not call /auth/me or redirect back to /login when navigating from /login to /forgot-password or other public auth routes', async () => {
    const meSpy = vi.fn();
    server.use(
      http.get('/api/v1/auth/me', () => {
        meSpy();
        return HttpResponse.json(
          buildErrorEnvelope('UNAUTHENTICATED', 'Authentication required'),
          { status: 401 },
        );
      }),
    );

    const { rerender } = render(
      <AuthProvider>
        <div>Auth Child</div>
      </AuthProvider>,
    );

    for (const route of ['/forgot-password', '/verify-otp', '/reset-password', '/accept-invite']) {
      currentPathname = route;
      rerender(
        <AuthProvider>
          <div>Auth Child</div>
        </AuthProvider>,
      );
      await new Promise((resolve) => setTimeout(resolve, 20));
    }

    expect(meSpy).not.toHaveBeenCalled();
    expect(replaceMock).not.toHaveBeenCalled();
  });

  it('still calls /auth/me and redirects to /login on protected routes when unauthenticated', async () => {
    server.use(
      http.get('/api/v1/auth/me', () =>
        HttpResponse.json(
          buildErrorEnvelope('UNAUTHENTICATED', 'Authentication required'),
          { status: 401 },
        ),
      ),
    );

    currentPathname = '/dashboard';
    render(
      <AuthProvider>
        <div>Dashboard Child</div>
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(replaceMock).toHaveBeenCalledWith('/login');
    });
  });
});

describe('AuthProvider deferred hydration', () => {
  it('leaves /auth/me to the server unless the fallback asks for it', async () => {
    const meSpy = vi.fn();
    server.use(
      http.get('/api/v1/auth/me', () => {
        meSpy();
        return HttpResponse.json(
          buildErrorEnvelope('UNAUTHENTICATED', 'Authentication required'),
          { status: 401 },
        );
      }),
    );
    currentPathname = '/dashboard';

    const { rerender } = render(
      <AuthProvider deferHydration>
        <div>Dashboard Child</div>
      </AuthProvider>,
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(meSpy).not.toHaveBeenCalled();

    rerender(
      <AuthProvider deferHydration>
        <SessionHydrationFallback />
      </AuthProvider>,
    );
    await waitFor(() => expect(replaceMock).toHaveBeenCalledWith('/login'));
    expect(meSpy).toHaveBeenCalledTimes(1);
  });
});
