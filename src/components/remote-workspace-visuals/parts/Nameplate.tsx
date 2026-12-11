export interface NameplateProps {
  name: string;
  designation: string;
}

function truncateText(value: string, maxChars: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxChars) return trimmed;
  return `${trimmed.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

export function Nameplate({ name, designation }: NameplateProps) {
  const displayName = truncateText(name, 20);
  const displayDesignation = truncateText(designation, 30);

  return (
    <g data-part="nameplate">
      {/* Soft warm plaque shadow */}
      <rect
        x={32}
        y={254}
        width={176}
        height={5}
        rx={2.5}
        fill="var(--rw-shadow)"
        aria-hidden="true"
      />

      {/* Warm beveled timber frame */}
      <polygon
        points="36,222 204,222 210,226 30,226"
        fill="var(--rw-nameplate-top)"
        aria-hidden="true"
      />
      <rect
        x={30}
        y={225.5}
        width={180}
        height={30.5}
        rx={5.5}
        fill="var(--rw-nameplate-frame)"
        aria-hidden="true"
      />

      {/* Inner cream plaque face */}
      <rect
        x={34}
        y={228}
        width={172}
        height={25}
        rx={3.5}
        fill="var(--rw-paper)"
        aria-hidden="true"
      />

      {/* Tiny warm brass rivets */}
      <circle cx={40} cy={240.5} r={1.3} fill="var(--rw-brass)" aria-hidden="true" />
      <circle cx={200} cy={240.5} r={1.3} fill="var(--rw-brass)" aria-hidden="true" />

      {/* Bold visible name */}
      <text
        x={120}
        y={239.5}
        textAnchor="middle"
        fontSize={11}
        fontWeight={700}
        letterSpacing="-0.015em"
        fill="var(--rw-ink)"
      >
        {displayName}
      </text>

      {/* Clear fine-print designation beneath name */}
      {displayDesignation && (
        <text
          x={120}
          y={249}
          textAnchor="middle"
          fontSize={6.8}
          fontWeight={500}
          fill="var(--rw-ink-muted)"
        >
          {displayDesignation}
        </text>
      )}
    </g>
  );
}
