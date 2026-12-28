import {
  authMeResponseSchema,
  changePasswordResponseSchema,
  forgotPasswordResponseSchema,
  loginResponseSchema,
  logoutResponseSchema,
  refreshResponseSchema,
  resetPasswordResponseSchema,
  verifyOtpResponseSchema,
  type AuthMeData,
  type ChangePasswordRequest,
  type ForgotPasswordRequest,
  type LoginRequest,
  type ResetPasswordRequest,
  type VerifyOtpRequest,
} from '@ems/contracts';
import { apiRequest } from '@/lib/api/client';
import { clearCsrfToken, setCsrfToken } from '@/lib/api/csrf';

export async function login(payload: LoginRequest): Promise<AuthMeData> {
  const res = await apiRequest('/auth/login', {
    method: 'POST',
    body: payload,
    schema: loginResponseSchema,
    skipAuthRefresh: true,
  });
  setCsrfToken(res.data.csrfToken);
  return res.data;
}

export async function me(): Promise<AuthMeData> {
  const res = await apiRequest('/auth/me', {
    method: 'GET',
    schema: authMeResponseSchema,
  });
  setCsrfToken(res.data.csrfToken);
  return res.data;
}

export async function refresh(): Promise<AuthMeData> {
  const res = await apiRequest('/auth/refresh', {
    method: 'POST',
    schema: refreshResponseSchema,
    skipAuthRefresh: true,
  });
  setCsrfToken(res.data.csrfToken);
  return res.data;
}

export async function logout(): Promise<void> {
  try {
    await apiRequest('/auth/logout', {
      method: 'POST',
      schema: logoutResponseSchema,
      skipAuthRefresh: true,
    });
  } finally {
    clearCsrfToken();
  }
}

export async function forgotPassword(payload: ForgotPasswordRequest): Promise<string> {
  const res = await apiRequest('/auth/forgot-password', {
    method: 'POST',
    body: payload,
    schema: forgotPasswordResponseSchema,
    skipAuthRefresh: true,
  });
  return res.message;
}

export async function verifyOtp(payload: VerifyOtpRequest): Promise<{ resetToken: string }> {
  const res = await apiRequest('/auth/verify-otp', {
    method: 'POST',
    body: payload,
    schema: verifyOtpResponseSchema,
    skipAuthRefresh: true,
  });
  return res.data;
}

export async function resetPassword(payload: ResetPasswordRequest): Promise<string> {
  const res = await apiRequest('/auth/reset-password', {
    method: 'POST',
    body: payload,
    schema: resetPasswordResponseSchema,
    skipAuthRefresh: Boolean(payload.token),
  });
  return res.message;
}

export async function changePassword(payload: ChangePasswordRequest): Promise<string> {
  const res = await apiRequest('/auth/change-password', {
    method: 'POST',
    body: payload,
    schema: changePasswordResponseSchema,
  });
  return res.message;
}

/**
 * Fetch for this app's own route handlers, which need a valid session. If the access token has
 * expired, `me()` renews it and the request is repeated once.
 */
export async function fetchWithSession(input: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(input, init);
  if (response.status !== 401) return response;
  await me();
  return fetch(input, init);
}
