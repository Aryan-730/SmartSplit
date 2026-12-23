import { useEffect, useRef, useState } from 'react';
import { formatINR } from '../utils/currency.js';

function formatShortDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
  });
}

/**
 * Shows itemized expenses and confirmed payments behind a balance.
 * - Default: latest 3 items
 * - Expanded: ~300px chat-style scroll area, oldest at top, newest at bottom, opens at bottom
 */
export function BalanceBreakdown({ items = [], direction = 'toPay' }) {
  const [expanded, setExpanded] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (expanded && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [expanded, items.length]);

  if (!items || items.length === 0) return null;

  const hasMore = items.length > 3;
  const visible = expanded ? items : items.slice(-3);

  const renderRow = (item) => {
    // In `toPay` view, positive = I owe (+), negative = payment/credit (−).
    // In `toGet` view, flip sign so items that increase what I get show positive.
    const signed = direction === 'toGet' ? -item.amountPaise : item.amountPaise;
    const isMinus = signed < 0;
    const displayAmount = `${isMinus ? '−' : ''}${formatINR(Math.abs(signed))}`;

    return (
      <li key={item.id} className="flex items-start justify-between gap-2 text-[11px] leading-snug">
        <span className="min-w-0 flex-1 text-[var(--ss-muted)]">
          • <span className="font-medium text-[var(--ss-text)]">{item.label || 'Expense'}</span>{' '}
          <span>{formatShortDate(item.date)}</span>
        </span>
        <span
          className="shrink-0 font-semibold tabular-nums"
          style={{ color: isMinus ? 'var(--ss-green)' : 'var(--ss-text)' }}
        >
          {displayAmount}
        </span>
      </li>
    );
  };

  return (
    <div className="mt-2 border-t border-[var(--ss-border)] pt-2">
      <ul
        ref={scrollRef}
        className={`space-y-1.5 ${expanded ? 'max-h-[300px] overflow-y-auto pr-1' : ''}`}
      >
        {visible.map(renderRow)}
      </ul>
      {hasMore && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-1.5 text-[11px] font-semibold text-[var(--ss-primary)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ss-primary)] rounded"
        >
          {expanded ? 'View less' : `View more (${items.length - 3})`}
        </button>
      )}
    </div>
  );
}
