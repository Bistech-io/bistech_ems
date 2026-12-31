export function Desk() {
  return (
    <g data-part="desk" aria-hidden="true">
      {/* Soft ambient floor shadow */}
      <ellipse cx={120} cy={146} rx={104} ry={9} fill="var(--rw-shadow)" />

      {/* Warm tapered wood desk legs */}
      <path d="M22 132 H33 L31 148 H24 Z" fill="var(--rw-desk-leg)" />
      <path d="M207 132 H218 L216 148 H209 Z" fill="var(--rw-desk-leg)" />

      {/* Main tabletop with Ghibli rounded silhouette */}
      <rect x={8} y={54} width={224} height={80} rx={10} fill="var(--rw-desk)" />

      {/* Soft sunlit upper-left desktop highlight */}
      <path
        d="M18 56 H130 Q84 59 18 76 Z"
        fill="var(--rw-paper)"
        opacity={0.14}
      />

      {/* Organic curved wood grain lines */}
      <path
        d="M18 79 Q75 76 122 80 Q176 84 222 79"
        fill="none"
        stroke="var(--rw-desk-grain)"
        strokeWidth={1.1}
        opacity={0.38}
      />
      <path
        d="M22 108 Q86 105 140 109 Q188 112 220 107"
        fill="none"
        stroke="var(--rw-desk-grain)"
        strokeWidth={1}
        opacity={0.32}
      />

      {/* Rounded beveled front edge */}
      <rect x={8} y={126} width={224} height={11} rx={5} fill="var(--rw-desk-edge)" />
      <line
        x1={15}
        y1={127}
        x2={225}
        y2={127}
        stroke="var(--rw-paper)"
        strokeWidth={0.9}
        opacity={0.22}
      />
    </g>
  );
}
