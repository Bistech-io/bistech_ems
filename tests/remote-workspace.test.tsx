import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { RemoteWorkIcon } from '@/components/ui/remote-work-icon';
import { getFilteredNavigation } from '@/config/navigation';
import { fetchUnreadNotificationCount } from '@/features/notifications/api';
import { RemoteWorkspaceView } from '@/features/remote-workspace/components/remote-workspace-view';
import {
  PLAYFUL_BRB_LINES,
  buildDeskAriaLabel,
  buildZoneTree,
  computeAnimationDelaySec,
  computeBrbDisplay,
  computeSleepAtMs,
  deriveVisualState,
  getActiveNoteText,
  getActiveTalkText,
  getEarliestTalkExpiryMs,
} from '@/features/remote-workspace/lib/workspace-logic';
import { getActiveWorkspacePingVersion } from '@/features/remote-workspace/lib/workspace-ping-bridge';
import type { BoardSnapshot, OrgZone, RemoteDesk, ShiftConfig } from '@/features/remote-workspace/types';
import { authHandlers, resetMockSessionState } from '@/mocks/handlers';
import { buildAuthMePayload } from '@/mocks/scenarios';
import { AuthProvider } from '@/providers/auth-provider';
import { QueryProvider } from '@/providers/query-provider';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
    push: vi.fn(),
  }),
  usePathname: () => '/remote-workspace',
}));

const EMPLOYEE_SESSION = buildAuthMePayload(
  'employee',
  'Mehedi Alam',
  ['employee'],
  'mock-csrf-rw',
);

const DEFAULT_AVATAR: RemoteDesk['avatar'] = {
  genderSet: 'male',
  hairStyle: 'medium',
  hairColor: 'black',
  headCovering: 'none',
  dressStyle: 'shirt',
  dressColor: 'navy',
  deskItems: [],
};

function makeAttendanceBoardResponse(checkedIn: boolean) {
  const nowIso = new Date().toISOString();
  const workDate = nowIso.slice(0, 10);
  return {
    success: true,
    message: 'Attendance board retrieved',
    data: {
      timezone: 'Asia/Dhaka',
      workStart: '10:00',
      graceMinutes: 15,
      workEnd: '18:30',
      from: workDate,
      to: workDate,
      today: {
        workDate,
        status: checkedIn ? 'present' : 'not_checked_in',
        checkInAt: checkedIn ? nowIso : null,
        checkOutAt: null,
        lateMinutes: 0,
        source: checkedIn ? 'web' : null,
      },
      summary: {
        presentDays: 10,
        lateDays: 0,
        absentDays: 0,
        expectedWorkingDays: 10,
        attendanceRatePercent: 100,
      },
      records: [],
    },
    meta: null,
  };
}

let mockCheckedIn = true;

const attendanceHandlers = [
  http.get('/api/v1/attendance/me', () => {
    return HttpResponse.json(makeAttendanceBoardResponse(mockCheckedIn));
  }),
];

const server = setupServer(...attendanceHandlers, ...authHandlers);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
beforeEach(() => {
  resetMockSessionState();
  mockCheckedIn = true;
});
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

describe('Remote Workspace Navigation', () => {
  it('places Remote Workspace directly below Public Board in Overview for every role', () => {
    const roles = ['super_admin', 'hr_manager', 'dept_head', 'employee'] as const;

    for (const role of roles) {
      const session = buildAuthMePayload(role, `User ${role}`, [role], 'csrf');
      const groups = getFilteredNavigation({
        userId: session.user.id,
        name: session.user.name,
        email: session.user.email ?? `${role}@bistech.io`,
        roles: session.roles,
        permissions: session.permissions,
      });

      const overview = groups.find((g) => g.id === 'overview');
      expect(overview).toBeDefined();
      const ids = overview!.items.map((item) => item.id);
      const boardIdx = ids.indexOf('board');
      const rwIdx = ids.indexOf('remote-workspace');
      expect(boardIdx).toBeGreaterThanOrEqual(0);
      expect(rwIdx).toBe(boardIdx + 1);
      expect(overview!.items[rwIdx].icon).toBe(RemoteWorkIcon);

      const rwItem = overview!.items[rwIdx]!;
      expect(rwItem.label).toBe('Remote Workspace');
      expect(rwItem.href).toBe('/remote-workspace');
    }
  });
});

