import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GET as getAvatarRoute } from '@/app/api/upload/avatar/route';
import { EmployeeAvatar } from '@/components/ui/employee-avatar';
import {
  invalidateEmployeeAvatarsCache,
  resolveEmployeeAvatarUrl,
  useEmployeeAvatars,
} from '@/features/account/lib/use-employee-avatars';
import * as cloudinary from '@/lib/cloudinary';

vi.mock('@/lib/auth/session', () => ({
  getSession: vi.fn(async () => ({ user: { id: 'user-123' } })),
}));

vi.mock('@/lib/cloudinary', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/cloudinary')>();
  return {
    ...actual,
    listCloudinaryAssets: vi.fn(),
    getCloudinaryAsset: vi.fn(),
  };
});

function AvatarConsumer({ userId, name }: { userId: string; name: string }) {
  const avatars = useEmployeeAvatars();
  const url = resolveEmployeeAvatarUrl(avatars, userId);
  return <EmployeeAvatar name={name} avatarUrl={url} />;
}

describe('Dynamic Cloudinary Employee Avatars', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invalidateEmployeeAvatarsCache();
  });

  it('GET /api/upload/avatar?scope=all returns map of userId -> Cloudinary secure_url', async () => {
    vi.mocked(cloudinary.listCloudinaryAssets).mockResolvedValue([
      {
        publicId: 'bistech_ems/avatars/avatar_user-123',
        url: 'https://res.cloudinary.com/demo/image/upload/v1/bistech_ems/avatars/avatar_user-123.jpg',
      },
      {
        publicId: 'bistech_ems/avatars/avatar_user_456',
        url: 'https://res.cloudinary.com/demo/image/upload/v1/bistech_ems/avatars/avatar_user_456.png',
      },
      {
        publicId: 'bistech_ems/other/ignored',
        url: 'https://res.cloudinary.com/demo/image/upload/ignored.png',
      },
    ]);

    const req = new NextRequest('http://localhost:3000/api/upload/avatar?scope=all');
    const res = await getAvatarRoute(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({
      success: true,
      avatars: {
        'user-123':
          'https://res.cloudinary.com/demo/image/upload/v1/bistech_ems/avatars/avatar_user-123.jpg',
        user_456:
          'https://res.cloudinary.com/demo/image/upload/v1/bistech_ems/avatars/avatar_user_456.png',
      },
    });

    // The list is shared for a short time instead of asking Cloudinary on every page view
    await getAvatarRoute(new NextRequest('http://localhost:3000/api/upload/avatar?scope=all'));
    expect(cloudinary.listCloudinaryAssets).toHaveBeenCalledTimes(1);
  });

  it('renders Cloudinary photo dynamically and falls back to initials if image fails to load', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          success: true,
          avatars: {
            'u-nadia': 'https://res.cloudinary.com/demo/image/upload/nadia.jpg',
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    render(<AvatarConsumer userId="u-nadia" name="Nadia Rahman" />);

    const img = await screen.findByRole('img', { name: 'Nadia Rahman' });
    expect(img).toHaveAttribute(
      'src',
      'https://res.cloudinary.com/demo/image/upload/nadia.jpg',
    );

    // If Cloudinary image fails to load, gracefully fall back to initials
    fireEvent.error(img);
    await waitFor(() => {
      expect(screen.getByText('NR')).toBeInTheDocument();
    });

    fetchSpy.mockRestore();
  });
});
