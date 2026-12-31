export function LunchSet() {
  return (
    <g data-part="lunch-set" aria-hidden="true">
      {/* Cozy ceramic plate */}
      <ellipse cx={112} cy={117} rx={21} ry={10.5} fill="var(--rw-shadow)" />
      <ellipse cx={112} cy={115} rx={20} ry={10} fill="#f5f1e6" />
      <ellipse cx={112} cy={115} rx={15} ry={7.4} fill="#e7e1d4" />
      <ellipse cx={106} cy={114} rx={6.4} ry={4.4} fill="#faf7ef" />
      <ellipse cx={117} cy={113} rx={5.4} ry={3.6} fill="#cb7641" />
      <ellipse cx={115} cy={118.3} rx={4.4} ry={2.3} fill="#509d67" />

      {/* Spoon & fork */}
      <line x1={87} y1={109} x2={87} y2={122} stroke="#949ea8" strokeWidth={1.8} strokeLinecap="round" />

      {/* Clear glass of water */}
      <ellipse cx={145} cy={119} rx={7} ry={2.8} fill="var(--rw-shadow)" />
      <path d="M139.5 105 H150.5 L149 118.5 H141 Z" fill="#cde8f4" opacity={0.9} />
      <path d="M140.2 109.5 H149.8 L149 118.5 H141 Z" fill="#84c3e2" opacity={0.85} />
      <ellipse cx={145} cy={105} rx={5.5} ry={1.7} fill="#e6f5fc" />
    </g>
  );
}
