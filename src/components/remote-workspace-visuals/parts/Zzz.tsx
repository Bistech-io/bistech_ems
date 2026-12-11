import { ANCHORS } from '../anchors';

export function Zzz() {
  const { x, y } = ANCHORS.zzz;

  return (
    <g data-part="zzz" aria-hidden="true">
      <text
        x={x}
        y={y + 6}
        fontSize={9}
        fontWeight={700}
        fill="var(--rw-highlight)"
        className="rw-zzz-letter rw-zzz-1"
      >
        z
      </text>
      <text
        x={x + 9}
        y={y - 3}
        fontSize={12}
        fontWeight={700}
        fill="var(--rw-highlight)"
        className="rw-zzz-letter rw-zzz-2"
      >
        z
      </text>
      <text
        x={x + 19}
        y={y - 14}
        fontSize={15}
        fontWeight={800}
        fill="var(--rw-highlight)"
        className="rw-zzz-letter rw-zzz-3"
      >
        Z
      </text>
    </g>
  );
}
