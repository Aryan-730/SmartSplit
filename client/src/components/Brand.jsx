/**
 * Original SmartSplit SVG mark: a coin divided into two offset halves
 * (teal + warm marigold) representing a cleanly split bill.
 */
export function LogoMark({ size = 28 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M15 4.5C9.2 4.5 4.5 9.2 4.5 15s4.7 10.5 10.5 10.5V4.5z"
        fill="var(--ss-primary)"
      />
      <path
        d="M17.5 6.5v21c5.8 0 10.5-4.7 10.5-10.5S23.3 6.5 17.5 6.5z"
        fill="var(--ss-marigold)"
      />
    </svg>
  );
}

export function BrandWordmark({ size = 26, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark size={size} />
      <span className="font-display text-lg font-extrabold tracking-tight text-[var(--ss-text)]">
        Smart<span style={{ color: 'var(--ss-primary)' }}>Split</span>
      </span>
    </span>
  );
}
