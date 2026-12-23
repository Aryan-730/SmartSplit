import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import { Card, Badge, Button, Alert } from '../components/ui.jsx';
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
    <Layout title="Transaction History" subtitle="All room payments">
      <Link
        to={`/rooms/${roomId}`}
        className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ss-primary)]"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Room
      </Link>

      {error && <Alert type="error">{error}</Alert>}

      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 animate-pulse rounded-2xl bg-[var(--ss-surface)]" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card className="py-8 text-center text-xs text-[var(--ss-muted)]">
          No payments recorded yet.
        </Card>
      ) : (
        Object.entries(grouped).map(([date, list]) => (
          <div key={date} className="space-y-2">
            <h2 className="text-xs font-bold text-[var(--ss-muted)]">{date}</h2>
            {list.map((it) => (
              <Card key={it.id} className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold">{it.text}</div>
                  <div className="text-xs text-[var(--ss-muted)]">
                    {it.time} • {it.method.toUpperCase()}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <Badge tone={STATUS_TONE[it.status] || 'neutral'}>
                    {it.status.charAt(0).toUpperCase() + it.status.slice(1)}
                  </Badge>
                  {it.canCancel && (
                    <Button
                      variant="ghost"
                      className="min-h-[32px] px-2 text-[11px] text-[var(--ss-coral)]"
                      onClick={() => handleCancel(it.id)}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              </Card>
            ))}
          </div>
        ))
      )}
    </Layout>
  );
}
