import type {
  AvatarPreference,
  DeskItem,
  DressColor,
  DressStyle,
  GenderSet,
  HairColor,
  HairStyle,
  HeadCovering,
  VisualState,
} from '@/components/remote-workspace-visuals';

export type {
  AvatarPreference,
  DeskItem,
  DressColor,
  DressStyle,
  GenderSet,
  HairColor,
  HairStyle,
  HeadCovering,
  VisualState,
};

export type RemoteDeskStatus =
  | 'active'
  | 'brb'
  | 'in_call'
  | 'prayer'
  | 'lunch'
  | 'meeting'
  | 'dnd';

export type NoteExpiryOption = '1h' | '4h' | 'shift_end' | 'never';

export interface RemoteDesk {
  employeeId: string;
  displayName: string;
  designation: string;
  fullName: string;
  orgUnitId: string | null;
  status: RemoteDeskStatus;
  statusUpdatedAt: string;
  brbUntil: string | null;
  talkText: string | null;
  talkUntil: string | null;
  note: string | null;
  noteExpiresAt: string | null;
  reservedAt: string;
  avatar: AvatarPreference;
}

export interface OrgZone {
  id: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
}

export interface ShiftConfig {
  start: string;
  end: string;
  timezone: string;
}

export interface BoardSnapshot {
  version: number;
  serverNow: string;
  shift: ShiftConfig;
  zones: OrgZone[];
  desks: RemoteDesk[];
}

export interface DeskMutationResult {
  desk: RemoteDesk | null;
  version: number;
}

export interface AvatarMutationResult {
  avatar: AvatarPreference;
  desk: RemoteDesk | null;
  version: number;
}

export interface ZoneTreeNode {
  id: string;
  name: string;
  parentId: string | null;
  sortOrder: number;
  isGeneral?: boolean;
  desks: RemoteDesk[];
  children: ZoneTreeNode[];
  totalDeskCount: number;
}
