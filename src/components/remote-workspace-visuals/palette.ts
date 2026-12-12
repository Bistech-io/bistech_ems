import type { CSSProperties } from 'react';
import {
  DRESS_COLORS,
  HAIR_COLORS,
  type AvatarPreference,
  type DressColor,
  type HairColor,
} from './types';

export const HAIR_HEX_BY_KEY: Record<HairColor, string> = Object.fromEntries(
  HAIR_COLORS.map((swatch) => [swatch.key, swatch.hex]),
) as Record<HairColor, string>;

export const DRESS_HEX_BY_KEY: Record<DressColor, string> = Object.fromEntries(
  DRESS_COLORS.map((swatch) => [swatch.key, swatch.hex]),
) as Record<DressColor, string>;

export const FIXED_PALETTE = {
  tupi: '#f3efe4',
  tupiShade: '#d8d0bf',
  cap: '#2d4159',
  capShade: '#1f2e40',
  capHighlight: '#4a6380',
  audioBand: '#333940',
  audioCup: '#454e57',
  audioAccent: '#697582',
} as const;

export interface StickyNotePalette {
  bg: string;
  top: string;
  fold: string;
  ink: string;
}

export const STICKY_NOTE_PALETTES: readonly StickyNotePalette[] = [
  { bg: '#f6df85', top: '#e8cc67', fold: '#d8b950', ink: '#2b2d2e' }, // Warm yellow
  { bg: '#c7edd4', top: '#aadbbc', fold: '#8ec7a4', ink: '#233028' }, // Sage mint
  { bg: '#cae6fb', top: '#abd2f0', fold: '#8ebde2', ink: '#212e3a' }, // Powder sky
  { bg: '#fbd2df', top: '#eab6c7', fold: '#d89db1', ink: '#36232a' }, // Soft rose
  { bg: '#e2d7fb', top: '#cbbbe9', fold: '#b4a1d8', ink: '#292438' }, // Gentle lavender
  { bg: '#fad7ba', top: '#ecc09d', fold: '#dba880', ink: '#35271e' }, // Warm peach
];

/**
 * Picks a deterministic pastel sticky-note palette from a seed string so SSR/renders
 * stay pure while different notes & teammates naturally get varied sticky note colors.
 */
export function resolveStickyPalette(seed: string): StickyNotePalette {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const idx = (hash >>> 0) % STICKY_NOTE_PALETTES.length;
  return STICKY_NOTE_PALETTES[idx]!;
}

function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => `${c}${c}`)
          .join('')
      : clean;
  const r = Number.parseInt(full.slice(0, 2), 16);
  const g = Number.parseInt(full.slice(2, 4), 16);
  const b = Number.parseInt(full.slice(4, 6), 16);
  return [
    Number.isNaN(r) ? 128 : r,
    Number.isNaN(g) ? 128 : g,
    Number.isNaN(b) ? 128 : b,
  ];
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return `#${clamp(r).toString(16).padStart(2, '0')}${clamp(g)
    .toString(16)
    .padStart(2, '0')}${clamp(b).toString(16).padStart(2, '0')}`;
}

export function shadeHex(hex: string, darkenAmount = 0.2): string {
  const [r, g, b] = parseHex(hex);
  const factor = 1 - Math.max(0, Math.min(1, darkenAmount));
  return toHex(r * factor, g * factor, b * factor);
}

export function tintHex(hex: string, lightenAmount = 0.26): string {
  const [r, g, b] = parseHex(hex);
  const amt = Math.max(0, Math.min(1, lightenAmount));
  return toHex(r + (248 - r) * amt, g + (246 - g) * amt, b + (240 - b) * amt);
}

export function buildAvatarCssVars(
  pref: AvatarPreference,
  animationDelaySec = 0,
): CSSProperties {
  const hairHex = HAIR_HEX_BY_KEY[pref.hairColor] ?? '#262428';
  const dressHex = DRESS_HEX_BY_KEY[pref.dressColor] ?? '#394f73';
  const dressShadeHex = shadeHex(dressHex, pref.dressColor === 'black' ? 0.28 : 0.18);
  const dressHighlightHex = tintHex(
    dressHex,
    pref.dressColor === 'white' ? 0.45 : 0.22,
  );
  const hairShadeHex =
    pref.hairColor === 'black' ? '#171519' : shadeHex(hairHex, 0.22);
  const hairHighlightHex = tintHex(hairHex, pref.hairColor === 'black' ? 0.16 : 0.24);
  const coveringLightHex =
    pref.dressColor === 'white'
      ? '#f8f5ec'
      : tintHex(dressHex, pref.dressColor === 'black' ? 0.34 : 0.28);

  return {
    '--rw-delay': `${animationDelaySec}s`,
    '--rw-hair': hairHex,
    '--rw-hair-shade': hairShadeHex,
    '--rw-hair-highlight': hairHighlightHex,
    '--rw-dress': dressHex,
    '--rw-dress-shade': dressShadeHex,
    '--rw-dress-highlight': dressHighlightHex,
    '--rw-covering': dressHex,
    '--rw-covering-shade': dressShadeHex,
    '--rw-covering-light': coveringLightHex,
  } as CSSProperties;
}
