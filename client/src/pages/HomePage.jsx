import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, ChevronRight, Plus, KeyRound, X } from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import { Card, Button, Input, Alert, Badge } from '../components/ui.jsx';
import { apiRequest } from '../api/client.js';
import { formatINR } from '../utils/currency.js';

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
      setMessage(`Room "${data.room.name}" created! Join code: ${data.room.joinCode}`);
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
    <Layout title="My Rooms" subtitle="SmartSplit • INR">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
        <div className="space-y-4">
          {/* To pay total across rooms & friend splits */}
          {!loading && (
            <Card className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--ss-coral)]">
                  To pay
                </span>
                <span className="text-lg font-extrabold tabular-nums text-[var(--ss-coral)]">
                  {formatINR(toPaySummary.totalPaise)}
                </span>
              </div>
              {toPaySummary.byPerson.length === 0 ? (
                <p className="text-xs text-[var(--ss-muted)]">All settled up across rooms and friends.</p>
              ) : (
                <div className="space-y-1.5 border-t border-[var(--ss-border)] pt-2">
                  {toPaySummary.byPerson.map((p) => (
                    <div key={p.userId} className="flex items-center justify-between text-xs">
                      <span className="font-medium">{p.name}</span>
                      <span className="font-bold tabular-nums text-[var(--ss-coral)]">
                        {formatINR(p.amountPaise)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* Top Notification Button with count badge */}
          <button
            onClick={() => setSheet('notifications')}
            className="ss-card ss-tap ss-card-interactive flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--ss-amber-soft)] text-[var(--ss-amber)]">
                <Bell className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold">Pending confirmations</div>
                <div className="text-xs text-[var(--ss-muted)]">
                  {pending.length === 0
                    ? 'All caught up'
                    : `${pending.length} payment${pending.length > 1 ? 's' : ''} awaiting you`}
                </div>
              </div>
            </div>
            <span
              className="inline-flex h-6 min-w-[24px] items-center justify-center rounded-full px-2 text-xs font-bold text-white"
              style={{
                backgroundColor: pending.length > 0 ? 'var(--ss-amber)' : 'var(--ss-muted)',
              }}
            >
              {pending.length}
            </span>
          </button>

          {error && <Alert type="error">{error}</Alert>}
          {message && <Alert type="success">{message}</Alert>}

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <Button onClick={() => setSheet('create')}>
              <Plus className="h-4 w-4" /> Create room
            </Button>
            <Button variant="secondary" onClick={() => setSheet('join')}>
              <KeyRound className="h-4 w-4" /> Join with code
            </Button>
          </div>
        </div>

        {/* Room Cards — show ONLY room name and member count */}
        <div className="space-y-2.5">
          {loading ? (
            <div className="space-y-2.5">
              {[1, 2].map((i) => (
                <div key={i} className="h-20 animate-pulse rounded-2xl bg-[var(--ss-surface)]" />
              ))}
            </div>
          ) : rooms.length === 0 ? (
            <Card className="py-8 text-center space-y-2">
              <div className="text-sm font-semibold">No rooms yet</div>
              <p className="text-xs text-[var(--ss-muted)]">
                Create a room for your flat or trip, or join one using a secret code.
              </p>
            </Card>
          ) : (
            rooms.map((room) => (
              <Link key={room.id} to={`/rooms/${room.id}`} className="block rounded-2xl focus-visible:outline-none">
                <Card className="ss-tap ss-card-interactive flex items-center justify-between">
                  <div>
                    <div className="text-base font-bold">{room.name}</div>
                    <div className="mt-0.5 text-xs text-[var(--ss-muted)]">
                      {room.memberCount} {room.memberCount === 1 ? 'member' : 'members'}
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-[var(--ss-muted)]" />
                </Card>
              </Link>
            ))
          )}

          {leftRooms.length > 0 && (
            <div className="space-y-2 pt-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ss-muted)]">
                Left rooms
              </h2>
              {leftRooms.map((room) => (
                <Card key={room.id} className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold">{room.name}</div>
                    {room.leftAt && (
                      <div className="text-[11px] text-[var(--ss-muted)]">
                        Left {new Date(room.leftAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                      </div>
                    )}
                  </div>
                  <Button
                    variant="secondary"
                    className="px-3 text-xs shrink-0"
                    onClick={() => handleRejoin(room.id)}
                  >
                    Rejoin
                  </Button>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sheets */}
      {sheet && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={(e) => e.target === e.currentTarget && setSheet(null)}
        >
          <div className="w-full max-w-md space-y-4 rounded-t-3xl border border-[var(--ss-border)] bg-[var(--ss-card)] p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">
                {sheet === 'create'
                  ? 'Create room'
                  : sheet === 'join'
                  ? 'Join with code'
                  : `Pending Confirmations (${pending.length})`}
              </h2>
              <button
                onClick={() => setSheet(null)}
                aria-label="Close"
                className="ss-tap flex items-center justify-center rounded-xl bg-[var(--ss-surface)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {sheet === 'create' && (
              <form onSubmit={handleCreateRoom} className="space-y-3">
                <Input
                  label="Room name"
                  required
                  placeholder="e.g., Flat 302"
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
                  placeholder="e.g., FLAT302"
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
              <div className="space-y-2.5 max-h-[60vh] overflow-y-auto">
                {pending.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[var(--ss-muted)]">
                    No payments awaiting your confirmation.
                  </p>
                ) : (
                  pending.map((p) => (
                    <Link
                      key={p.id}
                      to={`/rooms/${p.roomId}`}
                      onClick={() => setSheet(null)}
                      className="block rounded-2xl border border-[var(--ss-border)] bg-[var(--ss-bg)] p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold">
                            {p.fromUser?.name} paid you{' '}
                            <span className="tabular-nums font-bold">
                              {formatINR(p.amountPaise)}
                            </span>
                          </div>
                          <div className="text-xs text-[var(--ss-muted)]">
                            {p.roomName} • {p.method.toUpperCase()}
                          </div>
                        </div>
                        <Badge tone="amber">Pending</Badge>
                      </div>
                    </Link>
                  ))
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}
