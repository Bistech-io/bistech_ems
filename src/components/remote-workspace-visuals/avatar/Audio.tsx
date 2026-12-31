import { FIXED_PALETTE } from '../palette';

export interface AudioProps {
  kind: 'headset' | 'headphones';
}

/**
 * Over-ear headphones (meeting / DND) or slim call headset with mic boom (in call),
 * positioned cleanly around head center (120, 132).
 */
export function Audio({ kind }: AudioProps) {
  if (kind === 'headset') {
    return (
      <g data-part="avatar-audio" data-audio="headset">
        <path
          d="M 100 132 C 100 113 108.5 106.5 120 106.5 C 131.5 106.5 140 113 140 132"
          fill="none"
          stroke={FIXED_PALETTE.audioBand}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d="M 111 107.5 Q 120 105.5 129 107.5"
          fill="none"
          stroke="var(--rw-ink)"
          strokeWidth="3.4"
          strokeLinecap="round"
        />
        <rect
          x="97"
          y="128.5"
          width="4.8"
          height="11"
          rx="2.3"
          fill={FIXED_PALETTE.audioCup}
          stroke="var(--rw-ink)"
          strokeWidth="1.15"
        />
        <rect
          x="138.2"
          y="128.5"
          width="4.8"
          height="11"
          rx="2.3"
          fill={FIXED_PALETTE.audioCup}
          stroke="var(--rw-ink)"
          strokeWidth="1.15"
        />
        <path
          d="M 140.5 138.5 Q 144 143 139 147"
          fill="none"
          stroke="var(--rw-ink)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle
          cx="138.2"
          cy="147.5"
          r="1.7"
          fill={FIXED_PALETTE.audioAccent}
          stroke="var(--rw-ink)"
          strokeWidth="0.9"
        />
      </g>
    );
  }

  return (
    <g data-part="avatar-audio" data-audio="headphones">
      <path
        d="M 99 132.5 C 99 112 108 105.5 120 105.5 C 132 105.5 141 112 141 132.5"
        fill="none"
        stroke="var(--rw-ink)"
        strokeWidth="4.6"
        strokeLinecap="round"
      />
      <path
        d="M 99 132.5 C 99 112 108 105.5 120 105.5 C 132 105.5 141 112 141 132.5"
        fill="none"
        stroke={FIXED_PALETTE.audioBand}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <rect
        x="95.5"
        y="126.5"
        width="6.5"
        height="14"
        rx="3"
        fill={FIXED_PALETTE.audioCup}
        stroke="var(--rw-ink)"
        strokeWidth="1.2"
      />
      <line
        x1="97.5"
        y1="129.5"
        x2="97.5"
        y2="137.5"
        stroke={FIXED_PALETTE.audioAccent}
        strokeWidth="1.3"
        strokeLinecap="round"
      />
      <rect
        x="138"
        y="126.5"
        width="6.5"
        height="14"
        rx="3"
        fill={FIXED_PALETTE.audioCup}
        stroke="var(--rw-ink)"
        strokeWidth="1.2"
      />
      <line
        x1="142.5"
        y1="129.5"
        x2="142.5"
        y2="137.5"
        stroke={FIXED_PALETTE.audioAccent}
        strokeWidth="1.3"
        strokeLinecap="round"
      />
    </g>
  );
}
