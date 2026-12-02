import { http, HttpResponse } from 'msw';
import {
  authMeResponseSchema,
  ERROR_CODE_HTTP_STATUS,
  forgotPasswordRequestSchema,
  forgotPasswordResponseSchema,
  loginRequestSchema,
  loginResponseSchema,
  logoutResponseSchema,
  refreshResponseSchema,
  resetPasswordRequestSchema,
  resetPasswordResponseSchema,
  verifyOtpRequestSchema,
  verifyOtpResponseSchema,
  changePasswordRequestSchema,
  changePasswordResponseSchema,
  type AuthMeData,
} from '@ems/contracts';
import {
  buildAuthMePayload,
  buildErrorEnvelope,
  DEV_DEMO_PASSWORD,
  DEV_PASSWORD,
  MOCK_ACCOUNTS,
  resolveAccountForUsername,
} from './scenarios';

interface MockSessionState {
  authenticated: boolean;
  sessionData: AuthMeData | null;
  csrfToken: string;
  shouldExpireNextMe: boolean;
  shouldFailRefresh: boolean;
}

const state: MockSessionState = {
  authenticated: false,
  sessionData: null,
  csrfToken: 'mock-csrf-initial',
  shouldExpireNextMe: false,
  shouldFailRefresh: false,
};

function setMockSessionCookie(active: boolean) {
  if (typeof document === 'undefined') return;
  if (active) {
    document.cookie = 'ems_access=mock-session; path=/; SameSite=Lax';
  } else {
    document.cookie = 'ems_access=; path=/; Max-Age=0; SameSite=Lax';
  }
}

export function resetMockSessionState() {
  state.authenticated = false;
  state.sessionData = null;
  state.csrfToken = 'mock-csrf-initial';
  state.shouldExpireNextMe = false;
  state.shouldFailRefresh = false;
  setMockSessionCookie(false);
}

