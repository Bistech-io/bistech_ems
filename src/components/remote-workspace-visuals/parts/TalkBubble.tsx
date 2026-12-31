import { ANCHORS, type AnchorPoint } from '../anchors';

export interface TalkBubbleProps {
  text: string;
  anchor?: AnchorPoint;
}

export function TalkBubble({ text, anchor = ANCHORS.talk }: TalkBubbleProps) {
  const clean = text.trim();
  const estimatedWidth = Math.max(82, Math.min(208, Math.round(clean.length * 4.9 + 28)));
  const isTwoLines = clean.length > 26;
  const bubbleHeight = isTwoLines ? 34 : 24;
  const tailHeight = 7;

  const boxX = Math.round(anchor.x - estimatedWidth / 2);
  const boxY = Math.round(anchor.y - tailHeight - bubbleHeight);
  const bottomY = boxY + bubbleHeight;

  return (
    <g data-part="talk-bubble">
      {/* Subtle soft shadow directly beneath bubble (floats cleanly above desk top) */}
      <rect
        x={boxX + 2}
        y={boxY + 2}
        width={estimatedWidth}
        height={bubbleHeight}
        rx={11}
        fill="var(--rw-shadow)"
        aria-hidden="true"
      />

      {/* Pointer tail stopping above the desk so laptop, props, and head stay 100% visible */}
      <polygon
        points={`${anchor.x - 5.5},${bottomY - 1} ${anchor.x + 5.5},${bottomY - 1} ${anchor.x},${anchor.y}`}
        fill="var(--rw-paper)"
        stroke="var(--rw-paper-border)"
        strokeWidth={1.1}
        strokeLinejoin="round"
        aria-hidden="true"
      />

      <rect
        x={boxX}
        y={boxY}
        width={estimatedWidth}
        height={bubbleHeight}
        rx={11}
        fill="var(--rw-paper)"
        stroke="var(--rw-paper-border)"
        strokeWidth={1.1}
        aria-hidden="true"
      />

      <rect
        x={anchor.x - 4.5}
        y={bottomY - 2}
        width={9}
        height={3}
        fill="var(--rw-paper)"
        aria-hidden="true"
      />

      <foreignObject
        x={boxX + 8}
        y={boxY + 4}
        width={estimatedWidth - 16}
        height={bubbleHeight - 8}
      >
        <div className="rw-talk-text">{clean}</div>
      </foreignObject>
    </g>
  );
}
