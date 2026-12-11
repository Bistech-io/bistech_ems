import { memo } from 'react';
import { ANCHORS, TILE_VIEWBOX } from './anchors';
import { Avatar } from './avatar/Avatar';
import { buildAvatarCssVars } from './palette';
import { Chair } from './parts/Chair';
import { ChairSign } from './parts/ChairSign';
import { Desk } from './parts/Desk';
import { DeskItemProp } from './parts/DeskItemProp';
import { Laptop } from './parts/Laptop';
import { LunchSet } from './parts/LunchSet';
import { Nameplate } from './parts/Nameplate';
import { Notebook } from './parts/Notebook';
import { PrayerItems } from './parts/PrayerItems';
import { StickyNote } from './parts/StickyNote';
import { TalkBubble } from './parts/TalkBubble';
import { Zzz } from './parts/Zzz';
import './remote-workspace.css';
import type {
  AvatarPreference,
  LaptopMode,
  SeatedVisualState,
  SignKind,
  VisualState,
} from './types';

export interface DeskTileProps {
  state: VisualState;
  pref: AvatarPreference;
  name: string;
  designation: string;
  signText?: string;
  talkText?: string | null;
  noteText?: string | null;
  animationDelaySec: number;
  highlighted?: boolean;
  ariaLabel?: string;
  className?: string;
}

const SEATED_STATES = new Set<VisualState>([
  'active',
  'in_call',
  'meeting',
  'dnd',
  'sleeping',
]);

const DEFAULT_SIGN_TEXT: Record<SignKind, string> = {
  brb: 'Be right back',
  prayer: 'Prayer break',
  lunch: 'Lunch',
  dnd: 'DND',
};

function resolveLaptopMode(state: VisualState): LaptopMode {
  if (state === 'lunch') return 'closed';
  if (state === 'sleeping') return 'dimmed';
  if (state === 'meeting') return 'video';
  return 'open';
}

function resolveSignKind(state: VisualState): SignKind | null {
  if (state === 'brb' || state === 'prayer' || state === 'lunch' || state === 'dnd') {
    return state;
  }
  return null;
}

function DeskTileComponent({
  state,
  pref,
  name,
  designation,
  signText,
  talkText,
  noteText,
  animationDelaySec,
  highlighted = false,
  ariaLabel,
  className,
}: DeskTileProps) {
  const isSeated = SEATED_STATES.has(state);
  const trimmedTalk = talkText?.trim() || null;
  const trimmedNote = noteText?.trim() || null;
  const isTalking = Boolean(trimmedTalk) && isSeated && state !== 'sleeping';
  const signKind = resolveSignKind(state);
  const laptopMode = resolveLaptopMode(state);

  const rootClasses = [
    'rw-root',
    `rw-state-${state}`,
    isTalking ? 'rw-talking' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <svg
      viewBox={TILE_VIEWBOX.value}
      overflow="visible"
      role="img"
      aria-label={ariaLabel ?? `${name}, ${designation}`}
      style={buildAvatarCssVars(pref, animationDelaySec)}
      className={rootClasses}
    >
      {/* Subtle flat highlight ring for the current user's own desk (no filter) */}
      {highlighted && (
        <g data-part="desk-highlight" aria-hidden="true">
          <rect
            x={4}
            y={3}
            width={232}
            height={258}
            rx={16}
            fill="none"
            stroke="var(--rw-highlight)"
            strokeWidth={6}
            opacity={0.14}
          />
          <rect
            x={5}
            y={4}
            width={230}
            height={256}
            rx={15}
            fill="none"
            stroke="var(--rw-highlight)"
            strokeWidth={1.8}
            opacity={0.8}
          />
        </g>
      )}

      {/* 1. Desk surface */}
      <Desk />

      {/* 2. Laptop */}
      <Laptop mode={laptopMode} />

      {/* 3. Notebook (active & dnd) */}
      {(state === 'active' || state === 'dnd') && <Notebook />}

      {/* 4. Desk props (up to 4 simultaneous items on rear & flank slots) */}
      {pref.deskItems.slice(0, ANCHORS.deskPropSlots.length).map((item, idx) => {
        const slot = ANCHORS.deskPropSlots[idx]!;
        return <DeskItemProp key={item} item={item} x={slot.x} y={slot.y} />;
      })}
      {state === 'prayer' && <PrayerItems />}
      {state === 'lunch' && <LunchSet />}

      {/* 5. Sticky note */}
      {trimmedNote && <StickyNote text={trimmedNote} />}

      {/* 6. Desk nameplate */}
      <Nameplate name={name} designation={designation} />

      {/* 7. Avatar (seated states only) */}
      {isSeated && (
        <Avatar
          pref={pref}
          state={state as SeatedVisualState}
          talking={isTalking}
        />
      )}

      {/* 8. Chair back (closest to viewer) */}
      <Chair />

      {/* 9. Hanging status sign on chair back */}
      {signKind && (
        <ChairSign kind={signKind} text={signText?.trim() || DEFAULT_SIGN_TEXT[signKind]} />
      )}

      {/* 10. Floating overlays (the ONLY floating overlays: Zzz and TalkBubble) */}
      {state === 'sleeping' && <Zzz />}
      {trimmedTalk && (
        <TalkBubble
          text={trimmedTalk}
          anchor={isSeated ? ANCHORS.talk : ANCHORS.talkEmpty}
        />
      )}
    </svg>
  );
}

export const DeskTile = memo(DeskTileComponent);
DeskTile.displayName = 'DeskTile';
