export interface NameplateProps {
  name: string;
  designation: string;
  highlighted?: boolean;
}

function truncateText(value: string, maxChars: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxChars) return trimmed;
  return `${trimmed.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

export function Nameplate({ name, designation, highlighted = false }: NameplateProps) {
  const displayName = truncateText(name, 20);
  const displayDesignation = truncateText(designation, 30);

  const frameTop = highlighted ? 'var(--rw-own-plate-top, #a98344)' : 'var(--rw-nameplate-top)';
  const frameFill = highlighted ? 'var(--rw-own-plate-frame, #86652f)' : 'var(--rw-nameplate-frame)';
  const faceFill = highlighted ? 'var(--rw-own-plate-bg, #24322b)' : 'var(--rw-paper)';
  const nameFill = highlighted ? 'var(--rw-own-plate-ink, #f5efe1)' : 'var(--rw-ink)';
  const subFill = highlighted ? 'var(--rw-own-plate-muted, #cdc4ae)' : 'var(--rw-ink-muted)';

  return (
    <g data-part="nameplate" data-own={highlighted ? 'true' : undefined}>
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

      {/* Beveled plaque frame (walnut for teammates, warm antique brass for own desk) */}
      <polygon
        points="36,222 204,222 210,226 30,226"
        fill={frameTop}
        aria-hidden="true"
      />
      <rect
        x={30}
        y={225.5}
        width={180}
        height={30.5}
        rx={5.5}
        fill={frameFill}
        aria-hidden="true"
      />

      {/* Inner plaque face (ivory parchment vs engraved dark slate for own desk) */}
      <rect
        x={34}
        y={228}
        width={172}
        height={25}
        rx={3.5}
        fill={faceFill}
        aria-hidden="true"
      />
      {highlighted && (
        <rect
          x={36}
          y={229.5}
          width={168}
          height={22}
          rx={2.5}
          fill="none"
          stroke="var(--rw-brass)"
          strokeWidth={0.75}
          opacity={0.72}
          aria-hidden="true"
        />
      )}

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
        fill={nameFill}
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
          fill={subFill}
        >
          {displayDesignation}
        </text>
      )}
    </g>
  );
}
