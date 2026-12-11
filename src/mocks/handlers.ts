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

interface MockNotificationRow {
  id: string;
  type: string;
  title: string;
  body: string | null;
  payload: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
}

const INITIAL_MOCK_NOTIFICATIONS: MockNotificationRow[] = [
  {
    id: 'notif-mock-1',
    type: 'task.assigned',
    title: 'New task assigned: Q4 Release Checklist',
    body: 'Priority: high',
    payload: {
      taskId: 'task-mock-1',
      href: '/tasks?taskId=task-mock-1',
    },
    readAt: null,
    createdAt: '2026-12-10T09:30:00.000Z',
  },
  {
    id: 'notif-mock-2',
    type: 'team.member.added',
    title: 'Added to team: Core Platform Squad',
    body: 'Department: Engineering',
    payload: {
      teamId: 'team-mock-1',
      href: '/team',
    },
    readAt: '2026-12-10T08:00:00.000Z',
    createdAt: '2026-12-10T07:55:00.000Z',
  },
];

let mockNotifications: MockNotificationRow[] = INITIAL_MOCK_NOTIFICATIONS.map((item) => ({
  ...item,
  payload: { ...item.payload },
}));

interface MockNotificationPreferences {
  mutedCategories: string[];
  emailEnabled: boolean;
  digestMode: 'immediate' | 'daily' | 'off';
  availableCategories: string[];
}

const DEFAULT_MOCK_NOTIFICATION_PREFERENCES: MockNotificationPreferences = {
  mutedCategories: [],
  emailEnabled: true,
  digestMode: 'immediate',
  availableCategories: ['tasks', 'subtasks', 'teams', 'board', 'attendance', 'organization'],
};

let mockNotificationPreferences: MockNotificationPreferences = {
  ...DEFAULT_MOCK_NOTIFICATION_PREFERENCES,
  mutedCategories: [],
  availableCategories: [...DEFAULT_MOCK_NOTIFICATION_PREFERENCES.availableCategories],
};

interface MockRemoteDesk {
  employeeId: string;
  displayName: string;
  designation: string;
  fullName: string;
  orgUnitId: string | null;
  status: 'active' | 'brb' | 'in_call' | 'prayer' | 'lunch' | 'meeting' | 'dnd';
  statusUpdatedAt: string;
  brbUntil: string | null;
  talkText: string | null;
  talkUntil: string | null;
  note: string | null;
  noteExpiresAt: string | null;
  reservedAt: string;
  avatar: {
    genderSet: 'male' | 'female';
    hairStyle: 'small' | 'medium' | 'big' | 'female_long' | 'female_bun';
    hairColor: 'black' | 'dark_brown' | 'brown' | 'grey';
    headCovering: 'none' | 'tupi' | 'cap' | 'hijab' | 'orna';
    dressStyle: 'shirt' | 'tshirt' | 'panjabi' | 'kameez' | 'kurti' | 'abaya';
    dressColor: 'white' | 'sky' | 'navy' | 'maroon' | 'green' | 'mustard' | 'grey' | 'black';
    deskItems: Array<
      | 'plant'
      | 'coffee_mug'
      | 'table_lamp'
      | 'pen_pot'
      | 'clock'
      | 'calendar'
      | 'notebook_stack'
      | 'water_bottle'
      | 'rubiks_cube'
      | 'toy_car'
    >;
  };
}

let mockWorkspaceVersion = 1;
let mockWorkspaceDesks: MockRemoteDesk[] = [];
let mockWorkspaceAvatar: MockRemoteDesk['avatar'] = {
  genderSet: 'male',
  hairStyle: 'medium',
  hairColor: 'black',
  headCovering: 'none',
  dressStyle: 'shirt',
  dressColor: 'navy',
  deskItems: [],
};

function buildMockWorkspaceSnapshot() {
  return {
    version: mockWorkspaceVersion,
    serverNow: new Date().toISOString(),
    shift: { start: '10:00', end: '18:30', timezone: 'Asia/Dhaka' },
    zones:
      mockWorkspaceDesks.length > 0
        ? [
            { id: 'dept-eng', name: 'Engineering', parentId: null, sortOrder: 0 },
            { id: 'team-be', name: 'Backend', parentId: 'dept-eng', sortOrder: 0 },
          ]
        : [],
    desks: mockWorkspaceDesks,
  };
}

