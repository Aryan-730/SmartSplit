import { useState } from 'react';
import { X } from 'lucide-react';
import { Button, Input, Alert } from './ui.jsx';
import { formatINR, rupeesToPaise } from '../utils/currency.js';
import { apiRequest } from '../api/client.js';

const CATEGORIES = ['Food', 'Groceries', 'Rent', 'Utilities', 'Travel', 'Entertainment', 'General'];

export function ExpenseModal({ roomId, members, currentUserId, onClose, onSaved }) {
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [paidBy, setPaidBy] = useState(String(currentUserId || members[0]?.id || ''));
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [category, setCategory] = useState('Food');
  const [splitType, setSplitType] = useState('equal');
  const [selectedIds, setSelectedIds] = useState(() => members.map((m) => String(m.id)));
  const [exactAmounts, setExactAmounts] = useState({});
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function toggleMember(id) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  let totalPaise = 0;
  try {
    if (amount) totalPaise = rupeesToPaise(amount);
  } catch {
    totalPaise = 0;
  }

  const hasExactInput = selectedIds.some(
    (id) => exactAmounts[id] !== undefined && String(exactAmounts[id]).trim() !== ''
  );

  const assignedPaise = selectedIds.reduce((sum, id) => {
    const raw = exactAmounts[id];
    if (!raw || String(raw).trim() === '') return sum;
    try {
      return sum + rupeesToPaise(raw);
    } catch {
      return sum;
    }
  }, 0);

  const remainingPaise = totalPaise - assignedPaise;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const parsedTotal = rupeesToPaise(amount);
      const body = {
        title,
        amountPaise: parsedTotal,
        paidBy,
        date,
        category,
        splitType,
      };

      if (splitType === 'custom') {
        if (selectedIds.length === 0) {
          throw new Error('Select at least one member to split with');
        }
        body.customSplits = selectedIds.map((id) => ({
          userId: id,
          ...(hasExactInput
            ? {
                amountPaise:
                  exactAmounts[id] && String(exactAmounts[id]).trim() !== ''
                    ? rupeesToPaise(exactAmounts[id])
                    : 0,
              }
            : {}),
        }));
      }

      await apiRequest(`/api/rooms/${roomId}/expenses`, { method: 'POST', body });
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
      <div className="max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-3xl border border-[var(--ss-border)] bg-[var(--ss-card)] p-5 shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Add expense</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="ss-tap flex items-center justify-center rounded-xl bg-[var(--ss-surface)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && <Alert type="error">{error}</Alert>}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <Input
            label="Title"
            required
            placeholder="e.g., Groceries, Wi-Fi bill"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2.5">
            <Input
              label="Amount (₹)"
              required
              type="number"
              step="0.01"
              min="0.01"
              placeholder="0.00"
              className="tabular-nums font-semibold"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            <Input
              label="Date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold">Paid by</span>
              <select
                value={paidBy}
                onChange={(e) => setPaidBy(e.target.value)}
                className="ss-tap w-full rounded-xl border border-[var(--ss-border)] bg-[var(--ss-bg)] px-3 text-sm"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="ss-tap w-full rounded-xl border border-[var(--ss-border)] bg-[var(--ss-bg)] px-3 text-sm"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Equal / Custom Toggle */}
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--ss-surface)] p-1">
            <button
              type="button"
              onClick={() => setSplitType('equal')}
              className={`ss-tap rounded-lg text-xs font-semibold transition ${
                splitType === 'equal'
                  ? 'bg-[var(--ss-primary)] text-white'
                  : 'text-[var(--ss-muted)]'
              }`}
            >
              Equal (all {members.length})
            </button>
            <button
              type="button"
              onClick={() => setSplitType('custom')}
              className={`ss-tap rounded-lg text-xs font-semibold transition ${
                splitType === 'custom'
                  ? 'bg-[var(--ss-primary)] text-white'
                  : 'text-[var(--ss-muted)]'
              }`}
            >
              Custom split
            </button>
          </div>

          {splitType === 'custom' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {members.map((m) => {
                  const id = String(m.id);
                  const active = selectedIds.includes(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleMember(id)}
                      className="ss-tap rounded-full px-3.5 text-xs font-semibold transition"
                      style={{
                        backgroundColor: active ? 'var(--ss-primary-soft)' : 'var(--ss-surface)',
                        color: active ? 'var(--ss-primary)' : 'var(--ss-muted)',
                      }}
                    >
                      {active ? '✓ ' : ''}
                      {m.name}
                    </button>
                  );
                })}
              </div>

              {selectedIds.length > 0 && (
                <div className="space-y-2">
                  <div className="text-[11px] text-[var(--ss-muted)]">
                    Leave exact amounts blank to split equally among selected members.
                  </div>
                  {selectedIds.map((id) => {
                    const member = members.find((m) => String(m.id) === id);
                    return (
                      <div key={id} className="flex items-center justify-between gap-3">
                        <span className="text-xs font-semibold">{member?.name}</span>
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="Equal"
                          value={exactAmounts[id] || ''}
                          onChange={(e) =>
                            setExactAmounts((prev) => ({ ...prev, [id]: e.target.value }))
                          }
                          className="ss-tap w-28 rounded-xl border border-[var(--ss-border)] bg-[var(--ss-bg)] px-3 text-right text-xs tabular-nums"
                        />
                      </div>
                    );
                  })}
                  {hasExactInput && totalPaise > 0 && (
                    <div
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-xs font-bold"
                      style={{
                        backgroundColor:
                          remainingPaise === 0 ? 'var(--ss-green-soft)' : 'var(--ss-amber-soft)',
                        color: remainingPaise === 0 ? 'var(--ss-green)' : 'var(--ss-amber)',
                      }}
                    >
                      <span>Remaining</span>
                      <span className="tabular-nums">
                        {remainingPaise < 0 ? '-' : ''}
                        {formatINR(Math.abs(remainingPaise))}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? 'Saving...' : 'Save expense'}
          </Button>
        </form>
      </div>
    </div>
  );
}
