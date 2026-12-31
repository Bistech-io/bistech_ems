export function Chair() {
  return (
    <g data-part="chair" aria-hidden="true">
      {/* Ground shadow under chair base */}
      <ellipse cx={120} cy={217} rx={39} ry={4.5} fill="var(--rw-shadow)" />

      {/* Soft ergonomic armrests flanking lower torso */}
      <rect x={76} y={182} width={7} height={20} rx={3.5} fill="var(--rw-chair-shade)" />
      <rect x={157} y={182} width={7} height={20} rx={3.5} fill="var(--rw-chair-shade)" />

      {/* Pedestal column & base above nameplate */}
      <rect x={114} y={208} width={12} height={8} rx={2.5} fill="var(--rw-chair-shade)" />
      <rect x={104} y={214} width={32} height={3.5} rx={1.75} fill="var(--rw-chair-shade)" />

      {/* Sleeker mid-back chair (exposes shoulders, outfit back & drape cleanly) */}
      <path
        d="M84 185 Q84 176 95 176 H145 Q156 176 156 185 V202 Q156 211 146 211 H94 Q84 211 84 202 Z"
        fill="var(--rw-chair)"
      />
      <path
        d="M95 178.5 H145"
        stroke="var(--rw-chair-rim)"
        strokeWidth={1.6}
        strokeLinecap="round"
        opacity={0.75}
      />
      <rect x={90} y={182} width={60} height={24} rx={7.5} fill="var(--rw-chair-shade)" />
    </g>
  );
}
