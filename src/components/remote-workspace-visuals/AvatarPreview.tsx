import { memo } from 'react';
import { AVATAR_PREVIEW_VIEWBOX } from './anchors';
import { Avatar } from './avatar/Avatar';
import { buildAvatarCssVars } from './palette';
import { Chair } from './parts/Chair';
import './remote-workspace.css';
import type { AvatarPreference, SeatedVisualState } from './types';

export interface AvatarPreviewProps {
  pref: AvatarPreference;
  state?: SeatedVisualState;
  talking?: boolean;
  ariaLabel?: string;
  className?: string;
}

function AvatarPreviewComponent({
  pref,
  state = 'active',
  talking = false,
  ariaLabel = 'Avatar preview',
  className,
}: AvatarPreviewProps) {
  const rootClasses = [
    'rw-root',
    `rw-state-${state}`,
    talking && state !== 'sleeping' ? 'rw-talking' : '',
    className ?? '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <svg
      viewBox={AVATAR_PREVIEW_VIEWBOX.value}
      overflow="visible"
      role="img"
      aria-label={ariaLabel}
      style={buildAvatarCssVars(pref, 0)}
      className={rootClasses}
    >
      <Avatar pref={pref} state={state} talking={talking && state !== 'sleeping'} />
      <Chair />
    </svg>
  );
}

export const AvatarPreview = memo(AvatarPreviewComponent);
AvatarPreview.displayName = 'AvatarPreview';
