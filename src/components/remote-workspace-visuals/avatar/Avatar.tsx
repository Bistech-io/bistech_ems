import type { AvatarPreference, SeatedVisualState } from '../types';
import { Audio } from './Audio';
import { Body } from './Body';
import { Dress } from './Dress';
import { Hair } from './Hair';
import { HeadCovering } from './HeadCovering';
import {
  CallArms,
  NotesArms,
  SleepingArms,
  StillArms,
  ThinkingArms,
  TypingArms,
} from './Poses';

export interface AvatarProps {
  pref: AvatarPreference;
  state: SeatedVisualState;
  talking?: boolean;
}

/**
 * Composes rear-3/4 seated avatar layers (arms, torso dress, head, hair, head covering, audio).
 */
export function Avatar({ pref, state, talking = false }: AvatarProps) {
  const isSleeping = state === 'sleeping';
  const hidesHair = pref.headCovering === 'hijab' || pref.headCovering === 'orna';
  const audioKind =
    state === 'in_call'
      ? 'headset'
      : state === 'meeting' || state === 'dnd'
        ? 'headphones'
        : null;

  const headAssembly = (
    <g
      className="rw-head-motion"
      transform={isSleeping ? 'translate(0 7)' : undefined}
    >
      <g className="rw-head-talk">
        <Body genderSet={pref.genderSet} />
        {!hidesHair && <Hair style={pref.hairStyle} />}
        <HeadCovering covering={pref.headCovering} />
        {audioKind && <Audio kind={audioKind} />}
      </g>
    </g>
  );

  if (isSleeping) {
    return (
      <g data-part="avatar" className={talking ? 'rw-talking' : undefined}>
        <SleepingArms dressStyle={pref.dressStyle} genderSet={pref.genderSet} />
        {headAssembly}
        <g className="rw-sleeping-torso">
          <Dress style={pref.dressStyle} genderSet={pref.genderSet} />
        </g>
      </g>
    );
  }

  return (
    <g data-part="avatar" className={talking ? 'rw-talking' : undefined}>
      {state === 'active' ? (
        <>
          <g className="rw-pose-typing">
            <TypingArms dressStyle={pref.dressStyle} genderSet={pref.genderSet} />
          </g>
          <g className="rw-pose-thinking">
            <ThinkingArms dressStyle={pref.dressStyle} genderSet={pref.genderSet} />
          </g>
          <g className="rw-pose-still">
            <StillArms dressStyle={pref.dressStyle} genderSet={pref.genderSet} />
          </g>
          <g className="rw-pose-notes">
            <NotesArms dressStyle={pref.dressStyle} genderSet={pref.genderSet} />
          </g>
        </>
      ) : state === 'in_call' ? (
        <CallArms dressStyle={pref.dressStyle} genderSet={pref.genderSet} />
      ) : state === 'dnd' ? (
        <ThinkingArms dressStyle={pref.dressStyle} genderSet={pref.genderSet} />
      ) : (
        <StillArms dressStyle={pref.dressStyle} genderSet={pref.genderSet} />
      )}

      <Dress style={pref.dressStyle} genderSet={pref.genderSet} />
      {headAssembly}
    </g>
  );
}
