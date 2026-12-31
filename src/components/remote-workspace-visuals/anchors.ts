export interface AnchorPoint {
  readonly x: number;
  readonly y: number;
}

export const TILE_VIEWBOX = {
  width: 240,
  height: 264,
  value: '0 0 240 264',
} as const;

export const AVATAR_PREVIEW_VIEWBOX = {
  width: 140,
  height: 150,
  value: '50 96 140 150',
} as const;

/**
 * Rear & flank shelf positions on the desk surface for up to 4 selected desk props.
 * Kept clear of the center laptop (x: 84..156), front-left sticky note, and right-front notebook.
 */
export const DESK_PROP_SLOTS: readonly AnchorPoint[] = [
  { x: 204, y: 74 },
  { x: 36, y: 74 },
  { x: 173, y: 72 },
  { x: 67, y: 72 },
] as const;

export const ANCHORS = {
  desk: { x: 120, y: 94 } as AnchorPoint,
  laptop: { x: 120, y: 95 } as AnchorPoint,
  notebook: { x: 168, y: 106 } as AnchorPoint,
  stickyNote: { x: 36, y: 106 } as AnchorPoint,
  deskItem: DESK_PROP_SLOTS[0]!,
  deskPropSlots: DESK_PROP_SLOTS,
  head: { x: 120, y: 132 } as AnchorPoint,
  shoulders: { x: 120, y: 160 } as AnchorPoint,
  chair: { x: 120, y: 194 } as AnchorPoint,
  chairSign: { x: 120, y: 194 } as AnchorPoint,
  nameplate: { x: 120, y: 239 } as AnchorPoint,
  talk: { x: 120, y: 47 } as AnchorPoint,
  talkEmpty: { x: 120, y: 49 } as AnchorPoint,
  zzz: { x: 144, y: 118 } as AnchorPoint,
} as const;
