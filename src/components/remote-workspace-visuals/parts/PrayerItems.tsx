export function PrayerItems() {
  return (
    <g data-part="prayer-items" aria-hidden="true">
      {/* Smartphone placed neatly on the right side of the desk (clear of laptop) */}
      <rect x={164} y={100} width={13} height={20} rx={2.5} fill="#2d333a" />
      <rect x={165.4} y={101.8} width={10.2} height={16.2} rx={1.2} fill="#424b55" />
      <circle cx={170.5} cy={100.9} r={0.65} fill="#6b7683" />

      {/* Folded leather wallet next to phone on right side */}
      <rect x={181} y={104} width={20} height={14} rx={2.4} fill="#764b31" />
      <rect x={182.8} y={105.8} width={16.4} height={10.4} rx={1.4} fill="#603a23" opacity={0.55} />
      <rect x={196.2} y={109.2} width={4.8} height={3.8} rx={1} fill="#946243" />

      {/* Wristwatch neatly placed on the far right */}
      <rect x={208.5} y={101} width={5} height={18.5} rx={1.8} fill="#5a4334" />
      <circle cx={211} cy={110.25} r={5} fill="#939ba4" />
      <circle cx={211} cy={110.25} r={3.6} fill="#faf6ec" />
      <line x1={211} y1={110.25} x2={211} y2={107.6} stroke="#2b2d2e" strokeWidth={0.9} strokeLinecap="round" />
      <line x1={211} y1={110.25} x2={213.2} y2={110.9} stroke="#2b2d2e" strokeWidth={0.9} strokeLinecap="round" />
    </g>
  );
}