export const authHandlers = [
  http.post('/api/v1/auth/login', async ({ request }) => {
    const body = await request.json().catch(() => null);
    const parsedReq = loginRequestSchema.safeParse(body);

    if (!parsedReq.success) {
      return HttpResponse.json(
        buildErrorEnvelope('VALIDATION_ERROR', 'Invalid request payload', [
          { field: 'username', message: 'Enter a valid username' },
        ]),
        { status: ERROR_CODE_HTTP_STATUS.VALIDATION_ERROR },
      );
    }

    const { username, password } = parsedReq.data;
    const normalized = username.toLowerCase();

    if (normalized === MOCK_ACCOUNTS.locked) {
      return HttpResponse.json(
        buildErrorEnvelope('ACCOUNT_LOCKED', 'Account locked'),
        { status: ERROR_CODE_HTTP_STATUS.ACCOUNT_LOCKED },
      );
    }

    if (normalized === MOCK_ACCOUNTS.rateLimited) {
      return HttpResponse.json(
        buildErrorEnvelope('RATE_LIMITED', 'Too many login attempts'),
        {
          status: ERROR_CODE_HTTP_STATUS.RATE_LIMITED,
          headers: { 'Retry-After': '60' },
        },
      );
    }

    if (normalized === MOCK_ACCOUNTS.validationError) {
      return HttpResponse.json(
        buildErrorEnvelope('VALIDATION_ERROR', 'Validation error', [
          { field: 'username', message: 'This username is not allowed for this workspace' },
        ]),
        { status: ERROR_CODE_HTTP_STATUS.VALIDATION_ERROR },
      );
    }

    const expectedPassword =
      normalized === MOCK_ACCOUNTS.devDemo ? DEV_DEMO_PASSWORD : DEV_PASSWORD;

    if (password !== expectedPassword) {
      return HttpResponse.json(
        buildErrorEnvelope('INVALID_CREDENTIALS', 'Invalid username or password'),
        { status: ERROR_CODE_HTTP_STATUS.INVALID_CREDENTIALS },
      );
    }

    const account = resolveAccountForUsername(normalized);
    const nextCsrf = `mock-csrf-${Date.now()}`;
    const sessionData = buildAuthMePayload(normalized, account.name, account.roles, nextCsrf);

    state.authenticated = true;
    state.csrfToken = nextCsrf;
    state.sessionData = sessionData;
    state.shouldExpireNextMe =
      normalized === MOCK_ACCOUNTS.expiredRefreshOk || normalized === MOCK_ACCOUNTS.refreshFail;
    state.shouldFailRefresh = normalized === MOCK_ACCOUNTS.refreshFail;

    setMockSessionCookie(true);

    const payload = loginResponseSchema.parse({
      success: true,
      message: 'Signed in successfully',
      data: sessionData,
      meta: null,
    });

    return HttpResponse.json(payload, { status: 200 });
  }),

  http.get('/api/v1/auth/me', () => {
    if (!state.authenticated || !state.sessionData) {
      return HttpResponse.json(
        buildErrorEnvelope('UNAUTHENTICATED', 'Authentication required'),
        { status: ERROR_CODE_HTTP_STATUS.UNAUTHENTICATED },
      );
    }

    if (state.shouldExpireNextMe) {
      state.shouldExpireNextMe = false;
      return HttpResponse.json(
        buildErrorEnvelope('TOKEN_EXPIRED', 'Access token expired'),
        { status: ERROR_CODE_HTTP_STATUS.TOKEN_EXPIRED },
      );
    }

    const payload = authMeResponseSchema.parse({
      success: true,
      message: 'Session loaded',
      data: state.sessionData,
      meta: null,
    });

    return HttpResponse.json(payload, { status: 200 });
  }),

  http.post('/api/v1/auth/refresh', ({ request }) => {
    const csrfHeader = request.headers.get('X-CSRF-Token');
    if (!state.authenticated || !state.sessionData || state.shouldFailRefresh) {
      resetMockSessionState();
      return HttpResponse.json(
        buildErrorEnvelope('UNAUTHENTICATED', 'Refresh token invalid or expired'),
        { status: ERROR_CODE_HTTP_STATUS.UNAUTHENTICATED },
      );
    }

    if (!csrfHeader || csrfHeader !== state.csrfToken) {
      return HttpResponse.json(
        buildErrorEnvelope('CSRF_FAILED', 'CSRF token mismatch'),
        { status: ERROR_CODE_HTTP_STATUS.CSRF_FAILED },
      );
    }

    const nextCsrf = `mock-csrf-refreshed-${Date.now()}`;
    state.csrfToken = nextCsrf;
    state.sessionData = {
      ...state.sessionData,
      csrfToken: nextCsrf,
    };

    const payload = refreshResponseSchema.parse({
      success: true,
      message: 'Session refreshed',
      data: state.sessionData,
      meta: null,
    });

    return HttpResponse.json(payload, { status: 200 });
  }),

  http.post('/api/v1/auth/logout', ({ request }) => {
    const csrfHeader = request.headers.get('X-CSRF-Token');
    if (state.authenticated && (!csrfHeader || csrfHeader !== state.csrfToken)) {
      return HttpResponse.json(
        buildErrorEnvelope('CSRF_FAILED', 'CSRF token mismatch'),
        { status: ERROR_CODE_HTTP_STATUS.CSRF_FAILED },
      );
    }

    resetMockSessionState();

    const payload = logoutResponseSchema.parse({
      success: true,
      message: 'Signed out',
      data: null,
      meta: null,
    });

    return HttpResponse.json(payload, { status: 200 });
  }),

  http.post('/api/v1/auth/forgot-password', async ({ request }) => {
    const body = await request.json().catch(() => null);
    const parsedReq = forgotPasswordRequestSchema.safeParse(body);

    if (!parsedReq.success) {
      return HttpResponse.json(
        buildErrorEnvelope('VALIDATION_ERROR', 'Validation failed', [
          { field: 'email', message: 'Valid username and email are required' },
        ]),
        { status: ERROR_CODE_HTTP_STATUS.VALIDATION_ERROR },
      );
    }

    if (parsedReq.data.email.trim().toLowerCase() === 'wrong@bistech.io') {
      return HttpResponse.json(
        buildErrorEnvelope('VALIDATION_ERROR', 'Wrong email address provided for this username', [
          { field: 'email', message: 'Wrong email address provided for this username' },
        ]),
        { status: ERROR_CODE_HTTP_STATUS.BAD_REQUEST },
      );
    }

    const payload = forgotPasswordResponseSchema.parse({
      success: true,
      message: 'A 6-digit verification code has been sent to your email address.',
      data: null,
      meta: null,
    });

    return HttpResponse.json(payload, { status: 200 });
  }),

  http.post('/api/v1/auth/verify-otp', async ({ request }) => {
    const body = await request.json().catch(() => null);
    const parsedReq = verifyOtpRequestSchema.safeParse(body);

    if (!parsedReq.success) {
      return HttpResponse.json(
        buildErrorEnvelope('VALIDATION_ERROR', 'Validation failed', [
          { field: 'otp', message: 'Enter the 6-digit verification code' },
        ]),
        { status: ERROR_CODE_HTTP_STATUS.VALIDATION_ERROR },
      );
    }

    if (parsedReq.data.otp === '000000') {
      return HttpResponse.json(
        buildErrorEnvelope(
          'OTP_INVALID',
          'Invalid 6-digit verification code. You have 4 attempts remaining.',
        ),
        { status: ERROR_CODE_HTTP_STATUS.OTP_INVALID },
      );
    }

    if (parsedReq.data.otp === '999999') {
      return HttpResponse.json(
        buildErrorEnvelope('OTP_INVALID', 'Verification code has expired. Please request a new code.'),
        { status: ERROR_CODE_HTTP_STATUS.OTP_INVALID },
      );
    }

    const payload = verifyOtpResponseSchema.parse({
      success: true,
      message: 'OTP verified successfully',
      data: { resetToken: 'mock-verified-reset-token' },
      meta: null,
    });

    return HttpResponse.json(payload, { status: 200 });
  }),

  http.post('/api/v1/auth/reset-password', async ({ request }) => {
    const body = await request.json().catch(() => null);
    const parsedReq = resetPasswordRequestSchema.safeParse(body);

    if (!parsedReq.success) {
      return HttpResponse.json(
        buildErrorEnvelope('VALIDATION_ERROR', 'Password does not meet requirements', [
          { field: 'newPassword', message: 'Password must be strong and 8-128 characters' },
        ]),
        { status: ERROR_CODE_HTTP_STATUS.VALIDATION_ERROR },
      );
    }

    if (parsedReq.data.token === 'expired-or-invalid-token') {
      return HttpResponse.json(
        {
          success: false,
          error: {
            code: 'INVALID_TOKEN',
            message: 'Password reset link is invalid or has expired',
          },
          requestId: 'mock-req-id',
        },
        { status: 401 },
      );
    }

    const payload = resetPasswordResponseSchema.parse({
      success: true,
      message: 'Password reset successfully. Please log in with your new password.',
      data: null,
      meta: null,
    });

    return HttpResponse.json(payload, { status: 200 });
  }),

  http.post('/api/v1/auth/change-password', async ({ request }) => {
    const body = await request.json().catch(() => null);
    const parsedReq = changePasswordRequestSchema.safeParse(body);

    if (!parsedReq.success) {
      return HttpResponse.json(
        buildErrorEnvelope('VALIDATION_ERROR', 'Validation failed', [
          { field: 'currentPassword', message: 'Current password is required' },
          { field: 'newPassword', message: 'Password must be at least 8 characters' },
        ]),
        { status: ERROR_CODE_HTTP_STATUS.VALIDATION_ERROR },
      );
    }

    if (parsedReq.data.currentPassword === 'wrong-password') {
      return HttpResponse.json(
        buildErrorEnvelope('INVALID_CREDENTIALS', 'Current password is incorrect'),
        { status: ERROR_CODE_HTTP_STATUS.INVALID_CREDENTIALS },
      );
    }

    const payload = changePasswordResponseSchema.parse({
      success: true,
      message: 'Password changed successfully',
      data: null,
      meta: null,
    });

    return HttpResponse.json(payload, { status: 200 });
  }),

  http.get('/api/v1/organization/settings', () => {
    return HttpResponse.json({
      success: true,
      message: 'Organization settings retrieved',
      data: {
        timezone: 'Asia/Dhaka',
        workStart: '10:00',
        workEnd: '18:30',
        graceMinutes: 15,
        weekendDays: [5, 6],
        name: 'BisTech',
        slug: 'bistech',
      },
      meta: null,
    });
  }),
];
