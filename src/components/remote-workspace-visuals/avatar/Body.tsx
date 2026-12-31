import type { GenderSet } from '../types';

export interface BodyProps {
  genderSet?: GenderSet;
}

/**
 * Rear-3/4 seated head, ears, and neck without drawn facial features.
 * Head center sits at (120, 132) inside the 240x264 DeskTile viewBox.
 */
export function Body({ genderSet = 'male' }: BodyProps) {
  const isFemale = genderSet === 'female';
  const neckLeft = isFemale ? 113.5 : 112;
  const neckRight = isFemale ? 126.5 : 128;

  return (
    <g data-part="body">
      {/* Back of neck */}
      <path
        d={`M ${neckLeft} 145 L ${neckLeft - 1} 159 Q 120 162 ${neckRight + 1} 159 L ${neckRight} 145 Z`}
        fill="var(--rw-skin)"
        stroke="var(--rw-ink)"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      {/* Warm nape under-shadow */}
      <path
        d={`M ${neckLeft + 0.5} 146 Q 120 154 ${neckRight - 0.5} 146 L ${neckRight - 1} 152 Q 120 156 ${neckLeft + 1} 152 Z`}
        fill="var(--rw-skin-shade)"
        opacity="0.72"
      />

      {/* Left ear */}
      <path
        d="M 103.5 129.5 C 99.8 129 98.8 136 101.2 138.8 C 102.6 140.2 104 139.2 104.2 137"
        fill="var(--rw-skin)"
        stroke="var(--rw-ink)"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <path
        d="M 102.2 132.4 C 100.8 133 101 136.2 102.5 137"
        fill="none"
        stroke="var(--rw-skin-shade)"
        strokeWidth="1"
        strokeLinecap="round"
      />

      {/* Right ear */}
      <path
        d="M 136.5 129.5 C 140.2 129 141.2 136 138.8 138.8 C 137.4 140.2 136 139.2 135.8 137"
        fill="var(--rw-skin)"
        stroke="var(--rw-ink)"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <path
        d="M 137.8 132.4 C 139.2 133 139 136.2 137.5 137"
        fill="none"
        stroke="var(--rw-skin-shade)"
        strokeWidth="1"
        strokeLinecap="round"
      />

      {/* Soft rounded Ghibli-proportioned cranium (back view) */}
      <ellipse
        cx="120"
        cy="132"
        rx={isFemale ? 17 : 17.6}
        ry="18"
        fill="var(--rw-skin)"
        stroke="var(--rw-ink)"
        strokeWidth="1.3"
      />
      {/* Gentle top-left studio light & lower jaw/nape shading */}
      <path
        d="M 108 122 C 113 116.5 124 116 129.5 119.5"
        fill="none"
        stroke="var(--rw-skin-highlight)"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.5"
      />
      <path
        d="M 106 141.5 Q 120 151.5 134 141.5 Q 127 148 120 148.5 Q 113 148 106 141.5 Z"
        fill="var(--rw-skin-shade)"
        opacity="0.55"
      />
    </g>
  );
}
