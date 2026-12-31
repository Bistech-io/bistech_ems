import { resolveStickyPalette, type StickyNotePalette } from '../palette';

export interface StickyNoteProps {
  text: string;
  palette?: StickyNotePalette;
}

export function StickyNote({ text, palette }: StickyNoteProps) {
  const colors = palette ?? resolveStickyPalette(text);

  return (
    <g data-part="sticky-note" transform="rotate(-3 38 106)">
      <rect x={17} y={90} width={43} height={35} rx={2} fill="var(--rw-shadow)" aria-hidden="true" />
      <path d="M16 88 H59 V116 L51.5 123.5 H16 Z" fill={colors.bg} aria-hidden="true" />
      <rect x={16} y={88} width={43} height={5.5} fill={colors.top} aria-hidden="true" />
      <path d="M51.5 116 H59 L51.5 123.5 Z" fill={colors.fold} aria-hidden="true" />
      <foreignObject x={18} y={94.8} width={37.5} height={21.2}>
        <div className="rw-sticky-text" style={{ color: colors.ink }}>
          {text}
        </div>
      </foreignObject>
    </g>
  );
}
