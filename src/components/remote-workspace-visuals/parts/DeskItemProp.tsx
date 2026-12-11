import type { DeskItem } from '../types';

export interface DeskItemPropProps {
  item: DeskItem;
  x?: number;
  y?: number;
}

function renderItemGlyph(item: DeskItem) {
  switch (item) {
    case 'plant':
      return (
        <>
          <ellipse cx={0} cy={4} rx={10.5} ry={3.4} fill="var(--rw-shadow)" />
          <path d="M-8 -8 H8 L6 3.5 H-6 Z" fill="#c07352" />
          <rect x={-9.5} y={-11} width={19} height={3.5} rx={1.5} fill="#d28666" />
          <ellipse cx={-5.5} cy={-16} rx={4.8} ry={8} transform="rotate(-24 -5.5 -16)" fill="#4d8a64" />
          <ellipse cx={5.5} cy={-16} rx={4.8} ry={8} transform="rotate(24 5.5 -16)" fill="#3f7755" />
          <ellipse cx={0} cy={-19.5} rx={4.5} ry={8.8} fill="#5ca075" />
        </>
      );

    case 'coffee_mug':
      return (
        <>
          <ellipse cx={0} cy={4} rx={10} ry={3.4} fill="var(--rw-shadow)" />
          <path
            d="M7.5 -10.5 C13 -10.5 13 -1.5 7.5 -1.5"
            fill="none"
            stroke="#dfd8c8"
            strokeWidth={2.5}
            strokeLinecap="round"
          />
          <rect x={-8} y={-13.5} width={16} height={17} rx={3.5} fill="#f4f0e6" />
          <ellipse cx={0} cy={-12} rx={6.4} ry={2.2} fill="#6b462e" />
          <rect x={-6} y={-7} width={12} height={4} rx={1} fill="#458361" opacity={0.85} />
          <path
            d="M-3 -16.5 Q-4.5 -19 -2.5 -21.5 M3 -16.5 Q4.5 -19 2.5 -21.5"
            fill="none"
            stroke="var(--rw-paper)"
            strokeWidth={1.1}
            strokeLinecap="round"
            opacity={0.55}
          />
        </>
      );

    case 'table_lamp':
      return (
        <>
          <ellipse cx={2} cy={4.5} rx={10.5} ry={3.3} fill="var(--rw-shadow)" />
          <ellipse cx={4} cy={2.5} rx={8} ry={2.9} fill="#454e57" />
          <path
            d="M4 1 L8 -13.5 L-3 -19"
            fill="none"
            stroke="#64707c"
            strokeWidth={2.3}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M-10 -18 L-2 -23.5 L4 -15.5 L-7 -12.5 Z" fill="#d3a349" />
          <circle cx={-4.5} cy={-14} r={2.2} fill="#fff3c9" />
        </>
      );

    case 'pen_pot':
      return (
        <>
          <ellipse cx={0} cy={4} rx={9} ry={3.2} fill="var(--rw-shadow)" />
          <line x1={-4} y1={-11} x2={-6} y2={-21.5} stroke="#d3a349" strokeWidth={2.1} strokeLinecap="round" />
          <line x1={0} y1={-11} x2={0.5} y2={-23} stroke="#394f73" strokeWidth={2.1} strokeLinecap="round" />
          <line x1={4} y1={-11} x2={6.5} y2={-20.5} stroke="#c85c5c" strokeWidth={2.1} strokeLinecap="round" />
          <path d="M-7.5 -13 H7.5 L6 3.5 H-6 Z" fill="#526a7e" />
          <rect x={-8} y={-14} width={16} height={3} rx={1.2} fill="#668299" />
        </>
      );

    case 'clock':
      return (
        <>
          <ellipse cx={0} cy={4} rx={10} ry={3.2} fill="var(--rw-shadow)" />
          {/* Little brass alarm bells & feet */}
          <circle cx={-7} cy={-16} r={3} fill="#cfa857" />
          <circle cx={7} cy={-16} r={3} fill="#cfa857" />
          <line x1={-5.5} y1={1} x2={-7} y2={4} stroke="#9c7e42" strokeWidth={1.8} strokeLinecap="round" />
          <line x1={5.5} y1={1} x2={7} y2={4} stroke="#9c7e42" strokeWidth={1.8} strokeLinecap="round" />
          {/* Sage clock casing & cream face */}
          <circle cx={0} cy={-7} r={10.2} fill="#4d7d64" />
          <circle cx={0} cy={-7} r={8.2} fill="#faf6ec" />
          <path
            d="M-3.5 -9.5 L0 -7 L4.5 -8.5"
            fill="none"
            stroke="#2b2d2e"
            strokeWidth={1.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx={0} cy={-7} r={1} fill="#b94851" />
        </>
      );

    case 'calendar':
      return (
        <>
          <ellipse cx={0} cy={4} rx={11.5} ry={3.2} fill="var(--rw-shadow)" />
          {/* Tent stand back edge */}
          <path d="M-11 2 L-8 -15 H9 L12 2 Z" fill="#3a444d" />
          {/* Cream desk calendar page */}
          <rect x={-10} y={-14} width={20} height={17} rx={2} fill="#faf6ec" />
          <rect x={-10} y={-14} width={20} height={5} rx={1.5} fill="#c05a52" />
          {/* Spiral coils */}
          <line x1={-6} y1={-16} x2={-6} y2={-12.5} stroke="#949ea8" strokeWidth={1.4} strokeLinecap="round" />
          <line x1={0} y1={-16} x2={0} y2={-12.5} stroke="#949ea8" strokeWidth={1.4} strokeLinecap="round" />
          <line x1={6} y1={-16} x2={6} y2={-12.5} stroke="#949ea8" strokeWidth={1.4} strokeLinecap="round" />
          {/* Stylized date mark */}
          <rect x={-6.5} y={-6} width={13} height={2} rx={1} fill="#8a9199" opacity={0.65} />
          <rect x={-6.5} y={-2} width={9} height={2} rx={1} fill="#458361" opacity={0.8} />
        </>
      );

    case 'notebook_stack':
      return (
        <>
          <ellipse cx={0} cy={4.5} rx={13} ry={3.6} fill="var(--rw-shadow)" />
          {/* Bottom slate-blue notebook */}
          <rect x={-12} y={-4.5} width={24} height={8} rx={1.8} fill="#4a6380" />
          <rect x={-10.5} y={-3} width={21} height={2} rx={0.8} fill="#f4f0e6" />
          {/* Middle ochre notebook (slightly offset) */}
          <rect x={-10.5} y={-11.5} width={23} height={7.5} rx={1.8} fill="#cf9f4c" />
          <rect x={-9} y={-10} width={20} height={1.8} rx={0.8} fill="#f4f0e6" />
          {/* Top sage hardcover notebook + red bookmark ribbon */}
          <rect x={-11.5} y={-18} width={22} height={7} rx={1.8} fill="#4d8a64" />
          <path d="M5 -13 V-4 L7.5 -6 L10 -4 V-13 Z" fill="#c05a52" />
        </>
      );

    case 'water_bottle':
      return (
        <>
          <ellipse cx={0} cy={4} rx={7} ry={2.8} fill="var(--rw-shadow)" />
          {/* Insulated tumbler body */}
          <rect x={-5.5} y={-16} width={11} height={20} rx={3} fill="#7bb7a8" />
          <rect x={-3.5} y={-14} width={2} height={15} rx={1} fill="#ffffff" opacity={0.3} />
          {/* Steel collar & loop cap */}
          <rect x={-4.5} y={-19.5} width={9} height={4} rx={1.2} fill="#cfd6dd" />
          <rect x={-2.5} y={-22} width={5} height={3} rx={1} fill="#3a4147" />
        </>
      );

    case 'rubiks_cube':
      return (
        <>
          <ellipse cx={0} cy={4} rx={10.5} ry={3.4} fill="var(--rw-shadow)" />
          <rect x={-8.5} y={-14} width={17} height={17} rx={2.2} fill="#30353b" />
          <rect x={-7} y={-12.5} width={4.2} height={4.2} rx={0.7} fill="#df665f" />
          <rect x={-2.1} y={-12.5} width={4.2} height={4.2} rx={0.7} fill="#efd06c" />
          <rect x={2.8} y={-12.5} width={4.2} height={4.2} rx={0.7} fill="#669ee0" />
          <rect x={-7} y={-7.6} width={4.2} height={4.2} rx={0.7} fill="#63b584" />
          <rect x={-2.1} y={-7.6} width={4.2} height={4.2} rx={0.7} fill="#f4f0e6" />
          <rect x={2.8} y={-7.6} width={4.2} height={4.2} rx={0.7} fill="#e6954f" />
          <rect x={-7} y={-2.7} width={4.2} height={4.2} rx={0.7} fill="#669ee0" />
          <rect x={-2.1} y={-2.7} width={4.2} height={4.2} rx={0.7} fill="#df665f" />
          <rect x={2.8} y={-2.7} width={4.2} height={4.2} rx={0.7} fill="#efd06c" />
        </>
      );

    case 'toy_car':
      return (
        <>
          <ellipse cx={0} cy={3.5} rx={13.5} ry={3.4} fill="var(--rw-shadow)" />
          <rect x={-13} y={-8} width={26} height={9} rx={4} fill="#ca5952" />
          <path d="M-7.5 -8 L-4.5 -14 H5 L8 -8 Z" fill="#ad4640" />
          <rect x={-4} y={-12.5} width={8.5} height={3.5} rx={1.2} fill="#d6ebf7" />
          <circle cx={-7} cy={1} r={3} fill="#2d3238" />
          <circle cx={7} cy={1} r={3} fill="#2d3238" />
          <circle cx={-7} cy={1} r={1.2} fill="#cfd6dd" />
          <circle cx={7} cy={1} r={1.2} fill="#cfd6dd" />
        </>
      );
  }
}

export function DeskItemProp({ item, x = 204, y = 74 }: DeskItemPropProps) {
  return (
    <g
      data-part="desk-item"
      data-item={item}
      transform={`translate(${x} ${y})`}
      aria-hidden="true"
    >
      {renderItemGlyph(item)}
    </g>
  );
}
