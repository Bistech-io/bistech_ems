import type { SignKind } from '../types';

export interface ChairSignProps {
  kind: SignKind;
  text: string;
}

function splitSignLines(raw: string): string[] {
  const clean = raw.trim();
  if (clean.length <= 13) return [clean];

  const words = clean.split(/\s+/);
  if (words.length === 1) {
    return [clean.slice(0, 14), clean.slice(14, 28)];
  }

  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= 15 || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  if (lines.length > 2) {
    return [lines[0]!, lines.slice(1).join(' ')];
  }
  return lines;
}

export function ChairSign({ kind, text }: ChairSignProps) {
  const isDnd = kind === 'dnd';
  const lines = splitSignLines(text);
  const longestLine = Math.max(...lines.map((line) => line.length), 1);

  const fontSize = isDnd
    ? 12
    : lines.length === 1
      ? longestLine > 11
        ? 8.4
        : 9.8
      : longestLine > 16
        ? 6.5
        : longestLine > 13
          ? 7.3
          : 8.2;

  return (
    <g data-part="chair-sign" data-kind={kind}>
      {/* Hanging cords anchored at sleek chair top rim (y=176) */}
      <line
        x1={103}
        y1={177}
        x2={103}
        y2={185}
        stroke="var(--rw-paper-border)"
        strokeWidth={1.2}
        aria-hidden="true"
      />
      <line
        x1={137}
        y1={177}
        x2={137}
        y2={185}
        stroke="var(--rw-paper-border)"
        strokeWidth={1.2}
        aria-hidden="true"
      />
      <circle cx={103} cy={187} r={1.5} fill="var(--rw-chair-rim)" aria-hidden="true" />
      <circle cx={137} cy={187} r={1.5} fill="var(--rw-chair-rim)" aria-hidden="true" />

      {/* Hanging card */}
      <rect
        x={86}
        y={184}
        width={68}
        height={29}
        rx={5}
        fill={isDnd ? 'var(--rw-dnd)' : 'var(--rw-paper)'}
        stroke={isDnd ? 'var(--rw-dnd-border)' : 'var(--rw-paper-border)'}
        strokeWidth={1.1}
        aria-hidden="true"
      />

      <text
        x={120}
        y={lines.length === 1 ? 202 : 196.5}
        textAnchor="middle"
        fontSize={fontSize}
        fontWeight={isDnd ? 800 : 600}
        letterSpacing={isDnd ? '0.08em' : '0em'}
        fontFamily={isDnd ? undefined : 'var(--rw-hand-font)'}
        fill={isDnd ? '#ffffff' : 'var(--rw-ink)'}
      >
        {lines.map((line, index) => (
          <tspan key={index} x={120} dy={index === 0 ? 0 : fontSize * 1.2}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}
