import { NextResponse, type NextRequest } from 'next/server';
import {
  deleteFromCloudinary,
  getCloudinaryAsset,
  listCloudinaryAssets,
  uploadToCloudinary,
} from '@/lib/cloudinary';
import { GUEST_ROLE_NAME } from '@/lib/auth/permissions';
import { getSession } from '@/lib/auth/session';

const MAX_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const AVATAR_PREFIX = 'bistech_ems/avatars/avatar_';
const ALL_AVATARS_TTL_MS = 2 * 60_000;

/** Listing every avatar is a slow Cloudinary Admin API call, so all users share one recent result. */
let allAvatarsCache: { avatars: Record<string, string>; expiresAt: number } | null = null;

function toAvatarName(userId: string): string {
  return `avatar_${userId.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
}

function unauthenticated() {
  return NextResponse.json({ error: 'Please sign in to continue' }, { status: 401 });
}

function guestReadOnly() {
  return NextResponse.json(
    { error: 'Guest accounts are view-only and cannot make changes' },
    { status: 403 },
  );
}

async function loadAllAvatars(): Promise<Record<string, string>> {
  if (allAvatarsCache && allAvatarsCache.expiresAt > Date.now()) {
    return allAvatarsCache.avatars;
  }
  const assets = await listCloudinaryAssets('bistech_ems/avatars', 500);
  const avatars: Record<string, string> = {};
  for (const asset of assets) {
    if (!asset.publicId || !asset.url) continue;
    if (asset.publicId.startsWith(AVATAR_PREFIX)) {
      const cleanId = asset.publicId.slice(AVATAR_PREFIX.length);
      if (cleanId) {
        avatars[cleanId] = asset.url;
      }
    }
  }
  allAvatarsCache = { avatars, expiresAt: Date.now() + ALL_AVATARS_TTL_MS };
  return avatars;
}

export async function GET(request: NextRequest) {
  try {
    if (!(await getSession())) return unauthenticated();

    const { searchParams } = new URL(request.url);
    const scope = searchParams.get('scope')?.trim();

    if (scope === 'all') {
      try {
        const avatars = await loadAllAvatars();
        return NextResponse.json(
          {
            success: true,
            avatars,
          },
          {
            headers: {
              'Cache-Control': 'private, max-age=60',
            },
          },
        );
      } catch {
        return NextResponse.json({
          success: true,
          avatars: {},
        });
      }
    }

    const userId = searchParams.get('userId')?.trim();

    if (!userId) {
      return NextResponse.json({
        success: true,
        url: null,
        publicId: null,
      });
    }

    const targetPublicId = `bistech_ems/avatars/${toAvatarName(userId)}`;

    const directAsset = await getCloudinaryAsset(targetPublicId);
    if (directAsset) {
      return NextResponse.json({
        success: true,
        url: directAsset.url,
        publicId: directAsset.publicId,
      });
    }

    // User has not uploaded an avatar; return null so the profile displays their initials
    return NextResponse.json({
      success: true,
      url: null,
      publicId: null,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to fetch avatar';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return unauthenticated();
    if (session.roles.includes(GUEST_ROLE_NAME)) return guestReadOnly();

    const formData = await request.formData();
    const file = formData.get('file');
    const requestedUserId = formData.get('userId');

    if (requestedUserId && requestedUserId !== session.user.id) {
      return NextResponse.json(
        { error: 'You can only change your own photo' },
        { status: 403 },
      );
    }

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: 'No image file provided' },
        { status: 400 },
      );
    }

    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: 'Please upload a JPG, PNG, or WebP image' },
        { status: 400 },
      );
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: 'Image size must be 2 MB or smaller' },
        { status: 400 },
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const result = await uploadToCloudinary(buffer, file.type, {
      folder: 'bistech_ems/avatars',
      publicId: toAvatarName(session.user.id),
      overwrite: true,
      invalidate: true,
    });
    allAvatarsCache = null;

    return NextResponse.json({
      success: true,
      url: result.url,
      publicId: result.publicId,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to upload photo';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getSession();
    if (!session) return unauthenticated();
    if (session.roles.includes(GUEST_ROLE_NAME)) return guestReadOnly();

    const body = await request.json().catch(() => null);
    const publicId = body?.publicId;

    if (!publicId || typeof publicId !== 'string') {
      return NextResponse.json(
        { error: 'publicId is required' },
        { status: 400 },
      );
    }

    // Safety check: only allow deleting assets from bistech_ems folder
    if (!publicId.startsWith('bistech_ems/')) {
      return NextResponse.json(
        { error: 'Invalid publicId' },
        { status: 400 },
      );
    }

    if (publicId !== `bistech_ems/avatars/${toAvatarName(session.user.id)}`) {
      return NextResponse.json(
        { error: 'You can only remove your own photo' },
        { status: 403 },
      );
    }

    await deleteFromCloudinary(publicId);
    allAvatarsCache = null;

    return NextResponse.json({ success: true });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to delete photo';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

