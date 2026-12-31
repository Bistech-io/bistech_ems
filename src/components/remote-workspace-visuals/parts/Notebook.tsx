export function Notebook() {
  return (
    <g data-part="notebook" aria-hidden="true">
      {/* Open notebook beside keyboard */}
      <rect x={156} y={95} width={25} height={19} rx={2.5} fill="#506b5c" />
      <rect x={157.5} y={96.5} width={10.5} height={16} rx={1} fill="var(--rw-paper)" />
      <rect x={169} y={96.5} width={10.5} height={16} rx={1} fill="var(--rw-paper)" />
      <line x1={168.5} y1={96.5} x2={168.5} y2={112.5} stroke="var(--rw-paper-border)" strokeWidth={1} />
      <line x1={159.5} y1={100.5} x2={166} y2={100.5} stroke="var(--rw-ink-muted)" strokeWidth={0.8} opacity={0.45} />
      <line x1={159.5} y1={104} x2={165} y2={104} stroke="var(--rw-ink-muted)" strokeWidth={0.8} opacity={0.45} />
      <line x1={170.5} y1={100.5} x2={177.5} y2={100.5} stroke="var(--rw-ink-muted)" strokeWidth={0.8} opacity={0.45} />
      <line x1={170.5} y1={104} x2={176.5} y2={104} stroke="var(--rw-ink-muted)" strokeWidth={0.8} opacity={0.45} />
      <line
        x1={172}
        y1={110.5}
        x2={182}
        y2={101.5}
        stroke="#394f73"
        strokeWidth={1.7}
        strokeLinecap="round"
      />
    </g>
  );
}