function matchesMockNotificationCategory(type: string, category: string): boolean {
  switch (category) {
    case 'tasks':
      return type.startsWith('task.') && !type.startsWith('task.sub_task');
    case 'subtasks':
      return type.startsWith('task.sub_task');
    case 'teams':
      return type.startsWith('team.');
    case 'board':
      return type.startsWith('board.') || type.startsWith('feedback.');
    case 'attendance':
      return type.startsWith('attendance.');
    case 'organization':
      return type.startsWith('organization.');
    case 'governance':
      return type.startsWith('rbac.') || type.startsWith('department.') || type.startsWith('employee.');
    case 'security':
      return type.startsWith('auth.') || type === 'user.account_status_changed';
    default:
      return true;
  }
}

export function resetMockSessionState() {
  state.authenticated = false;
  state.sessionData = null;
  state.csrfToken = 'mock-csrf-initial';
  state.shouldExpireNextMe = false;
  state.shouldFailRefresh = false;
  mockNotifications = INITIAL_MOCK_NOTIFICATIONS.map((item) => ({
    ...item,
    payload: { ...item.payload },
  }));
  mockNotificationPreferences = {
    ...DEFAULT_MOCK_NOTIFICATION_PREFERENCES,
    mutedCategories: [],
    availableCategories: [...DEFAULT_MOCK_NOTIFICATION_PREFERENCES.availableCategories],
  };
  mockWorkspaceVersion = 1;
  mockWorkspaceDesks = [];
  mockWorkspaceAvatar = {
    genderSet: 'male',
    hairStyle: 'medium',
    hairColor: 'black',
    headCovering: 'none',
    dressStyle: 'shirt',
    dressColor: 'navy',
    deskItems: [],
  };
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

  http.get('/api/v1/notifications/unread-count', ({ request }) => {
    const url = new URL(request.url);
    const versionParam = url.searchParams.get('workspaceVersion');
    const unreadCount = mockNotifications.filter((n) => !n.readAt).length;
    const data: Record<string, unknown> = { unreadCount };
    if (versionParam !== null && Number(versionParam) !== mockWorkspaceVersion) {
      data.workspace = buildMockWorkspaceSnapshot();
    }
    return HttpResponse.json({
      success: true,
      message: 'Unread notification count retrieved',
      data,
      meta: null,
    });
  }),

  http.get('/api/v1/notifications', ({ request }) => {
    const url = new URL(request.url);
    const unreadOnly = url.searchParams.get('unreadOnly') === 'true';
    const type = url.searchParams.get('type');
    const category = url.searchParams.get('category');
    const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
    const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit') ?? 20) || 20));

    const filtered = mockNotifications.filter((item) => {
      if (unreadOnly && item.readAt) return false;
      if (type && item.type !== type) return false;
      if (category && !matchesMockNotificationCategory(item.type, category)) return false;
      return true;
    });

    const total = filtered.length;
    const unreadCount = mockNotifications.filter((n) => !n.readAt).length;
    const items = filtered.slice((page - 1) * limit, page * limit);

    return HttpResponse.json({
      success: true,
      message: 'Notifications retrieved',
      data: items,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        unreadCount,
      },
    });
  }),

  http.patch('/api/v1/notifications/:id/read', ({ params }) => {
    const id = String(params.id);
    const target = mockNotifications.find((item) => item.id === id);
    if (!target) {
      return HttpResponse.json(buildErrorEnvelope('NOT_FOUND', 'Notification not found'), {
        status: ERROR_CODE_HTTP_STATUS.NOT_FOUND,
      });
    }
    const readAt = target.readAt ?? new Date().toISOString();
    target.readAt = readAt;
    return HttpResponse.json({
      success: true,
      message: 'Notification marked as read',
      data: { id: target.id, readAt },
      meta: null,
    });
  }),

  http.post('/api/v1/notifications/read-all', () => {
    const nowIso = new Date().toISOString();
    let updatedCount = 0;
    for (const item of mockNotifications) {
      if (!item.readAt) {
        item.readAt = nowIso;
        updatedCount += 1;
      }
    }
    return HttpResponse.json({
      success: true,
      message: 'All notifications marked as read',
      data: { updatedCount },
      meta: null,
    });
  }),

  http.get('/api/v1/notifications/preferences', () => {
    return HttpResponse.json({
      success: true,
      message: 'Notification preferences retrieved',
      data: mockNotificationPreferences,
      meta: null,
    });
  }),

  http.patch('/api/v1/notifications/preferences', async ({ request }) => {
    const body = (await request.json().catch(() => ({}))) as Partial<MockNotificationPreferences>;
    mockNotificationPreferences = {
      ...mockNotificationPreferences,
      ...(Array.isArray(body.mutedCategories) ? { mutedCategories: body.mutedCategories } : {}),
      ...(typeof body.emailEnabled === 'boolean' ? { emailEnabled: body.emailEnabled } : {}),
      ...(body.digestMode ? { digestMode: body.digestMode } : {}),
    };
    return HttpResponse.json({
      success: true,
      message: 'Notification preferences updated',
      data: mockNotificationPreferences,
      meta: null,
    });
  }),

  http.get('/api/v1/remote-workspace/board', () => {
    return HttpResponse.json({
      success: true,
      message: 'Remote workspace board retrieved',
      data: buildMockWorkspaceSnapshot(),
      meta: null,
    });
  }),

  http.post('/api/v1/remote-workspace/desk', () => {
    const employeeId = state.sessionData?.employeeId ?? '550e8400-e29b-41d4-a716-446655440099';
    const existing = mockWorkspaceDesks.find((d) => d.employeeId === employeeId);
    if (existing) {
      return HttpResponse.json({
        success: true,
        message: 'Remote desk reserved',
        data: { desk: existing, version: mockWorkspaceVersion },
        meta: null,
      });
    }
    const nowIso = new Date().toISOString();
    const created: MockRemoteDesk = {
      employeeId,
      displayName: state.sessionData?.user.name ?? 'Mehedi Alam',
      designation: 'Software Engineer',
      fullName: state.sessionData?.user.name ?? 'Mehedi Alam',
      orgUnitId: 'team-be',
      status: 'active',
      statusUpdatedAt: nowIso,
      brbUntil: null,
      talkText: null,
      talkUntil: null,
      note: null,
      noteExpiresAt: null,
      reservedAt: nowIso,
      avatar: { ...mockWorkspaceAvatar },
    };
    mockWorkspaceDesks = [...mockWorkspaceDesks, created];
    mockWorkspaceVersion += 1;
    return HttpResponse.json({
      success: true,
      message: 'Remote desk reserved',
      data: { desk: created, version: mockWorkspaceVersion },
      meta: null,
    });
  }),

  http.delete('/api/v1/remote-workspace/desk', () => {
    const employeeId = state.sessionData?.employeeId ?? '550e8400-e29b-41d4-a716-446655440099';
    const before = mockWorkspaceDesks.length;
    mockWorkspaceDesks = mockWorkspaceDesks.filter((d) => d.employeeId !== employeeId);
    if (mockWorkspaceDesks.length !== before) {
      mockWorkspaceVersion += 1;
    }
    return HttpResponse.json({
      success: true,
      message: 'Remote desk released',
      data: { desk: null, version: mockWorkspaceVersion },
      meta: null,
    });
  }),

  http.patch('/api/v1/remote-workspace/status', async ({ request }) => {
    const employeeId = state.sessionData?.employeeId ?? '550e8400-e29b-41d4-a716-446655440099';
    const body = (await request.json().catch(() => ({}))) as {
      status?: MockRemoteDesk['status'];
      brbMinutes?: number;
    };
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const desk = mockWorkspaceDesks.find((d) => d.employeeId === employeeId);
    if (!desk || !body.status) {
      return HttpResponse.json(
        buildErrorEnvelope('DESK_NOT_RESERVED', 'Reserve a remote desk first'),
        { status: 409 },
      );
    }
    desk.status = body.status;
    desk.statusUpdatedAt = nowIso;
    desk.brbUntil =
      body.status === 'brb' && body.brbMinutes
        ? new Date(now + body.brbMinutes * 60_000).toISOString()
        : null;
    mockWorkspaceVersion += 1;
    return HttpResponse.json({
      success: true,
      message: 'Remote desk status updated',
      data: { desk: { ...desk }, version: mockWorkspaceVersion },
      meta: null,
    });
  }),

  http.put('/api/v1/remote-workspace/talk', async ({ request }) => {
    const employeeId = state.sessionData?.employeeId ?? '550e8400-e29b-41d4-a716-446655440099';
    const body = (await request.json().catch(() => ({}))) as { text?: string; minutes?: number };
    const desk = mockWorkspaceDesks.find((d) => d.employeeId === employeeId);
    if (!desk || !body.text || !body.minutes) {
      return HttpResponse.json(
        buildErrorEnvelope('DESK_NOT_RESERVED', 'Reserve a remote desk first'),
        { status: 409 },
      );
    }
    desk.talkText = body.text.replace(/[\r\n]+/g, ' ').trim();
    desk.talkUntil = new Date(Date.now() + body.minutes * 60_000).toISOString();
    mockWorkspaceVersion += 1;
    return HttpResponse.json({
      success: true,
      message: 'Talk bubble updated',
      data: { desk: { ...desk }, version: mockWorkspaceVersion },
      meta: null,
    });
  }),

  http.delete('/api/v1/remote-workspace/talk', () => {
    const employeeId = state.sessionData?.employeeId ?? '550e8400-e29b-41d4-a716-446655440099';
    const desk = mockWorkspaceDesks.find((d) => d.employeeId === employeeId);
    if (!desk) {
      return HttpResponse.json(
        buildErrorEnvelope('DESK_NOT_RESERVED', 'Reserve a remote desk first'),
        { status: 409 },
      );
    }
    desk.talkText = null;
    desk.talkUntil = null;
    mockWorkspaceVersion += 1;
    return HttpResponse.json({
      success: true,
      message: 'Talk bubble cleared',
      data: { desk: { ...desk }, version: mockWorkspaceVersion },
      meta: null,
    });
  }),

  http.put('/api/v1/remote-workspace/note', async ({ request }) => {
    const employeeId = state.sessionData?.employeeId ?? '550e8400-e29b-41d4-a716-446655440099';
    const body = (await request.json().catch(() => ({}))) as {
      text?: string;
      expiresIn?: '1h' | '4h' | 'shift_end' | 'never';
    };
    const desk = mockWorkspaceDesks.find((d) => d.employeeId === employeeId);
    if (!desk || !body.text) {
      return HttpResponse.json(
        buildErrorEnvelope('DESK_NOT_RESERVED', 'Reserve a remote desk first'),
        { status: 409 },
      );
    }
    desk.note = body.text.replace(/[\r\n]+/g, ' ').trim();
    desk.noteExpiresAt =
      body.expiresIn === 'never'
        ? null
        : new Date(Date.now() + (body.expiresIn === '4h' ? 4 : 1) * 3_600_000).toISOString();
    mockWorkspaceVersion += 1;
    return HttpResponse.json({
      success: true,
      message: 'Desk note saved',
      data: { desk: { ...desk }, version: mockWorkspaceVersion },
      meta: null,
    });
  }),

  http.delete('/api/v1/remote-workspace/note', () => {
    const employeeId = state.sessionData?.employeeId ?? '550e8400-e29b-41d4-a716-446655440099';
    const desk = mockWorkspaceDesks.find((d) => d.employeeId === employeeId);
    if (!desk) {
      return HttpResponse.json(
        buildErrorEnvelope('DESK_NOT_RESERVED', 'Reserve a remote desk first'),
        { status: 409 },
      );
    }
    desk.note = null;
    desk.noteExpiresAt = null;
    mockWorkspaceVersion += 1;
    return HttpResponse.json({
      success: true,
      message: 'Desk note cleared',
      data: { desk: { ...desk }, version: mockWorkspaceVersion },
      meta: null,
    });
  }),

  http.get('/api/v1/remote-workspace/avatar', () => {
    return HttpResponse.json({
      success: true,
      message: 'Avatar preference retrieved',
      data: mockWorkspaceAvatar,
      meta: null,
    });
  }),

  http.put('/api/v1/remote-workspace/avatar', async ({ request }) => {
    const employeeId = state.sessionData?.employeeId ?? '550e8400-e29b-41d4-a716-446655440099';
    const body = (await request.json().catch(() => null)) as MockRemoteDesk['avatar'] | null;
    if (body) {
      mockWorkspaceAvatar = { ...body };
    }
    const desk = mockWorkspaceDesks.find((d) => d.employeeId === employeeId) ?? null;
    if (desk) {
      desk.avatar = { ...mockWorkspaceAvatar };
      mockWorkspaceVersion += 1;
    }
    return HttpResponse.json({
      success: true,
      message: 'Avatar preference saved',
      data: {
        avatar: mockWorkspaceAvatar,
        desk: desk ? { ...desk } : null,
        version: mockWorkspaceVersion,
      },
      meta: null,
    });
  }),
];
