export interface StickyNoteProps {
  text: string;
}

export function StickyNote({ text }: StickyNoteProps) {
  return (
    <g data-part="sticky-note" transform="rotate(-3 38 106)">
      <rect x={17} y={90} width={43} height={35} rx={2} fill="var(--rw-shadow)" aria-hidden="true" />
      <path d="M16 88 H59 V116 L51.5 123.5 H16 Z" fill="var(--rw-sticky)" aria-hidden="true" />
      <rect x={16} y={88} width={43} height={5.5} fill="var(--rw-sticky-top)" aria-hidden="true" />
      <path d="M51.5 116 H59 L51.5 123.5 Z" fill="var(--rw-sticky-fold)" aria-hidden="true" />
      <foreignObject x={18.5} y={95} width={36.5} height={21.6}>
        <div className="rw-sticky-text">{text}</div>
      </foreignObject>
    </g>
  );
}
