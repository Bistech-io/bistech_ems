import type { HairStyle } from '../types';

export interface HairProps {
  style: HairStyle;
}

/**
 * Rear hair silhouettes with soft Studio Ghibli crown highlights and layered wisps,
 * anchored around head center (120, 132).
 */
export function Hair({ style }: HairProps) {
  if (style === 'small') {
    return (
      <g data-part="avatar-hair" data-hair-style="small">
        <path
          d="M 102.5 134 C 101 120 107.5 111.5 120 111.5 C 132.5 111.5 139 120 137.5 134 C 136 142 131 146.5 126.5 147.2 L 123 145 L 119.5 147.5 L 116 145 L 112.5 147.2 C 108.5 146.5 104 142 102.5 134 Z"
          fill="var(--rw-hair)"
          stroke="var(--rw-ink)"
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
        <path
          d="M 109.5 119.5 C 115 114.5 125 114.5 130.5 119.5"
          fill="none"
          stroke="var(--rw-hair-highlight)"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.72"
        />
        <path
          d="M 105.5 139 Q 120 146 134.5 139"
          fill="none"
          stroke="var(--rw-hair-shade)"
          strokeWidth="2.2"
          strokeLinecap="round"
          opacity="0.55"
        />
      </g>
    );
  }

  if (style === 'big') {
    return (
      <g data-part="avatar-hair" data-hair-style="big">
        <path
          d="M 100 136 C 97.5 119 105 107.5 120 107.5 C 135 107.5 142.5 119 140 136 C 141.2 144 137.5 151.5 131.5 154 L 126.5 150.5 L 120 155 L 113.5 150.5 L 108.5 154 C 102.5 151.5 98.8 144 100 136 Z"
          fill="var(--rw-hair)"
          stroke="var(--rw-ink)"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <path
          d="M 107.5 116.5 C 114 111 126 111 132.5 116.5"
          fill="none"
          stroke="var(--rw-hair-highlight)"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.72"
        />
        <path
          d="M 108 134 Q 112 145 113 150 M 120 132 L 120 152 M 132 134 Q 128 145 127 150"
          fill="none"
          stroke="var(--rw-hair-shade)"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.65"
        />
      </g>
    );
  }

  if (style === 'female_long') {
    return (
      <g data-part="avatar-hair" data-hair-style="female_long">
        <path
          d="M 101.5 134 C 100 119 107.5 110.5 120 110.5 C 132.5 110.5 140 119 138.5 134 C 139.5 152 142.5 170 138.5 184 Q 130 187.5 120 186.5 Q 110 187.5 101.5 184 C 97.5 170 100.5 152 101.5 134 Z"
          fill="var(--rw-hair)"
          stroke="var(--rw-ink)"
          strokeWidth="1.3"
          strokeLinejoin="round"
        />
        <path
          d="M 108 119.5 C 114 114.5 126 114.5 132 119.5"
          fill="none"
          stroke="var(--rw-hair-highlight)"
          strokeWidth="2.4"
          strokeLinecap="round"
          opacity="0.72"
        />
        <path
          d="M 107 140 C 105 155 107.5 170 106 182 M 120 144 L 120 184 M 133 140 C 135 155 132.5 170 134 182"
          fill="none"
          stroke="var(--rw-hair-shade)"
          strokeWidth="1.35"
          strokeLinecap="round"
          opacity="0.65"
        />
      </g>
    );
  }

  if (style === 'female_bun') {
    return (
      <g data-part="avatar-hair" data-hair-style="female_bun">
        <path
          d="M 102 134 C 101 119 107.5 112 120 112 C 132.5 112 139 119 138 134 C 136 143 130 148 120 148.5 C 110 148 104 143 102 134 Z"
          fill="var(--rw-hair)"
          stroke="var(--rw-ink)"
          strokeWidth="1.25"
        />
        <path
          d="M 111 146.5 Q 110.5 152 109 154 M 129 146.5 Q 129.5 152 131 154"
          fill="none"
          stroke="var(--rw-hair)"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <ellipse
          cx="120"
          cy="112"
          rx="9.5"
          ry="7.8"
          fill="var(--rw-hair)"
          stroke="var(--rw-ink)"
          strokeWidth="1.25"
        />
        <path
          d="M 114.5 109.2 C 117.5 106.8 122.5 106.8 125.5 109.2"
          fill="none"
          stroke="var(--rw-hair-highlight)"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.72"
        />
        <path
          d="M 111.5 117.5 Q 120 121 128.5 117.5"
          fill="none"
          stroke="var(--rw-dress-shade)"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>
    );
  }

  // Default: 'medium' — classic soft Ghibli feathered layer
  return (
    <g data-part="avatar-hair" data-hair-style="medium">
      <path
        d="M 101 135 C 99.5 119.5 106.5 109.5 120 109.5 C 133.5 109.5 140.5 119.5 139 135 C 138.5 144 134.5 149.5 129 151 L 124 147.8 L 120 151.5 L 116 147.8 L 111 151 C 105.5 149.5 101.5 144 101 135 Z"
        fill="var(--rw-hair)"
        stroke="var(--rw-ink)"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path
        d="M 108.5 118 C 114.5 113 125.5 113 131.5 118"
        fill="none"
        stroke="var(--rw-hair-highlight)"
        strokeWidth="2.3"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path
        d="M 107 137 Q 112 145 113.5 148.5 M 133 137 Q 128 145 126.5 148.5"
        fill="none"
        stroke="var(--rw-hair-shade)"
        strokeWidth="1.35"
        strokeLinecap="round"
        opacity="0.62"
      />
    </g>
  );
}