describe('Remote Workspace Pure Logic Helpers', () => {
  const dhakaShift: ShiftConfig = {
    start: '10:00',
    end: '18:30',
    timezone: 'Asia/Dhaka',
  };

  it('derives sleeping 30 minutes after shift end and wakes when statusUpdatedAt moves past threshold', () => {
    // 10:30 AM Dhaka = 04:30 UTC; shift end + 30m = 19:00 Dhaka = 13:00 UTC
    const statusAt = '2026-12-10T04:30:00.000Z';
    const sleepAt = computeSleepAtMs(statusAt, dhakaShift);
    expect(new Date(sleepAt).toISOString()).toBe('2026-12-10T13:00:00.000Z');

    // 1 minute before sleep -> still active
    expect(
      deriveVisualState(
        { status: 'active', statusUpdatedAt: statusAt },
        dhakaShift,
        Date.parse('2026-12-10T12:59:00.000Z'),
      ),
    ).toBe('active');

    // At 19:00 Dhaka -> sleeping
    expect(
      deriveVisualState(
        { status: 'in_call', statusUpdatedAt: statusAt },
        dhakaShift,
        Date.parse('2026-12-10T13:00:00.000Z'),
      ),
    ).toBe('sleeping');

    // Working late: updating status at 19:05 Dhaka (13:05 UTC) wakes up until next day's 19:00 Dhaka
    const lateWakeAt = '2026-12-10T13:05:00.000Z';
    const nextSleepAt = computeSleepAtMs(lateWakeAt, dhakaShift);
    expect(new Date(nextSleepAt).toISOString()).toBe('2026-12-11T13:00:00.000Z');
    expect(
      deriveVisualState(
        { status: 'active', statusUpdatedAt: lateWakeAt },
        dhakaShift,
        Date.parse('2026-12-10T14:00:00.000Z'),
      ),
    ).toBe('active');
  });

  it('handles cross-midnight shifts for sleeping threshold', () => {
    const nightShift: ShiftConfig = {
      start: '22:00',
      end: '06:00',
      timezone: 'Asia/Dhaka',
    };
    // 23:00 Dhaka Dec 10 = 17:00 UTC Dec 10 -> next 06:30 Dhaka is Dec 11 00:30 UTC
    const statusAt = '2026-12-10T17:00:00.000Z';
    const sleepAt = computeSleepAtMs(statusAt, nightShift);
    expect(new Date(sleepAt).toISOString()).toBe('2026-12-11T00:30:00.000Z');

    expect(
      deriveVisualState(
        { status: 'active', statusUpdatedAt: statusAt },
        nightShift,
        Date.parse('2026-12-11T00:29:00.000Z'),
      ),
    ).toBe('active');
    expect(
      deriveVisualState(
        { status: 'active', statusUpdatedAt: statusAt },
        nightShift,
        Date.parse('2026-12-11T00:30:00.000Z'),
      ),
    ).toBe('sleeping');
  });

  it('formats BRB countdown rounded up (never 0 min) and switches to a deterministic playful line on expiry', () => {
    const until = '2026-12-10T10:10:00.000Z';

    // 1 second left -> rounds up to 1 min
    const almostDone = computeBrbDisplay('emp-1', until, Date.parse('2026-12-10T10:09:59.000Z'));
    expect(almostDone).toEqual({
      remainingMinutes: 1,
      signText: 'Back in 1 min',
      isPlayful: false,
    });

    // 6 min 10 sec left -> rounds up to 7 min
    const mid = computeBrbDisplay('emp-1', until, Date.parse('2026-12-10T10:03:50.000Z'));
    expect(mid.signText).toBe('Back in 7 min');

    // Small RTT clock-skew jitter (10 min + 300ms) -> still shows "Back in 10 min", never "11 min"
    const jittered = computeBrbDisplay('emp-1', until, Date.parse('2026-12-10T09:59:59.700Z'));
    expect(jittered.signText).toBe('Back in 10 min');

    // Expired -> deterministic playful line from fixed list
    const expired1 = computeBrbDisplay('emp-1', until, Date.parse('2026-12-10T10:10:00.000Z'));
    const expired2 = computeBrbDisplay('emp-1', until, Date.parse('2026-12-10T10:15:00.000Z'));
    expect(expired1.isPlayful).toBe(true);
    expect(expired1.signText).toBe(expired2.signText);
    expect(PLAYFUL_BRB_LINES).toContain(expired1.signText);
  });

  it('computes deterministic animation delay in [-12, 0) and filters expired talks/notes', () => {
    const delayA = computeAnimationDelaySec('emp-abc');
    const delayA2 = computeAnimationDelaySec('emp-abc');
    expect(delayA).toBe(delayA2);
    expect(delayA).toBeGreaterThan(-12);
    expect(delayA).toBeLessThanOrEqual(0);

    const now = Date.parse('2026-12-10T10:05:00.000Z');
    expect(
      getActiveTalkText({ talkText: 'Hello!', talkUntil: '2026-12-10T10:06:00.000Z' }, now),
    ).toBe('Hello!');
    expect(
      getActiveTalkText({ talkText: 'Old!', talkUntil: '2026-12-10T10:05:00.000Z' }, now),
    ).toBeNull();

    expect(getActiveNoteText({ note: 'Permanent note', noteExpiresAt: null }, now)).toBe(
      'Permanent note',
    );
    expect(
      getActiveNoteText({ note: 'Expired note', noteExpiresAt: '2026-12-10T10:00:00.000Z' }, now),
    ).toBeNull();

    const earliest = getEarliestTalkExpiryMs(
      [
        {
          employeeId: 'e1',
          displayName: 'A',
          designation: 'Dev',
          fullName: 'A',
          orgUnitId: null,
          status: 'active',
          statusUpdatedAt: '2026-12-10T10:00:00.000Z',
          brbUntil: null,
          talkText: 'Later',
          talkUntil: '2026-12-10T10:12:00.000Z',
          note: null,
          noteExpiresAt: null,
          reservedAt: '2026-12-10T09:00:00.000Z',
          avatar: DEFAULT_AVATAR,
        },
        {
          employeeId: 'e2',
          displayName: 'B',
          designation: 'Dev',
          fullName: 'B',
          orgUnitId: null,
          status: 'active',
          statusUpdatedAt: '2026-12-10T10:00:00.000Z',
          brbUntil: null,
          talkText: 'Sooner',
          talkUntil: '2026-12-10T10:07:00.000Z',
          note: null,
          noteExpiresAt: null,
          reservedAt: '2026-12-10T09:05:00.000Z',
          avatar: DEFAULT_AVATAR,
        },
      ],
      now,
    );
    expect(earliest).toBe(Date.parse('2026-12-10T10:07:00.000Z'));
  });

  it('builds nested hierarchy zones, hides empty branches, sorts desks by reservedAt, and appends General zone', () => {
    const zones: OrgZone[] = [
      { id: 'dept-eng', name: 'Engineering', parentId: null, sortOrder: 0 },
      { id: 'team-be', name: 'Backend', parentId: 'dept-eng', sortOrder: 0 },
      { id: 'team-fe', name: 'Frontend', parentId: 'dept-eng', sortOrder: 1 },
      { id: 'dept-hr', name: 'HR', parentId: null, sortOrder: 1 },
    ];

    const desks: RemoteDesk[] = [
      {
        employeeId: 'e-late',
        displayName: 'Nadia',
        designation: 'BE Dev',
        fullName: 'Nadia Rahman',
        orgUnitId: 'team-be',
        status: 'active',
        statusUpdatedAt: '2026-12-10T09:00:00.000Z',
        brbUntil: null,
        talkText: null,
        talkUntil: null,
        note: null,
        noteExpiresAt: null,
        reservedAt: '2026-12-10T09:15:00.000Z',
        avatar: DEFAULT_AVATAR,
      },
      {
        employeeId: 'e-early',
        displayName: 'Saad',
        designation: 'BE Lead',
        fullName: 'Saad Ferozee',
        orgUnitId: 'team-be',
        status: 'active',
        statusUpdatedAt: '2026-12-10T09:00:00.000Z',
        brbUntil: null,
        talkText: null,
        talkUntil: null,
        note: null,
        noteExpiresAt: null,
        reservedAt: '2026-12-10T09:05:00.000Z',
        avatar: DEFAULT_AVATAR,
      },
      {
        employeeId: 'e-gen',
        displayName: 'Tanvir',
        designation: 'Advisor',
        fullName: 'Tanvir Hasan',
        orgUnitId: null,
        status: 'lunch',
        statusUpdatedAt: '2026-12-10T09:00:00.000Z',
        brbUntil: null,
        talkText: null,
        talkUntil: null,
        note: null,
        noteExpiresAt: null,
        reservedAt: '2026-12-10T09:10:00.000Z',
        avatar: DEFAULT_AVATAR,
      },
    ];

    const { roots, unitPathByZoneId } = buildZoneTree(zones, desks);

    // HR and Frontend have no desks -> hidden
    expect(roots.map((r) => r.name)).toEqual(['Engineering', 'General']);
    expect(roots[0]!.totalDeskCount).toBe(2);
    expect(roots[0]!.children.map((c) => c.name)).toEqual(['Backend']);
    // Desks ordered by reservedAt ascending
    expect(roots[0]!.children[0]!.desks.map((d) => d.employeeId)).toEqual(['e-early', 'e-late']);
    expect(roots[1]!.isGeneral).toBe(true);
    expect(roots[1]!.desks.map((d) => d.employeeId)).toEqual(['e-gen']);
    expect(unitPathByZoneId.get('team-be')).toBe('Engineering › Backend');

    const label = buildDeskAriaLabel({
      desk: desks[1]!,
      visualState: 'brb',
      unitPath: 'Engineering › Backend',
      brbMinutes: 5,
      talkText: 'Grabbing coffee',
      noteText: 'PR #12 ready',
    });
    expect(label).toContain('Saad, BE Lead, Engineering › Backend, Be right back, back in 5 minutes.');
    expect(label).toContain('Saying: Grabbing coffee');
    expect(label).toContain('Note: PR #12 ready');
  });
});

