interface RemoteWorkIconProps {
  className?: string;
  strokeWidth?: number;
}

/** A person with a laptop inside a house. Drawn on the same 24px grid as the Lucide icons. */
export function RemoteWorkIcon({ className, strokeWidth = 2 }: RemoteWorkIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M21.8 10.4 12.7 2.2a1.1 1.1 0 0 0-1.4 0L2.2 10.4M4.3 8.9v10.6a2.3 2.3 0 0 0 2.3 2.3h11.2" />
      {/* Thinner, so the small parts stay apart at 21px. */}
      <g strokeWidth={strokeWidth * 0.82}>
        <circle cx="11.3" cy="9.9" r="2.3" />
        <path d="M7.6 18.2c0-2.2 1.3-3.6 3.4-3.7M10.6 18.3h9.1l2-5.2h-6.6l-2 5.2" />
      </g>
    </svg>
  );
}
