import type { DressStyle, GenderSet } from '../types';

export interface DressProps {
  style: DressStyle;
  genderSet?: GenderSet;
}

/**
 * Rear torso clothing silhouettes sized distinctly for male (wider, squarer shoulders)
 * and female (narrower, gently sloped shoulders) avatars, with 3-tone Ghibli fabric shading.
 * Neck base meets at (120, 154); chair backrest sits in front below y = 176.
 */
export function Dress({ style, genderSet = 'male' }: DressProps) {
  const isFemale = genderSet === 'female';
  const sxL = isFemale ? 89 : 82;
  const sxR = isFemale ? 151 : 158;
  const waistL = isFemale ? 93 : 88;
  const waistR = isFemale ? 147 : 152;
  const shoulderY = isFemale ? 159 : 157;
  const neckL = isFemale ? 113 : 111.5;
  const neckR = isFemale ? 127 : 128.5;

  if (style === 'tshirt') {
    return (
      <g data-part="dress" data-dress-style="tshirt">
        <path
          d={`M ${neckL} 153 Q 120 158 ${neckR} 153 L ${sxR} ${shoulderY} L ${sxR - 2} 174 L ${waistR} 198 L ${waistL} 198 L ${sxL + 2} 174 L ${sxL} ${shoulderY} Z`}
          fill="var(--rw-dress)"
          stroke="var(--rw-ink)"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        {/* Studio top-left light sweep & right shadow fold */}
        <path
          d={`M ${neckL} 155 Q 100 158 ${sxL + 3} 161 L ${sxL + 5} 182 Q 97 169 ${neckL + 1} 159 Z`}
          fill="var(--rw-dress-highlight)"
          opacity="0.52"
        />
        <path
          d={`M ${neckR - 1} 156 L ${sxR - 3} ${shoulderY + 2} L ${waistR - 2} 196 L 128 196 Q 134 176 ${neckR - 2} 156 Z`}
          fill="var(--rw-dress-shade)"
          opacity="0.34"
        />
        {/* Ribbed crew collar */}
        <path
          d={`M ${neckL - 1} 152.5 Q 120 160 ${neckR + 1} 152.5`}
          fill="none"
          stroke="var(--rw-dress-shade)"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <path
          d={`M ${neckL - 1} 152.5 Q 120 160 ${neckR + 1} 152.5`}
          fill="none"
          stroke="var(--rw-ink)"
          strokeWidth="1.15"
          strokeLinecap="round"
        />
        {/* Sleeve seam lines */}
        <path
          d={`M ${sxL + 7} 157 L ${sxL + 5} 174 M ${sxR - 7} 157 L ${sxR - 5} 174`}
          fill="none"
          stroke="var(--rw-dress-shade)"
          strokeWidth="1.15"
          opacity="0.6"
        />
      </g>
    );
  }

  if (style === 'panjabi') {
    return (
      <g data-part="dress" data-dress-style="panjabi">
        <path
          d={`M ${neckL} 152 L ${sxR - 2} ${shoulderY} L ${sxR} 178 L ${waistR + 1} 200 L ${waistL - 1} 200 L ${sxL} 178 L ${sxL + 2} ${shoulderY} Z`}
          fill="var(--rw-dress)"
          stroke="var(--rw-ink)"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        {/* Back yoke & vertical panel seams */}
        <path
          d={`M ${sxL + 6} 165 Q 120 169 ${sxR - 6} 165`}
          fill="none"
          stroke="var(--rw-dress-shade)"
          strokeWidth="1.2"
          opacity="0.7"
        />
        <path
          d="M 103 166 L 101 198 M 137 166 L 139 198"
          fill="none"
          stroke="var(--rw-dress-shade)"
          strokeWidth="1.1"
          opacity="0.5"
        />
        {/* Left highlight & subtle shadow */}
        <path
          d={`M ${neckL} 154 L ${sxL + 4} 160 L ${sxL + 6} 182 Q 98 168 ${neckL + 2} 156 Z`}
          fill="var(--rw-dress-highlight)"
          opacity="0.48"
        />
        {/* Mandarin / band collar */}
        <path
          d={`M ${neckL - 0.5} 150 Q 120 155.5 ${neckR + 0.5} 150 L ${neckR + 1.5} 156 Q 120 161 ${neckL - 1.5} 156 Z`}
          fill="var(--rw-dress-highlight)"
          stroke="var(--rw-ink)"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </g>
    );
  }

  if (style === 'kameez') {
    return (
      <g data-part="dress" data-dress-style="kameez">
        <path
          d={`M ${neckL + 1} 153.5 Q 120 159 ${neckR - 1} 153.5 L ${sxR} 159 L ${waistR + 2} 199 L ${waistL - 2} 199 L ${sxL} 159 Z`}
          fill="var(--rw-dress)"
          stroke="var(--rw-ink)"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        {/* Soft waist dart folds */}
        <path
          d="M 108 164 Q 106 180 105 197 M 132 164 Q 134 180 135 197"
          fill="none"
          stroke="var(--rw-dress-shade)"
          strokeWidth="1.25"
          opacity="0.55"
        />
        <path
          d={`M ${neckL + 2} 156 L ${sxL + 4} 161 L ${sxL + 5} 184 Q 99 170 ${neckL + 3} 158 Z`}
          fill="var(--rw-dress-highlight)"
          opacity="0.5"
        />
        {/* Piped boat-scoop collar */}
        <path
          d={`M ${neckL} 153 Q 120 160.5 ${neckR} 153`}
          fill="none"
          stroke="var(--rw-dress-shade)"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d={`M ${neckL} 153 Q 120 160.5 ${neckR} 153`}
          fill="none"
          stroke="var(--rw-ink)"
          strokeWidth="1.15"
          strokeLinecap="round"
        />
      </g>
    );
  }

  if (style === 'kurti') {
    return (
      <g data-part="dress" data-dress-style="kurti">
        <path
          d={`M ${neckL + 1} 153.5 Q 120 158.5 ${neckR - 1} 153.5 L ${sxR - 1} 159.5 L ${waistR + 4} 199 L ${waistL - 4} 199 L ${sxL + 1} 159.5 Z`}
          fill="var(--rw-dress)"
          stroke="var(--rw-ink)"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        {/* Back yoke & flared pleats */}
        <path
          d={`M ${sxL + 5} 165 Q 120 170 ${sxR - 5} 165`}
          fill="none"
          stroke="var(--rw-dress-highlight)"
          strokeWidth="1.3"
          opacity="0.7"
        />
        <path
          d="M 111 169 L 108 198 M 129 169 L 132 198"
          fill="none"
          stroke="var(--rw-dress-shade)"
          strokeWidth="1.2"
          opacity="0.58"
        />
        {/* Soft collar band */}
        <path
          d={`M ${neckL} 152.5 Q 120 158 ${neckR} 152.5 L ${neckR + 1} 156 Q 120 161.5 ${neckL - 1} 156 Z`}
          fill="var(--rw-dress-shade)"
          stroke="var(--rw-ink)"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      </g>
    );
  }

  if (style === 'abaya') {
    const abayaL = sxL - 5;
    const abayaR = sxR + 5;
    return (
      <g data-part="dress" data-dress-style="abaya">
        <path
          d={`M ${neckL + 1} 152 Q 120 157 ${neckR - 1} 152 L ${abayaR} 161 L ${abayaR + 4} 200 L ${abayaL - 4} 200 L ${abayaL} 161 Z`}
          fill="var(--rw-dress)"
          stroke="var(--rw-ink)"
          strokeWidth="1.35"
          strokeLinejoin="round"
        />
        {/* Graceful draped folds */}
        <path
          d={`M ${neckL} 156 L ${abayaL + 4} 164 L ${abayaL + 2} 196 Q 97 176 ${neckL + 2} 158 Z`}
          fill="var(--rw-dress-highlight)"
          opacity="0.38"
        />
        <path
          d="M 105 162 Q 102 182 100 199 M 120 164 L 120 199 M 135 162 Q 138 182 140 199"
          fill="none"
          stroke="var(--rw-dress-shade)"
          strokeWidth="1.35"
          opacity="0.52"
        />
      </g>
    );
  }

  // Default: 'shirt' — crisp button-down collar, back yoke, central pleat
  return (
    <g data-part="dress" data-dress-style="shirt">
      <path
        d={`M ${neckL} 153 L ${sxR} ${shoulderY} L ${waistR + 1} 198 L ${waistL - 1} 198 L ${sxL} ${shoulderY} Z`}
        fill="var(--rw-dress)"
        stroke="var(--rw-ink)"
        strokeWidth="1.35"
        strokeLinejoin="round"
      />
      {/* Left studio sheen & right cloth shade */}
      <path
        d={`M ${neckL + 1} 156 L ${sxL + 3} 160 L ${sxL + 6} 182 Q 97 168 ${neckL + 2} 157 Z`}
        fill="var(--rw-dress-highlight)"
        opacity="0.52"
      />
      <path
        d={`M ${neckR - 1} 156 L ${sxR - 2} 160 L ${waistR - 1} 196 L 129 196 Q 134 176 ${neckR - 2} 156 Z`}
        fill="var(--rw-dress-shade)"
        opacity="0.34"
      />
      {/* Back yoke & subtle box pleat */}
      <path
        d={`M ${sxL + 4} 164.5 Q 120 167.5 ${sxR - 4} 164.5`}
        fill="none"
        stroke="var(--rw-dress-shade)"
        strokeWidth="1.2"
        opacity="0.7"
      />
      <line
        x1="120"
        y1="166"
        x2="120"
        y2="195"
        stroke="var(--rw-dress-shade)"
        strokeWidth="1.2"
        opacity="0.5"
      />
      {/* Crisp two-point turned collar */}
      <path
        d={`M ${neckL - 1} 150.5 Q 120 155 ${neckR + 1} 150.5 L ${neckR + 4} 158.5 L 120 157 L ${neckL - 4} 158.5 Z`}
        fill="var(--rw-dress-highlight)"
        stroke="var(--rw-ink)"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </g>
  );
}