describe('RemoteWorkspaceView Integration', () => {
  function renderWorkspace() {
    return render(
      <QueryProvider>
        <AuthProvider initialSession={EMPLOYEE_SESSION}>
          <RemoteWorkspaceView />
        </AuthProvider>
      </QueryProvider>,
    );
  }

  it('disables Reserve button with hint when not checked in, and unlocks after check-in event', async () => {
    mockCheckedIn = false;
    renderWorkspace();

    expect(await screen.findByText(/no one is in the office yet/i)).toBeInTheDocument();
    expect(screen.getByText(/check in to reserve a desk/i)).toBeInTheDocument();

    const reserveBtn = screen.getByRole('button', { name: /reserve remote desk/i });
    expect(reserveBtn).toBeDisabled();

    // Simulate AttendanceQuickPopup check-in event
    act(() => {
      window.dispatchEvent(
        new CustomEvent('ems:attendance-checked-in', { detail: { mode: 'check-in' } }),
      );
    });

    await waitFor(() => {
      expect(screen.queryByText(/check in to reserve a desk/i)).not.toBeInTheDocument();
    });
    const reserveButtons = screen.getAllByRole('button', { name: /reserve remote desk/i });
    expect(reserveButtons[0]).toBeEnabled();
  });

  it('reserves a desk, updates status/BRB, posts/clears talk and note, customizes avatar across gender switch, and releases desk', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    // Wait for empty state & checked-in ready
    expect(await screen.findByText(/no one is in the office yet/i)).toBeInTheDocument();
    const reserveBtn = screen.getAllByRole('button', { name: /reserve remote desk/i })[0]!;
    await waitFor(() => expect(reserveBtn).toBeEnabled());

    // 1. Reserve desk -> loads Engineering > Backend zone and renders DeskCard
    await user.click(reserveBtn);

    expect(await screen.findByRole('heading', { name: 'Engineering' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Backend' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /release desk/i })).toBeInTheDocument();

    // 2. Set BRB status with 15 min preset
    await user.click(screen.getByRole('button', { name: /be right back/i }));
    await user.click(screen.getByRole('button', { name: '15 min' }));
    await user.click(screen.getByRole('button', { name: /set brb/i }));

    await waitFor(() => {
      expect(screen.getByText(/Back in 15 min/i)).toBeInTheDocument();
    });

    // 3. Switch to Lunch status
    await user.click(screen.getByRole('button', { name: /^lunch$/i }));
    await waitFor(() => {
      const statusGroup = screen.getByRole('group', { name: /set desk status/i });
      expect(within(statusGroup).getByRole('button', { name: /^lunch$/i })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
    });

    // 4. Say something (talk bubble) and then clear it
    await user.click(screen.getByRole('button', { name: /say something/i }));
    const talkInput = screen.getByLabelText(/say something to the office/i);
    await user.type(talkInput, 'Reviewing PR #42');
    await user.click(screen.getByRole('button', { name: '10m' }));
    await user.click(screen.getByRole('button', { name: /^say$/i }));

    await waitFor(() => {
      expect(screen.getByText(/Saying “Reviewing PR #42”/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /say something/i }));
    await user.click(screen.getByRole('button', { name: /^clear$/i }));
    await waitFor(() => {
      expect(screen.queryByText(/Saying “Reviewing PR #42”/i)).not.toBeInTheDocument();
    });

    // 5. Save desk note and remove it
    await user.click(screen.getByRole('button', { name: /desk note/i }));
    const noteInput = screen.getByLabelText(/sticky note on your desk/i);
    await user.type(noteInput, 'Deploying to staging');
    await user.click(screen.getByRole('button', { name: '4 hours' }));
    await user.click(screen.getByRole('button', { name: /save note/i }));

    await waitFor(() => {
      expect(screen.getByText(/note pinned on desk/i)).toBeInTheDocument();
    });

    // 5b. Hover desk -> zooms ONLY sticky note; Click -> opens enlarged DeskDetailModal without avatar tags
    const ownDeskTrigger = screen.getByRole('button', { name: /Mehedi Alam, Software Engineer/i });
    await user.hover(ownDeskTrigger);
    const hoverSticky = screen.getByRole('tooltip');
    expect(within(hoverSticky).getByText('Deploying to staging')).toBeInTheDocument();
    expect(within(hoverSticky).queryByText(/Mehedi Alam/i)).not.toBeInTheDocument();
    await user.unhover(ownDeskTrigger);

    await user.click(ownDeskTrigger);
    const deskDialog = await screen.findByRole('dialog', { name: /Mehedi Alam desk details/i });
    expect(within(deskDialog).getAllByText('Deploying to staging').length).toBeGreaterThanOrEqual(2);
    expect(within(deskDialog).getByText('Desk note')).toBeInTheDocument();
    expect(within(deskDialog).queryByText(/desk & avatar details/i)).not.toBeInTheDocument();
    expect(within(deskDialog).getByRole('img', { name: /Mehedi Alam/i })).toBeInTheDocument();
    await user.click(within(deskDialog).getByRole('button', { name: /close desk details/i }));
    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: /Mehedi Alam desk details/i }),
      ).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /desk note/i }));
    await user.click(screen.getByRole('button', { name: /remove note/i }));
    await waitFor(() => {
      expect(screen.queryByText(/note pinned on desk/i)).not.toBeInTheDocument();
    });

    // 6. Open Avatar Builder, switch Male -> Female (verifying female options replace male-only ones), pick Hijab + Coffee mug, and Save
    let savedAvatarPayload: Record<string, unknown> | null = null;
    server.use(
      http.put('/api/v1/remote-workspace/avatar', async ({ request }) => {
        savedAvatarPayload = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({
          success: true,
          message: 'Avatar preference saved',
          data: {
            avatar: savedAvatarPayload,
            desk: {
              employeeId: EMPLOYEE_SESSION.employeeId,
              displayName: 'Mehedi Alam',
              designation: 'Software Engineer',
              fullName: 'Mehedi Alam',
              orgUnitId: 'team-be',
              status: 'lunch',
              statusUpdatedAt: new Date().toISOString(),
              brbUntil: null,
              talkText: null,
              talkUntil: null,
              note: null,
              noteExpiresAt: null,
              reservedAt: new Date().toISOString(),
              avatar: savedAvatarPayload,
            },
            version: 99,
          },
          meta: null,
        });
      }),
    );

    await user.click(screen.getByRole('button', { name: /^avatar$/i }));
    const dialog = await screen.findByRole('dialog', { name: /customize remote workspace avatar/i });

    // Switch to Female -> resets hairStyle/headCovering/dressStyle to female defaults (female_long, none, kameez)
    await user.click(within(dialog).getByRole('radio', { name: 'Female' }));
    expect(within(dialog).queryByRole('button', { name: 'Tupi' })).not.toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Hijab' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Kameez' })).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Hijab' }));
    await user.click(within(dialog).getByRole('button', { name: 'Coffee mug' }));
    await user.click(within(dialog).getByRole('button', { name: 'Desk clock' }));
    await user.click(within(dialog).getByRole('button', { name: 'Calendar' }));
    await user.click(within(dialog).getByRole('button', { name: 'Pile of notebooks' }));
    expect(within(dialog).getByRole('button', { name: 'Water bottle' })).toBeDisabled();
    await user.click(within(dialog).getByRole('button', { name: /save avatar/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /customize remote workspace avatar/i })).not.toBeInTheDocument();
    });
    expect(savedAvatarPayload).toMatchObject({
      genderSet: 'female',
      hairStyle: 'female_long',
      headCovering: 'hijab',
      dressStyle: 'kameez',
      deskItems: ['coffee_mug', 'clock', 'calendar', 'notebook_stack'],
    });

    // 7. Toggle List view and back to Office view
    await user.click(screen.getByRole('button', { name: /list/i }));
    expect(screen.getByText(/\(You\)/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /office/i }));

    // 8. Release desk -> returns to empty floor
    await user.click(screen.getByRole('button', { name: /release desk/i }));
    expect(await screen.findByText(/no one is in the office yet/i)).toBeInTheDocument();
  });

  it('pauses animations via .rw-paused on tab visibilitychange and piggybacks on notification ping only while mounted', async () => {
    const pingUrls: string[] = [];

    const updatedSnapshot: BoardSnapshot = {
      version: 5,
      serverNow: '2026-12-10T06:00:00.000Z',
      shift: { start: '10:00', end: '18:30', timezone: 'Asia/Dhaka' },
      zones: [{ id: 'dept-eng', name: 'Engineering', parentId: null, sortOrder: 0 }],
      desks: [
        {
          employeeId: 'emp-colleague-1',
          displayName: 'Farhan',
          designation: 'Staff Engineer',
          fullName: 'Farhan Ahmed',
          orgUnitId: 'dept-eng',
          status: 'in_call',
          statusUpdatedAt: '2026-12-10T05:30:00.000Z',
          brbUntil: null,
          talkText: 'Syncing with QA',
          talkUntil: '2026-12-10T06:10:00.000Z',
          note: null,
          noteExpiresAt: null,
          reservedAt: '2026-12-10T04:00:00.000Z',
          avatar: DEFAULT_AVATAR,
        },
      ],
    };

    server.use(
      http.get('/api/v1/notifications/unread-count', ({ request }) => {
        pingUrls.push(request.url);
        const url = new URL(request.url);
        const version = url.searchParams.get('workspaceVersion');
        return HttpResponse.json({
          success: true,
          message: 'ok',
          data: {
            unreadCount: 3,
            ...(version !== null && Number(version) !== updatedSnapshot.version
              ? { workspace: updatedSnapshot }
              : {}),
          },
          meta: null,
        });
      }),
    );

    const { container, unmount } = renderWorkspace();

    expect(await screen.findByText(/no one is in the office yet/i)).toBeInTheDocument();

    // While mounted, ping bridge exposes current workspace version (1)
    expect(getActiveWorkspacePingVersion()).toBe(1);

    // Triggering the existing notification ping attaches ?workspaceVersion=1 and pushes snapshot into the floor
    await act(async () => {
      const unread = await fetchUnreadNotificationCount(getActiveWorkspacePingVersion());
      expect(unread).toBe(3);
    });

    expect(pingUrls[0]).toContain('workspaceVersion=1');
    expect(await screen.findByRole('heading', { name: 'Engineering' })).toBeInTheDocument();
    expect(screen.getByText('Farhan')).toBeInTheDocument();
    expect(getActiveWorkspacePingVersion()).toBe(5);

    // Simulate hiding the browser tab -> applies .rw-paused to the floor container
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    fireEvent(document, new Event('visibilitychange'));
    expect(container.querySelector('.rw-paused')).not.toBeNull();

    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    fireEvent(document, new Event('visibilitychange'));
    expect(container.querySelector('.rw-paused')).toBeNull();

    // After unmount, ping bridge clears version -> notification ping sends no workspaceVersion param
    unmount();
    expect(getActiveWorkspacePingVersion()).toBeNull();

    await fetchUnreadNotificationCount(getActiveWorkspacePingVersion());
    expect(pingUrls[1]).not.toContain('workspaceVersion=');
  });

  it('shows wake-up banner when user desk is sleeping and wakes up on status change', async () => {
    const user = userEvent.setup();
    const sleepingSnapshot: BoardSnapshot = {
      version: 2,
      serverNow: '2026-12-10T14:00:00.000Z', // 20:00 Dhaka (past 19:00 sleep threshold)
      shift: { start: '10:00', end: '18:30', timezone: 'Asia/Dhaka' },
      zones: [{ id: 'dept-eng', name: 'Engineering', parentId: null, sortOrder: 0 }],
      desks: [
        {
          employeeId: EMPLOYEE_SESSION.employeeId!,
          displayName: 'Mehedi Alam',
          designation: 'Software Engineer',
          fullName: 'Mehedi Alam',
          orgUnitId: 'dept-eng',
          status: 'active',
          statusUpdatedAt: '2026-12-10T04:30:00.000Z', // 10:30 Dhaka -> slept at 19:00 Dhaka
          brbUntil: null,
          talkText: null,
          talkUntil: null,
          note: null,
          noteExpiresAt: null,
          reservedAt: '2026-12-10T04:00:00.000Z',
          avatar: DEFAULT_AVATAR,
        },
      ],
    };

    server.use(
      http.get('/api/v1/remote-workspace/board', () =>
        HttpResponse.json({
          success: true,
          message: 'ok',
          data: sleepingSnapshot,
          meta: null,
        }),
      ),
      http.patch('/api/v1/remote-workspace/status', () =>
        HttpResponse.json({
          success: true,
          message: 'Status updated',
          data: {
            desk: {
              ...sleepingSnapshot.desks[0]!,
              status: 'active',
              statusUpdatedAt: '2026-12-10T14:01:00.000Z',
            },
            version: 3,
          },
          meta: null,
        }),
      ),
    );

    renderWorkspace();

    expect(
      await screen.findByText(/your avatar drifted off after shift end/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /wake up \(active\)/i }));

    await waitFor(() => {
      expect(
        screen.queryByText(/your avatar drifted off after shift end/i),
      ).not.toBeInTheDocument();
    });
  });
});
