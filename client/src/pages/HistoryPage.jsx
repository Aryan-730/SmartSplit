import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import { Badge, Button, Alert } from '../components/ui.jsx';
import { apiRequest } from '../api/client.js';

const STATUS_TONE = {
  confirmed: 'green',
  pending: 'amber',
  disputed: 'coral',
  cancelled: 'neutral',
};

export function HistoryPage() {
  const { roomId } = useParams();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load() {
    try {
      setError('');
      const data = await apiRequest(`/api/rooms/${roomId}/history`);
      setItems(data.items || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [roomId]);

  async function handleCancel(paymentId) {
    try {
      await apiRequest(`/api/rooms/${roomId}/payments/${paymentId}/cancel`, {
        method: 'POST',
      });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const grouped = items.reduce((acc, item) => {
    (acc[item.date] ||= []).push(item);
    return acc;
  }, {});

  return (
    <Layout title="History" subtitle="All room payments">
      <Link
        to={`/rooms/${roomId}`}
        className="inline-flex items-center gap-1 text-sm font-medium text-[var(--ss-primary)]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to room
      </Link>

      {error && <Alert type="error">{error}</Alert>}

      {loading ? (
        <div className="h-28 animate-pulse rounded-xl bg-[var(--ss-surface)]" />
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-[var(--ss-border)] bg-[var(--ss-card)] px-4 py-8 text-center text-sm text-[var(--ss-muted)]">
          No payments recorded yet.
        </div>
      ) : (
        Object.entries(grouped).map(([date, list]) => (
          <section key={date} className="space-y-2">
            <h2 className="text-sm font-semibold text-[var(--ss-muted)]">{date}</h2>
            <ul className="divide-y divide-[var(--ss-border)] overflow-hidden rounded-xl border border-[var(--ss-border)] bg-[var(--ss-card)]">
              {list.map((it) => (
                <li key={it.id} className="flex items-center justify-between gap-3 px-4 py-3.5">
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{it.text}</div>
                    <div className="text-xs text-[var(--ss-muted)]">
                      {it.time} · {it.method.toUpperCase()}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                    <Badge tone={STATUS_TONE[it.status] || 'neutral'}>
                      {it.status.charAt(0).toUpperCase() + it.status.slice(1)}
                    </Badge>
                    {it.canCancel && (
                      <Button
                        variant="ghost"
                        className="min-h-[36px] px-2 text-xs text-[var(--ss-coral)]"
                        onClick={() => handleCancel(it.id)}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </Layout>
  );
}
