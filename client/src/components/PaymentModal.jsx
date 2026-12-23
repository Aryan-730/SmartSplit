import { useState } from 'react';
import { X } from 'lucide-react';
import { Button, Input, Alert } from './ui.jsx';
import { BalanceBreakdown } from './BalanceBreakdown.jsx';
import { formatINR, rupeesToPaise } from '../utils/currency.js';
import { apiRequest } from '../api/client.js';

export function PaymentModal({ roomId, target, onClose, onSaved }) {
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('upi');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const maxAllowed = target.maxPayablePaise ?? target.amountPaise;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const amountPaise = rupeesToPaise(amount);
      if (amountPaise > maxAllowed) {
        throw new Error(`Amount cannot exceed ${formatINR(maxAllowed)}.`);
      }
      await apiRequest(`/api/rooms/${roomId}/payments`, {
        method: 'POST',
        body: { toUserId: target.userId, amountPaise, method },
      });
      onSaved();
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="w-full max-w-md space-y-4 rounded-t-3xl border border-[var(--ss-border)] bg-[var(--ss-card)] p-5 shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Paid to {target.name}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="ss-tap flex items-center justify-center rounded-xl bg-[var(--ss-surface)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="rounded-xl bg-[var(--ss-surface)] p-3 text-xs space-y-1">
          {target.upiId && (
            <div className="flex justify-between gap-2">
              <span className="text-[var(--ss-muted)]">UPI ID</span>
              <span className="font-mono font-semibold">{target.upiId}</span>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <span className="text-[var(--ss-muted)]">Maximum allowed</span>
            <span className="font-bold tabular-nums">{formatINR(maxAllowed)}</span>
          </div>
          {target.pendingPaise > 0 && (
            <div className="text-[11px] font-medium text-[var(--ss-amber)]">
              {formatINR(target.pendingPaise)} already pending confirmation
            </div>
          )}
          <BalanceBreakdown items={target.items} direction="toPay" />
        </div>

        <p className="text-xs text-[var(--ss-muted)]">
          Pay in your own UPI app or in cash, then enter the amount you paid below. No UPI links, QR codes, or prefilled amounts.
        </p>

        {error && <Alert type="error">{error}</Alert>}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Input
            label="Amount paid (₹)"
            type="number"
            step="0.01"
            min="0.01"
            required
            placeholder="Enter amount"
            className="tabular-nums font-semibold"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--ss-surface)] p-1">
            {['upi', 'cash'].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMethod(m)}
                className={`ss-tap rounded-lg text-xs font-semibold uppercase transition ${
                  method === m
                    ? 'bg-[var(--ss-primary)] text-white'
                    : 'text-[var(--ss-muted)]'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit payment (Pending)'}
          </Button>
        </form>
      </div>
    </div>
  );
}
