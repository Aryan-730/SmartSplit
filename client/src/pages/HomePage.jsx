import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Plus, KeyRound, X } from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import { Button, Input, Alert, Badge } from '../components/ui.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { SplitBar } from '../components/SplitBar.jsx';
import { apiRequest } from '../api/client.js';
import { formatINR } from '../utils/currency.js';
import { formatShortDateIST } from '../utils/dateIST.js';

export function HomePage() {
  const [rooms, setRooms] = useState([]);
  const [leftRooms, setLeftRooms] = useState([]);
  const [toPaySummary, setToPaySummary] = useState({ totalPaise: 0, byPerson: [] });
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const [sheet, setSheet] = useState(null); // 'create' | 'join' | 'notifications' | null
  const [roomName, setRoomName] = useState('');
  const [customCode, setCustomCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function loadRooms() {
    try {
      setError('');
      const data = await apiRequest('/api/rooms');
      setRooms(data.rooms || []);
      setLeftRooms(data.leftRooms || []);
      setToPaySummary(data.toPaySummary || { totalPaise: 0, byPerson: [] });
      setPending(data.pendingConfirmations || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRooms();
  }, []);

  async function handleCreateRoom(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setMessage('');
    try {
      const payload = { name: roomName };
      if (customCode.trim()) payload.joinCode = customCode.trim().toUpperCase();
      const data = await apiRequest('/api/rooms', { method: 'POST', body: payload });
      setMessage(`Room "${data.room.name}" created. Join code: ${data.room.joinCode}`);
      setRoomName('');
      setCustomCode('');
      setSheet(null);
      await loadRooms();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoinRoom(e) {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setMessage('');
    try {
      const data = await apiRequest('/api/rooms/join', {
        method: 'POST',
        body: { joinCode: joinCode.trim().toUpperCase() },
      });
      setMessage(data.message);
      setJoinCode('');
      setSheet(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRejoin(roomId) {
    setError('');
    setMessage('');
    try {
      const data = await apiRequest(`/api/rooms/${roomId}/rejoin`, { method: 'POST' });
      setMessage(data.message);
      await loadRooms();
      window.dispatchEvent(new Event('smartsplit:refresh-badges'));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <Layout title="Rooms">
      {error && <Alert type="error">{error}</Alert>}
      {message && <Alert type="success">{message}</Alert>}

      {/* Hero torn-receipt balance panel */}
      {!loading && (
        <section className="ss-receipt mb-4">
          <div className="flex items-start justify-between gap-3 px-5 py-5">
            <div>
              <div className="text-xs font-medium text-[var(--ss-muted)]">
                {toPaySummary.totalPaise > 0 ? 'To pay across rooms & friends' : 'Balance'}
              </div>
              <div
                className="font-display mt-1 text-4xl font-extrabold tabular-nums tracking-tight"
                style={{
                  color: toPaySummary.totalPaise > 0 ? 'var(--ss-coral)' : 'var(--ss-text)',
                }}
              >
                {formatINR(toPaySummary.totalPaise)}
              </div>
              {toPaySummary.totalPaise === 0 && (
                <div className="mt-1 text-xs font-medium text-[var(--ss-green)]">
                  All settled up
                </div>
              )}
            </div>
            <span
              className="rounded-md px-2 py-1 text-[11px] font-semibold"
              style={{
                backgroundColor: 'var(--ss-marigold-soft)',
                color: 'var(--ss-marigold)',
              }}
            >
              INR ledger
            </span>
          </div>

          {toPaySummary.byPerson.length > 0 && (
            <>
              <div className="px-5 pb-3">
                <SplitBar
                  segments={toPaySummary.byPerson.map((p, i) => ({
                    key: p.userId,
                    value: p.amountPaise,
                    label: `${p.name}: ${formatINR(p.amountPaise)}`,
                    color: i % 2 === 0 ? 'var(--ss-coral)' : 'var(--ss-marigold)',
                  }))}
                />
              </div>
              <ul className="divide-y divide-[var(--ss-border)] border-t border-dashed border-[var(--ss-border)]">
                {toPaySummary.byPerson.map((p) => (
                  <li key={p.userId} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                    <span className="flex items-center gap-2.5 font-medium min-w-0">
                      <Avatar name={p.name} size="sm" />
                      <span className="truncate">{p.name}</span>
                    </span>
                    <span className="font-display shrink-0 tabular-nums font-bold" style={{ color: 'var(--ss-coral)' }}>
                      To Pay {formatINR(p.amountPaise)}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="h-2" />
        </section>
      )}

      {/* Pending confirmations — shown ONLY when there are any */}
      {pending.length > 0 && (
        <button
          onClick={() => setSheet('notifications')}
          className="ss-tap ss-row-interactive flex w-full items-center justify-between rounded-xl border border-[var(--ss-border)] px-4 py-3 text-left"
          style={{ backgroundColor: 'var(--ss-amber-soft)' }}
        >
          <div>
            <div className="text-sm font-semibold" style={{ color: 'var(--ss-amber)' }}>
              Pending confirmations ({pending.length})
            </div>
            <div className="text-xs text-[var(--ss-muted)]">
              Tap to review payments waiting for you
            </div>
          </div>
          <ChevronRight className="h-5 w-5" style={{ color: 'var(--ss-amber)' }} />
        </button>
      )}

      {/* Primary + Secondary actions */}
      <div className="grid grid-cols-2 gap-2.5">
        <Button onClick={() => setSheet('create')}>
          <Plus className="h-4 w-4" /> Create room
        </Button>
        <Button variant="secondary" onClick={() => setSheet('join')}>
          <KeyRound className="h-4 w-4" /> Join with code
        </Button>
      </div>

      {/* My rooms — rows with dividers */}
      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-[var(--ss-muted)]">Your rooms</h2>
        {loading ? (
          <div className="h-28 animate-pulse rounded-xl bg-[var(--ss-surface)]" />
        ) : rooms.length === 0 ? (
          <div className="rounded-xl border border-[var(--ss-border)] bg-[var(--ss-card)] px-4 py-8 text-center">
            <div className="text-sm font-medium">No rooms yet</div>
            <p className="mt-1 text-xs text-[var(--ss-muted)]">
              Create a room for your flat or trip, or join one with a code.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--ss-border)] overflow-hidden rounded-xl border border-[var(--ss-border)] bg-[var(--ss-card)]">
            {rooms.map((room) => (
              <li key={room.id}>
                <Link
                  to={`/rooms/${room.id}`}
                  className="ss-tap ss-row-interactive flex items-center justify-between px-4 py-3.5"
                >
                  <div className="min-w-0">
                    <div className="truncate text-base font-medium">{room.name}</div>
                    <div className="text-xs text-[var(--ss-muted)]">
                      {room.memberCount} {room.memberCount === 1 ? 'member' : 'members'}
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 shrink-0 text-[var(--ss-muted)]" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Left rooms — rows with dividers */}
      {leftRooms.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-[var(--ss-muted)]">Left rooms</h2>
          <ul className="divide-y divide-[var(--ss-border)] overflow-hidden rounded-xl border border-[var(--ss-border)] bg-[var(--ss-card)]">
            {leftRooms.map((room) => (
              <li key={room.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium">{room.name}</div>
                  {room.leftAt && (
                    <div className="text-xs text-[var(--ss-muted)]">
                      Left {formatShortDateIST(room.leftAt)}
                    </div>
                  )}
                </div>
                <Button
                  variant="secondary"
                  className="shrink-0 px-3 text-xs"
                  onClick={() => handleRejoin(room.id)}
                >
                  Rejoin
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Sheets */}
      {sheet && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={(e) => e.target === e.currentTarget && setSheet(null)}
        >
          <div className="w-full max-w-md space-y-4 rounded-t-2xl border border-[var(--ss-border)] bg-[var(--ss-card)] p-5 sm:rounded-2xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">
                {sheet === 'create'
                  ? 'Create room'
                  : sheet === 'join'
                  ? 'Join with code'
                  : `Pending confirmations (${pending.length})`}
              </h2>
              <button
                onClick={() => setSheet(null)}
                aria-label="Close"
                className="ss-icon-btn"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {sheet === 'create' && (
              <form onSubmit={handleCreateRoom} className="space-y-3">
                <Input
                  label="Room name"
                  required
                  placeholder="Flat 302"
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                />
                <Input
                  label="Secret join code (optional)"
                  placeholder="Leave blank to auto-generate"
                  value={customCode}
                  onChange={(e) => setCustomCode(e.target.value)}
                />
                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? 'Creating...' : 'Create room'}
                </Button>
              </form>
            )}

            {sheet === 'join' && (
              <form onSubmit={handleJoinRoom} className="space-y-3">
                <Input
                  label="Secret join code"
                  required
                  placeholder="FLAT302"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                />
                <p className="text-xs text-[var(--ss-muted)]">
                  The room admin will need to approve your request.
                </p>
                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? 'Sending...' : 'Request to join'}
                </Button>
              </form>
            )}

            {sheet === 'notifications' && (
              <ul className="max-h-[60vh] divide-y divide-[var(--ss-border)] overflow-y-auto border-y border-[var(--ss-border)]">
                {pending.map((p) => (
                  <li key={p.id}>
                    <Link
                      to={`/rooms/${p.roomId}`}
                      onClick={() => setSheet(null)}
                      className="ss-row-interactive flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium">
                          {p.fromUser?.name} paid you{' '}
                          <span className="tabular-nums font-semibold">
                            {formatINR(p.amountPaise)}
                          </span>
                        </div>
                        <div className="text-xs text-[var(--ss-muted)]">
                          {p.roomName} · {p.method.toUpperCase()}
                        </div>
                      </div>
                      <Badge tone="amber">Pending</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}
