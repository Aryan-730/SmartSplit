/**
 * Signature SmartSplit element: a proportional horizontal bar
 * showing how an amount is divided across segments.
 */
export function SplitBar({ segments = [], className = '' }) {
  const valid = segments.filter((s) => s.value > 0);
  const total = valid.reduce((sum, s) => sum + s.value, 0);
  if (total <= 0) return null;

  return (
    <div
      className={`flex h-2 w-full overflow-hidden rounded-full bg-[var(--ss-surface)] ${className}`}
      role="img"
      aria-label="Proportional split bar"
    >
      {valid.map((seg, i) => (
        <div
          key={seg.key || i}
          style={{
            width: `${(seg.value / total) * 100}%`,
            backgroundColor: seg.color,
          }}
          title={seg.label}
        />
      ))}
    </div>
  );
}
