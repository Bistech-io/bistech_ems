import { FIXED_PALETTE } from '../palette';
import type { HeadCovering as HeadCoveringKind } from '../types';

export interface HeadCoveringProps {
  covering: HeadCoveringKind;
}

/**
 * Headwear and modest drapery aligned around seated head center (120, 132).
 */
export function HeadCovering({ covering }: HeadCoveringProps) {
  if (covering === 'none') return null;

  if (covering === 'tupi') {
    return (
      <g data-part="head-covering" data-covering="tupi">
        <path
          d="M 103.2 125.5 C 104 114 111 108.8 120 108.8 C 129 108.8 136 114 136.8 125.5 Q 120 128.5 103.2 125.5 Z"
          fill={FIXED_PALETTE.tupi}
          stroke="var(--rw-ink)"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <path
          d="M 110 114.5 Q 120 111.5 130 114.5"
          fill="none"
          stroke={FIXED_PALETTE.tupiShade}
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.75"
        />
        <path
          d="M 104 123 Q 120 126.5 136 123"
          fill="none"
          stroke="var(--rw-brass)"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeDasharray="2.2 2"
        />
      </g>
    );
  }

  if (covering === 'cap') {
    return (
      <g data-part="head-covering" data-covering="cap">
        <path
          d="M 102 122 Q 120 116.5 138 122 L 136.5 119.5 Q 120 114 103.5 119.5 Z"
          fill={FIXED_PALETTE.capShade}
          stroke="var(--rw-ink)"
          strokeWidth="1.1"
        />
        <path
          d="M 102 126.5 C 102 114 109.5 108.5 120 108.5 C 130.5 108.5 138 114 138 126.5 L 127 126.5 A 7 5 0 0 0 113 126.5 Z"
          fill={FIXED_PALETTE.cap}
          stroke="var(--rw-ink)"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <path
          d="M 120 108.5 L 120 121.5 M 112.5 111 Q 114 118 113.5 125.5 M 127.5 111 Q 126 118 126.5 125.5"
          fill="none"
          stroke={FIXED_PALETTE.capHighlight}
          strokeWidth="1"
          opacity="0.75"
        />
        <circle
          cx="120"
          cy="108.8"
          r="1.4"
          fill={FIXED_PALETTE.capShade}
          stroke="var(--rw-ink)"
          strokeWidth="0.8"
        />
        <rect
          x="113.5"
          y="124.5"
          width="13"
          height="2.8"
          rx="1.2"
          fill={FIXED_PALETTE.capShade}
          stroke="var(--rw-ink)"
          strokeWidth="0.9"
        />
      </g>
    );
  }

  if (covering === 'hijab') {
    return (
      <g data-part="head-covering" data-covering="hijab">
        <path
          d="M 100.5 135 C 99.2 118 106.5 109 120 109 C 133.5 109 140.8 118 139.5 135 C 141 149 148 164 146 178 Q 134 185 120 183 Q 106 185 94 178 C 92 164 99 149 100.5 135 Z"
          fill="var(--rw-covering)"
          stroke="var(--rw-ink)"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <path
          d="M 107.5 117.5 C 114 112 126 112 132.5 117.5"
          fill="none"
          stroke="var(--rw-covering-light)"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.55"
        />
        <path
          d="M 103 145 Q 120 156 137 145 M 101 160 Q 120 173 139 160 M 115 168 Q 120 178 124 182"
          fill="none"
          stroke="var(--rw-covering-shade)"
          strokeWidth="1.45"
          strokeLinecap="round"
          opacity="0.72"
        />
      </g>
    );
  }

  // 'orna' — traditional woven shawl draped over head and shoulders
  return (
    <g data-part="head-covering" data-covering="orna">
      <path
        d="M 101 134 C 99.8 118.5 107 109.5 120 109.5 C 133 109.5 140.2 118.5 139 134 C 142 151 151 168 148 186 Q 133 189 118 182 Q 104 185 92 179 C 93 163 98.5 148 101 134 Z"
        fill="var(--rw-covering)"
        stroke="var(--rw-ink)"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M 108 118 C 114.5 113 125.5 113 132 118"
        fill="none"
        stroke="var(--rw-covering-light)"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.52"
      />
      <path
        d="M 102 150 Q 122 162 141 149 M 98 168 Q 120 178 144 169"
        fill="none"
        stroke="var(--rw-covering-shade)"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path
        d="M 94 176.5 Q 105 182 118 179 Q 133 185.5 146 182.5"
        fill="none"
        stroke="var(--rw-brass)"
        strokeWidth="1.2"
        strokeLinecap="round"
        opacity="0.75"
      />
    </g>
  );
}
