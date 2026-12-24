import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Settings, DoorOpen, Info, X } from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import { Card, Button, Input, Badge, Alert } from '../components/ui.jsx';
import { ExpenseModal } from '../components/ExpenseModal.jsx';
import { PaymentModal } from '../components/PaymentModal.jsx';
import { BalanceBreakdown } from '../components/BalanceBreakdown.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { SplitBar } from '../components/SplitBar.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../api/client.js';
import { formatINR } from '../utils/currency.js';

export function RoomPage() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [showAdmin, setShowAdmin] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [showExpense, setShowExpense] = useState(false);
  const [payTarget, setPayTarget] = useState(null);

  const [editName, setEditName] = useState('');
  const [editCode, setEditCode] = useState('');

  async function loadRoom() {
    try {
      setError('');
      const res = await apiRequest(`/api/rooms/${roomId}`);
      setData(res);
      setEditName(res.room.name);
      setEditCode(res.room.joinCode || '');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRoom();
  }, [roomId]);

  async function handleUpdateRoom(e) {
    e.preventDefault();
    try {
      const res = await apiRequest(`/api/rooms/${roomId}`, {
        method: 'PATCH',
        body: { name: editName, joinCode: editCode },
      });
      setMessage(res.message);
      await loadRoom();
    } catch (err) {
      setError(err.message);
    }
  }

  async function memberAction(path, method = 'POST', body) {
    try {
      const res = await apiRequest(path, { method, body });
      setMessage(res.message);
      await loadRoom();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleLeave() {
    if (!window.confirm('Leave this room? Your history will be kept. If you have unpaid dues, approval from the person to be paid will be requested.')) {
      return;
    }
    try {
      const res = await apiRequest(`/api/rooms/${roomId}/leave`, { method: 'POST' });
      if (res.left) {
        navigate('/');
      } else {
        // Only show the "pending approval" banner (not two banners)
        setMessage('');
        setError('');
        await loadRoom();
      }
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) {
    return (
      <Layout title="Loading room..." subtitle="SmartSplit">
        <div className="space-y-3">
          <div className="h-32 animate-pulse rounded-2xl bg-[var(--ss-surface)]" />
          <div className="h-24 animate-pulse rounded-2xl bg-[var(--ss-surface)]" />
        </div>
      </Layout>
    );
  }

  if (!data) {
    return (
      <Layout title="Room" subtitle="SmartSplit">
        <Alert type="error">{error || 'Room not found'}</Alert>
        <Link to="/" className="block">
          <Button variant="secondary" className="w-full">
            <ArrowLeft className="h-4 w-4" /> Back to My Rooms
          </Button>
        </Link>
      </Layout>
    );
  }

  const isAdmin = data.room.role === 'admin';
  const { balances, awaitingConfirmation, members, pendingRequests } = data;

  return (
    <Layout
      title={data.room.name}
      subtitle={`${members.length} members • ${isAdmin ? 'Admin' : 'Member'}`}
    >
      <div className="flex items-center justify-between gap-2">
        <Link to="/" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--ss-primary)]">
          <ArrowLeft className="h-4 w-4" /> My Rooms
        </Link>
        <div className="flex flex-wrap gap-1.5">
          <Button variant="secondary" className="px-3 text-xs" onClick={() => setShowDetails(true)}>
            <Info className="h-4 w-4" /> Room details
          </Button>
          {isAdmin && (
            <Button variant="secondary" className="px-3 text-xs" onClick={() => setShowAdmin(true)}>
              <Settings className="h-4 w-4" /> Settings
            </Button>
          )}
          <Button variant="ghost" className="px-3 text-xs" onClick={handleLeave}>
            <DoorOpen className="h-4 w-4" /> Leave
          </Button>
        </div>
      </div>

      {error && <Alert type="error">{error}</Alert>}
      {message && <Alert type="success">{message}</Alert>}

      {data.myLeaveRequest?.status === 'pending' && (
        <Alert type="warning">
          Leave request pending approval from the member(s) you owe.
        </Alert>
      )}

      {/* 1. Summary */}
      <section className="rounded-xl border border-[var(--ss-border)] bg-[var(--ss-card)]">
        <div className="flex items-center justify-between border-b border-[var(--ss-border)] px-4 py-3">
          <span className="text-sm text-[var(--ss-muted)]">Total room spend</span>
          <span className="text-sm font-semibold tabular-nums">
            {formatINR(balances.totalRoomSpendPaise)}
          </span>
        </div>
        <div className="grid grid-cols-2 divide-x divide-[var(--ss-border)]">
          <div className="px-4 py-3.5">
            <div className="text-xs text-[var(--ss-muted)]">You owe</div>
            <div className="font-display mt-0.5 text-2xl font-extrabold tabular-nums" style={{ color: 'var(--ss-coral)' }}>
              {formatINR(balances.totalYouOwePaise)}
            </div>
          </div>
          <div className="px-4 py-3.5">
            <div className="text-xs text-[var(--ss-muted)]">You get back</div>
            <div className="font-display mt-0.5 text-2xl font-extrabold tabular-nums" style={{ color: 'var(--ss-green)' }}>
              {formatINR(balances.totalOwedToYouPaise)}
            </div>
          </div>
        </div>
        {(balances.totalYouOwePaise > 0 || balances.totalOwedToYouPaise > 0) && (
          <div className="border-t border-[var(--ss-border)] px-4 py-2.5">
            <SplitBar
              segments={[
                { key: 'owe', value: balances.totalYouOwePaise, color: 'var(--ss-coral)', label: 'You owe' },
                { key: 'get', value: balances.totalOwedToYouPaise, color: 'var(--ss-green)', label: 'You get back' },
              ]}
            />
          </div>
        )}
      </section>

      {/* 2. Confirm payments */}
      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-[var(--ss-muted)]">
          Confirm payments ({awaitingConfirmation.length})
        </h2>
        {awaitingConfirmation.length === 0 ? (
          <div className="rounded-xl border border-[var(--ss-border)] bg-[var(--ss-card)] px-4 py-3 text-xs text-[var(--ss-muted)]">
            Nothing to confirm.
          </div>
        ) : (
          <ul className="divide-y divide-[var(--ss-border)] overflow-hidden rounded-xl border border-[var(--ss-border)] bg-[var(--ss-card)]">
            {awaitingConfirmation.map((p) => (
              <li key={p.id} className="space-y-2.5 px-4 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium">
                    {p.fromName} paid you <span className="font-bold tabular-nums">{formatINR(p.amountPaise)}</span>
                  </span>
                  <Badge tone="amber">Pending</Badge>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    variant="success"
                    className="text-xs"
                    onClick={() => memberAction(`/api/rooms/${roomId}/payments/${p.id}/confirm`)}
                  >
                    Confirm
                  </Button>
                  <Button
                    variant="danger"
                    className="text-xs"
                    onClick={() => memberAction(`/api/rooms/${roomId}/payments/${p.id}/dispute`)}
                  >
                    Dispute
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 3. You owe per member */}
      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-[var(--ss-muted)]">You owe</h2>
        {balances.youOwe.length === 0 ? (
          <div className="rounded-xl border border-[var(--ss-border)] bg-[var(--ss-card)] px-4 py-3 text-xs text-[var(--ss-muted)]">
            You don&apos;t owe anyone in this room.
          </div>
        ) : (
          <ul className="divide-y divide-[var(--ss-border)] overflow-hidden rounded-xl border border-[var(--ss-border)] bg-[var(--ss-card)]">
            {balances.youOwe.map((m) => (
              <li key={m.userId} className="space-y-1 px-4 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={m.name} size="md" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{m.name}</div>
                      <div className="font-display text-xl font-extrabold tabular-nums" style={{ color: 'var(--ss-coral)' }}>
                        {formatINR(m.amountPaise)}
                      </div>
                      {m.upiId && (
                        <div className="truncate text-xs font-mono text-[var(--ss-muted)]">
                          UPI: {m.upiId}
                        </div>
                      )}
                    </div>
                  </div>
                  <Button
                    className="px-3 text-xs shrink-0"
                    disabled={m.maxPayablePaise <= 0}
                    onClick={() => setPayTarget(m)}
                  >
                    Paid to {m.name}
                  </Button>
                </div>
                <BalanceBreakdown items={m.items} direction="toPay" />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 4. You get back per member */}
      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-[var(--ss-muted)]">You get back</h2>
        {balances.owedToYou.length === 0 ? (
          <div className="rounded-xl border border-[var(--ss-border)] bg-[var(--ss-card)] px-4 py-3 text-xs text-[var(--ss-muted)]">
            No money to get right now.
          </div>
        ) : (
          <ul className="divide-y divide-[var(--ss-border)] overflow-hidden rounded-xl border border-[var(--ss-border)] bg-[var(--ss-card)]">
            {balances.owedToYou.map((m) => (
              <li key={m.userId} className="space-y-1 px-4 py-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={m.name} size="md" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{m.name}</div>
                      <div className="font-display text-xl font-extrabold tabular-nums" style={{ color: 'var(--ss-green)' }}>
                        {formatINR(m.amountPaise)}
                      </div>
                    </div>
                  </div>
                  <Button
                    variant="secondary"
                    className="px-3 text-xs shrink-0"
                    onClick={() =>
                      memberAction(`/api/rooms/${roomId}/payments/remind`, 'POST', {
                        toUserId: m.userId,
                      })
                    }
                  >
                    Remind
                  </Button>
                </div>
                <BalanceBreakdown items={m.items} direction="toGet" />
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 5. Add expense button */}
      <Button className="w-full" onClick={() => setShowExpense(true)}>
        + Add expense
      </Button>
      <Link to={`/rooms/${roomId}/history`} className="block">
        <Button variant="secondary" className="w-full">
          View transaction history
        </Button>
      </Link>

      {payTarget && (
        <PaymentModal
          roomId={roomId}
          target={payTarget}
          onClose={() => setPayTarget(null)}
          onSaved={async () => {
            setMessage('Payment recorded as Pending.');
            await loadRoom();
          }}
        />
      )}

      {showExpense && (
        <ExpenseModal
          roomId={roomId}
          members={members}
          currentUserId={user?.id}
          onClose={() => setShowExpense(false)}
          onSaved={async () => {
            setMessage('Expense added!');
            await loadRoom();
          }}
        />
      )}

      {/* Room Details Sheet */}
      {showDetails && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={(e) => e.target === e.currentTarget && setShowDetails(false)}
        >
          <div className="max-h-[85vh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-3xl border border-[var(--ss-border)] bg-[var(--ss-card)] p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Room details</h2>
              <button
                onClick={() => setShowDetails(false)}
                aria-label="Close room details"
                className="ss-icon-btn"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <dl className="divide-y divide-[var(--ss-border)] text-xs">
              <div className="flex items-center justify-between py-2">
                <dt className="text-[var(--ss-muted)]">Room name</dt>
                <dd className="font-bold">{data.room.name}</dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-[var(--ss-muted)]">Created</dt>
                <dd className="font-medium">
                  {data.room.createdAt
                    ? new Date(data.room.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                    : '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-[var(--ss-muted)]">Members</dt>
                <dd className="font-bold tabular-nums">{members.length}</dd>
              </div>
            </dl>
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ss-muted)]">
                Members
              </h3>
              {members.map((m) => {
                const isMe = String(m.id) === String(user?.id);
                return (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--ss-border)] bg-[var(--ss-bg)] p-3"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">
                        {m.name} {isMe ? '(You)' : ''}
                      </div>
                      <div className="text-xs text-[var(--ss-muted)]">@{m.username}</div>
                      {m.contactNumber && (
                        <div className="text-[11px] text-[var(--ss-muted)]">
                          Phone: {m.contactNumber}
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <Badge tone={m.role === 'admin' ? 'indigo' : 'neutral'}>
                        {m.role === 'admin' ? 'Admin' : 'Member'}
                      </Badge>
                      {!isMe && m.publicId && (
                        <>
                          {m.friendship?.status === 'accepted' && (
                            <Badge tone="green">Friends</Badge>
                          )}
                          {m.friendship?.status === 'pending' &&
                            m.friendship.direction === 'outgoing' && (
                              <Badge tone="amber">Requested</Badge>
                            )}
                          {m.friendship?.status === 'pending' &&
                            m.friendship.direction === 'incoming' && (
                              <div className="flex gap-1">
                                <Button
                                  variant="success"
                                  className="min-h-[34px] px-2.5 text-[11px]"
                                  onClick={() => {
                                    memberAction(`/api/friends/${m.friendship.id}/accept`);
                                    window.dispatchEvent(new Event('smartsplit:refresh-badges'));
                                  }}
                                >
                                  Accept
                                </Button>
                                <Button
                                  variant="danger"
                                  className="min-h-[34px] px-2.5 text-[11px]"
                                  onClick={() => {
                                    memberAction(`/api/friends/${m.friendship.id}/reject`);
                                    window.dispatchEvent(new Event('smartsplit:refresh-badges'));
                                  }}
                                >
                                  Decline
                                </Button>
                              </div>
                            )}
                          {(!m.friendship ||
                            ['none', 'rejected', 'cancelled', 'removed'].includes(
                              m.friendship.status
                            )) && (
                            <Button
                              variant="secondary"
                              className="min-h-[34px] px-2.5 text-[11px]"
                              onClick={() =>
                                memberAction('/api/friends/request', 'POST', {
                                  publicId: m.publicId,
                                })
                              }
                            >
                              Add friend
                            </Button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Admin Settings Sheet */}
      {showAdmin && isAdmin && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={(e) => e.target === e.currentTarget && setShowAdmin(false)}
        >
          <div className="max-h-[85vh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-3xl border border-[var(--ss-border)] bg-[var(--ss-card)] p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold">Admin Settings</h2>
              <button
                onClick={() => setShowAdmin(false)}
                className="ss-tap flex items-center justify-center rounded-xl bg-[var(--ss-surface)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateRoom} className="space-y-3">
              <Input label="Room name" value={editName} onChange={(e) => setEditName(e.target.value)} />
              <Input
                label="Secret join code"
                value={editCode}
                onChange={(e) => setEditCode(e.target.value.toUpperCase())}
              />
              <Button type="submit" className="w-full">Save room details</Button>
            </form>

            {pendingRequests.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase text-[var(--ss-amber)]">
                  Join requests ({pendingRequests.length})
                </h3>
                {pendingRequests.map((r) => (
                  <div key={r.id} className="flex items-center justify-between rounded-xl border border-[var(--ss-border)] p-3">
                    <div>
                      <div className="text-sm font-semibold">{r.name}</div>
                      <div className="text-xs text-[var(--ss-muted)]">@{r.username}</div>
                    </div>
                    <div className="flex gap-1.5">
                      <Button
                        variant="success"
                        className="px-3 text-xs"
                        onClick={() => memberAction(`/api/rooms/${roomId}/members/${r.id}/approve`)}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="danger"
                        className="px-3 text-xs"
                        onClick={() => memberAction(`/api/rooms/${roomId}/members/${r.id}/reject`)}
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase text-[var(--ss-muted)]">
                Members ({members.length})
              </h3>
              {members.map((m) => (
                <div key={m.id} className="flex items-center justify-between rounded-xl border border-[var(--ss-border)] p-3">
                  <div>
                    <div className="text-sm font-semibold">
                      {m.name} {String(m.id) === String(user?.id) ? '(You)' : ''}
                    </div>
                    <div className="text-xs text-[var(--ss-muted)]">
                      @{m.username} • {m.role}
                    </div>
                  </div>
                  {String(m.id) !== String(user?.id) && (
                    <div className="flex gap-1.5">
                      <Button
                        variant="secondary"
                        className="px-2.5 text-xs"
                        onClick={() =>
                          memberAction(`/api/rooms/${roomId}/transfer-admin`, 'POST', {
                            newAdminUserId: m.id,
                          })
                        }
                      >
                        Make admin
                      </Button>
                      <Button
                        variant="danger"
                        className="px-2.5 text-xs"
                        onClick={() => memberAction(`/api/rooms/${roomId}/members/${m.id}`, 'DELETE')}
                      >
                        Remove
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
