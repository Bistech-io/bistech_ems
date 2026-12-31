import { z } from 'zod';
import { successEnvelopeSchema } from '@ems/contracts';
import { apiRequest } from '@/lib/api/client';
import type {
  AvatarMutationResult,
  AvatarPreference,
  BoardSnapshot,
  DeskMutationResult,
  NoteExpiryOption,
  RemoteDeskStatus,
} from './types';

export const avatarPreferenceSchema = z.object({
  genderSet: z.enum(['male', 'female']),
  hairStyle: z.enum(['small', 'medium', 'big', 'female_long', 'female_bun']),
  hairColor: z.enum(['black', 'dark_brown', 'brown', 'grey']),
  headCovering: z.enum(['none', 'tupi', 'cap', 'hijab', 'orna']),
  dressStyle: z.enum(['shirt', 'tshirt', 'panjabi', 'kameez', 'kurti', 'abaya']),
  dressColor: z.enum(['white', 'sky', 'navy', 'maroon', 'green', 'mustard', 'grey', 'black']),
  deskItems: z
    .array(
      z.enum([
        'plant',
        'coffee_mug',
        'table_lamp',
        'pen_pot',
        'clock',
        'calendar',
        'notebook_stack',
        'water_bottle',
        'rubiks_cube',
        'toy_car',
      ]),
    )
    .max(4)
    .default([]),
});

export const remoteDeskSchema = z.object({
  employeeId: z.string(),
  displayName: z.string(),
  designation: z.string().default(''),
  fullName: z.string(),
  orgUnitId: z.string().nullable().default(null),
  status: z.enum(['active', 'brb', 'in_call', 'prayer', 'lunch', 'meeting', 'dnd']),
  statusUpdatedAt: z.string(),
  brbUntil: z.string().nullable().default(null),
  talkText: z.string().nullable().default(null),
  talkUntil: z.string().nullable().default(null),
  note: z.string().nullable().default(null),
  noteExpiresAt: z.string().nullable().default(null),
  reservedAt: z.string(),
  avatar: avatarPreferenceSchema,
});

export const orgZoneSchema = z.object({
  id: z.string(),
  name: z.string(),
  parentId: z.string().nullable().default(null),
  sortOrder: z.number().int(),
});

export const boardSnapshotSchema = z.object({
  version: z.number().int().min(0),
  serverNow: z.string(),
  shift: z.object({
    start: z.string(),
    end: z.string(),
    timezone: z.string().default('Asia/Dhaka'),
  }),
  zones: z.array(orgZoneSchema).default([]),
  desks: z.array(remoteDeskSchema).default([]),
});

const boardSnapshotEnvelopeSchema = successEnvelopeSchema(boardSnapshotSchema);

const deskMutationEnvelopeSchema = successEnvelopeSchema(
  z.object({
    desk: remoteDeskSchema.nullable(),
    version: z.number().int().min(0),
  }),
);

const avatarOnlyEnvelopeSchema = successEnvelopeSchema(avatarPreferenceSchema);

const avatarMutationEnvelopeSchema = successEnvelopeSchema(
  z.object({
    avatar: avatarPreferenceSchema,
    desk: remoteDeskSchema.nullable(),
    version: z.number().int().min(0),
  }),
);

export async function fetchRemoteWorkspaceBoard(): Promise<BoardSnapshot> {
  const res = await apiRequest('/remote-workspace/board', {
    method: 'GET',
    schema: boardSnapshotEnvelopeSchema,
  });
  return res.data;
}

export async function reserveRemoteDesk(): Promise<DeskMutationResult> {
  const res = await apiRequest('/remote-workspace/desk', {
    method: 'POST',
    body: {},
    schema: deskMutationEnvelopeSchema,
  });
  return res.data;
}

export async function releaseRemoteDesk(): Promise<DeskMutationResult> {
  const res = await apiRequest('/remote-workspace/desk', {
    method: 'DELETE',
    schema: deskMutationEnvelopeSchema,
  });
  return res.data;
}

export async function updateRemoteDeskStatus(payload: {
  status: RemoteDeskStatus;
  brbMinutes?: number;
}): Promise<DeskMutationResult> {
  const res = await apiRequest('/remote-workspace/status', {
    method: 'PATCH',
    body: payload,
    schema: deskMutationEnvelopeSchema,
  });
  return res.data;
}

export async function putRemoteDeskTalk(payload: {
  text: string;
  minutes: number;
}): Promise<DeskMutationResult> {
  const res = await apiRequest('/remote-workspace/talk', {
    method: 'PUT',
    body: payload,
    schema: deskMutationEnvelopeSchema,
  });
  return res.data;
}

export async function clearRemoteDeskTalk(): Promise<DeskMutationResult> {
  const res = await apiRequest('/remote-workspace/talk', {
    method: 'DELETE',
    schema: deskMutationEnvelopeSchema,
  });
  return res.data;
}

export async function putRemoteDeskNote(payload: {
  text: string;
  expiresIn: NoteExpiryOption;
}): Promise<DeskMutationResult> {
  const res = await apiRequest('/remote-workspace/note', {
    method: 'PUT',
    body: payload,
    schema: deskMutationEnvelopeSchema,
  });
  return res.data;
}

export async function clearRemoteDeskNote(): Promise<DeskMutationResult> {
  const res = await apiRequest('/remote-workspace/note', {
    method: 'DELETE',
    schema: deskMutationEnvelopeSchema,
  });
  return res.data;
}

export async function fetchRemoteAvatar(): Promise<AvatarPreference> {
  const res = await apiRequest('/remote-workspace/avatar', {
    method: 'GET',
    schema: avatarOnlyEnvelopeSchema,
  });
  return res.data;
}

export async function putRemoteAvatar(
  payload: AvatarPreference,
): Promise<AvatarMutationResult> {
  const res = await apiRequest('/remote-workspace/avatar', {
    method: 'PUT',
    body: avatarPreferenceSchema.parse(payload),
    schema: avatarMutationEnvelopeSchema,
  });
  return res.data;
}
