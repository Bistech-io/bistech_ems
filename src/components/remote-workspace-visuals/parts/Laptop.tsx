import { useId } from 'react';
import type { LaptopMode } from '../types';

export interface LaptopProps {
  mode: LaptopMode;
}

const CODE_BARS: ReadonlyArray<{ x: number; y: number; w: number; opacity: number }> = [
  { x: 94, y: 74, w: 15, opacity: 0.88 },
  { x: 94, y: 79.5, w: 34, opacity: 0.72 },
  { x: 99, y: 85, w: 26, opacity: 0.56 },
  { x: 99, y: 90.5, w: 38, opacity: 0.68 },
  { x: 94, y: 96, w: 24, opacity: 0.54 },
];

export function Laptop({ mode }: LaptopProps) {
  const reactId = useId();
  const clipId = `rw-screen-clip-${reactId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  if (mode === 'closed') {
    return (
      <g data-part="laptop" data-mode="closed" aria-hidden="true">
        <rect x={85} y={71} width={72} height={33} rx={5} fill="var(--rw-shadow)" />
        <rect x={84} y={67} width={72} height={33} rx={5} fill="var(--rw-laptop)" />
        <rect x={84} y={96} width={72} height={4} rx={2} fill="var(--rw-laptop-shade)" />
        <rect x={102} y={68.5} width={36} height={2} rx={1} fill="var(--rw-laptop-shade)" />
        <circle cx={120} cy={83} r={3} fill="var(--rw-paper)" opacity={0.38} />
      </g>
    );
  }

  return (
    <g data-part="laptop" data-mode={mode} aria-hidden="true">
      {/* Subtle desk contact shadow */}
      <ellipse cx={120} cy={123} rx={42} ry={3.5} fill="var(--rw-shadow)" />

      {/* Keyboard base resting smoothly on desk */}
      <path
        d="M84 107 H156 L160 120 Q160.5 122.5 158 122.5 H82 Q79.5 122.5 80 120 Z"
        fill="var(--rw-laptop-shade)"
      />
      <rect x={90} y={109} width={60} height={7} rx={1.5} fill="var(--rw-laptop)" />
      <rect x={112} y={117.5} width={16} height={3.5} rx={1} fill="var(--rw-laptop)" opacity={0.85} />

      {/* Brushed aluminum display lid */}
      <rect x={86} y={66} width={68} height={42} rx={4.5} fill="var(--rw-laptop)" />

      {mode === 'dimmed' ? (
        <>
          <rect x={90} y={70} width={60} height={34} rx={2.5} fill="var(--rw-screen-dim)" />
          <rect x={110} y={86} width={20} height={2.5} rx={1.2} fill="var(--rw-screen-line)" opacity={0.28} />
        </>
      ) : mode === 'video' ? (
        <>
          <rect x={90} y={70} width={60} height={34} rx={2.5} fill="var(--rw-laptop-shade)" />
          {[
            { x: 92, y: 72, bg: '#386852' },
            { x: 121, y: 72, bg: '#3e5776' },
            { x: 92, y: 88, bg: '#674c68' },
            { x: 121, y: 88, bg: '#57684b' },
          ].map((tile) => (
            <g key={`${tile.x}-${tile.y}`}>
              <rect x={tile.x} y={tile.y} width={27} height={14} rx={2} fill={tile.bg} />
              <circle cx={tile.x + 13.5} cy={tile.y + 5.3} r={2.7} fill="#efeae0" opacity={0.85} />
              <path
                d={`M${tile.x + 8} ${tile.y + 13.3} Q${tile.x + 13.5} ${tile.y + 8} ${tile.x + 19} ${tile.y + 13.3} Z`}
                fill="#efeae0"
                opacity={0.85}
              />
            </g>
          ))}
        </>
      ) : (
        <>
          <defs>
            <clipPath id={clipId}>
              <rect x={90} y={70} width={60} height={34} rx={2.5} />
            </clipPath>
          </defs>

          {/* Soft sage-cream glowing display */}
          <rect x={90} y={70} width={60} height={34} rx={2.5} fill="var(--rw-screen)" />

          {/* Upward-scrolling typing lines clipped strictly to the screen */}
          <g clipPath={`url(#${clipId})`}>
            <g className="rw-laptop-scroll">
              {CODE_BARS.map((bar) => (
                <rect
                  key={`a-${bar.y}`}
                  x={bar.x}
                  y={bar.y}
                  width={bar.w}
                  height={2}
                  rx={1}
                  fill="var(--rw-screen-line)"
                  opacity={bar.opacity}
                />
              ))}
              {CODE_BARS.map((bar) => (
                <rect
                  key={`b-${bar.y}`}
                  x={bar.x}
                  y={bar.y + 28}
                  width={bar.w}
                  height={2}
                  rx={1}
                  fill="var(--rw-screen-line)"
                  opacity={bar.opacity}
                />
              ))}
            </g>
            {/* Blinking writing cursor at bottom-left line */}
            <rect
              className="rw-laptop-cursor"
              x={121}
              y={96}
              width={2.2}
              height={2.6}
              rx={0.6}
              fill="var(--rw-highlight)"
              opacity={0}
            />
          </g>

          <path d="M92 72 H120 L102 102 H92 Z" fill="#ffffff" opacity={0.14} />
        </>
      )}
    </g>
  );
}
