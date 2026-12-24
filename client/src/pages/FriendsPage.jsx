import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, UserPlus, Check, X, ShieldBan, UserMinus, MoreVertical, Loader2 } from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import { Card, Button, Input, Badge, Alert } from '../components/ui.jsx';
import { Avatar } from '../components/Avatar.jsx';
import { apiRequest } from '../api/client.js';
import { formatINR } from '../utils/currency.js';

export function FriendsPage() {
  const [data, setData] = useState({
    friends: [],
    incomingRequests: [],
    outgoingRequests: [],
    notifications: [],
  });
  const [searchCode, setSearchCode] = useState('');
  const [searchResult, setSearchResult] = useState(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [openMenuId, setOpenMenuId] = useState(null);
  const [busyKey, setBusyKey] = useState('');

  async function load() {
    try {
      setError('');
      const res = await apiRequest('/api/friends');
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleSearch(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSearchResult(undefined);
    try {
      const code = searchCode.trim().toUpperCase();
      const res = await apiRequest(`/api/friends/search?code=${encodeURIComponent(code)}`);
      setSearchResult(res.user ? { ...res.user, relationship: res.relationship } : null);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleSendRequest(publicId) {
    setError('');
    setMessage('');
    try {
      const res = await apiRequest('/api/friends/request', {
        method: 'POST',
        body: { publicId },
      });
      setMessage(res.message);
      setSearchResult(undefined);
      setSearchCode('');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  async function action(path, method = 'POST', key = path) {
    if (busyKey) return;
    setBusyKey(key);
    setError('');
    setMessage('');
    try {
      const res = await apiRequest(path, { method });
      setMessage(res.message);
      await load();
      window.dispatchEvent(new Event('smartsplit:refresh-badges'));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyKey('');
    }
  }

  return (
    <Layout title="Friends" subtitle="Direct splits & requests">
      {error && <Alert type="error">{error}</Alert>}
      {message && <Alert type="success">{message}</Alert>}

      {/* Exact Username or ID Search */}
      <Card className="space-y-3">
        <div className="text-sm font-bold">Add friend by exact username or ID</div>
        <form onSubmit={handleSearch} className="flex gap-2">
          <Input
            placeholder="username or SS-7K4P9Q"
            value={searchCode}
            onChange={(e) => setSearchCode(e.target.value)}
          />
          <Button type="submit" className="shrink-0 px-3" aria-label="Search by username or ID">
            <Search className="h-4 w-4" />
          </Button>
        </form>

        {searchResult === null && (
          <p className="text-xs text-[var(--ss-muted)]">No user found with that exact username or ID.</p>
        )}

        {searchResult && (
          <div className="flex items-center justify-between rounded-xl border border-[var(--ss-border)] bg-[var(--ss-bg)] p-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--ss-primary-soft)] font-bold text-[var(--ss-primary)]">
                {searchResult.avatar ? (
                  <img
                    src={searchResult.avatar}
                    alt={searchResult.name}
                    className="h-10 w-10 rounded-full object-cover"
                  />
                ) : (
                  searchResult.name?.[0]?.toUpperCase() || '?'
                )}
              </div>
              <div>
                <div className="text-sm font-semibold">{searchResult.name}</div>
                <div className="text-xs text-[var(--ss-muted)]">@{searchResult.username}</div>
              </div>
            </div>
            {searchResult.relationship === 'none' ||
            searchResult.relationship === 'rejected' ||
            searchResult.relationship === 'cancelled' ||
            searchResult.relationship === 'removed' ? (
              <Button
                className="px-3 text-xs"
                onClick={() => handleSendRequest(searchResult.publicId)}
              >
                <UserPlus className="h-4 w-4" /> Add
              </Button>
            ) : (
              <Badge tone="neutral">{searchResult.relationship}</Badge>
            )}
          </div>
        )}
      </Card>

      {/* Incoming Requests */}
      {data.incomingRequests.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-[var(--ss-muted)]">
            Incoming requests ({data.incomingRequests.length})
          </h2>
          {data.incomingRequests.map((req) => (
            <Card key={req.friendshipId} className="flex items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold">{req.user.name}</div>
                <div className="text-xs text-[var(--ss-muted)]">@{req.user.username}</div>
              </div>
              <div className="flex gap-1.5">
                <Button
                  variant="success"
                  className="px-3 text-xs"
                  disabled={busyKey === `accept-${req.friendshipId}` || busyKey === `reject-${req.friendshipId}`}
                  onClick={() => action(`/api/friends/${req.friendshipId}/accept`, 'POST', `accept-${req.friendshipId}`)}
                >
                  {busyKey === `accept-${req.friendshipId}` ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}{' '}
                  Accept
                </Button>
                <Button
                  variant="danger"
                  className="px-3 text-xs"
                  aria-label="Decline request"
                  disabled={busyKey === `accept-${req.friendshipId}` || busyKey === `reject-${req.friendshipId}`}
                  onClick={() => action(`/api/friends/${req.friendshipId}/reject`, 'POST', `reject-${req.friendshipId}`)}
                >
                  {busyKey === `reject-${req.friendshipId}` ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <X className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </Card>
          ))}
        </section>
      )}

      {/* Friends List with Balances */}
      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-[var(--ss-muted)]">
          Your friends ({data.friends.length})
        </h2>
        {loading ? (
          <div className="h-20 animate-pulse rounded-2xl bg-[var(--ss-surface)]" />
        ) : data.friends.length === 0 ? (
          <Card className="py-6 text-center text-xs text-[var(--ss-muted)]">
            No friends yet. Search by exact ID to add someone.
          </Card>
        ) : (
          data.friends.map((f) => {
            const net = f.balance?.netPositionPaise || 0;
            return (
              <Card key={f.friendshipId} className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={f.user.name} src={f.user.avatar} size="md" />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-bold">{f.user.name}</div>
                      <div className="text-xs text-[var(--ss-muted)]">@{f.user.username}</div>
                      {f.user.upiId && (
                        <div className="truncate text-[11px] font-mono text-[var(--ss-muted)]">
                          UPI: {f.user.upiId}
                        </div>
                      )}
                      {f.user.contactNumber && (
                        <div className="text-[11px] text-[var(--ss-muted)]">
                          Phone: {f.user.contactNumber}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    {net === 0 ? (
                      <Badge tone="neutral">Settled</Badge>
                    ) : net > 0 ? (
                      <Badge tone="green">You get back {formatINR(net)}</Badge>
                    ) : (
                      <Badge tone="coral">To Pay {formatINR(Math.abs(net))}</Badge>
                    )}
                  </div>
                </div>
                <div className="relative flex items-center gap-2">
                  {f.directRoomId && (
                    <Link to={`/rooms/${f.directRoomId}`} className="flex-1">
                      <Button className="w-full text-xs">Open splits</Button>
                    </Link>
                  )}
                  <button
                    type="button"
                    aria-label="More options"
                    onClick={() =>
                      setOpenMenuId((cur) => (cur === f.friendshipId ? null : f.friendshipId))
                    }
                    className="ss-icon-btn shrink-0 border border-[var(--ss-border)]"
                  >
                    <MoreVertical className="h-4 w-4" />
                  </button>
                  {openMenuId === f.friendshipId && (
                    <div className="absolute right-0 top-12 z-20 w-40 overflow-hidden rounded-xl border border-[var(--ss-border)] bg-[var(--ss-card)] shadow-lg">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          action(`/api/friends/${f.friendshipId}`, 'DELETE');
                        }}
                        className="ss-row-interactive flex w-full items-center gap-2 px-3 py-2.5 text-left text-xs font-medium"
                      >
                        <UserMinus className="h-4 w-4" /> Remove friend
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null);
                          action(`/api/friends/${f.friendshipId}/block`);
                        }}
                        className="ss-row-interactive flex w-full items-center gap-2 border-t border-[var(--ss-border)] px-3 py-2.5 text-left text-xs font-medium text-[var(--ss-coral)]"
                      >
                        <ShieldBan className="h-4 w-4" /> Block user
                      </button>
                    </div>
                  )}
                </div>
              </Card>
            );
          })
        )}
      </section>

      {/* Outgoing Requests */}
      {data.outgoingRequests.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-[var(--ss-muted)]">
            Sent requests ({data.outgoingRequests.length})
          </h2>
          {data.outgoingRequests.map((req) => (
            <Card key={req.friendshipId} className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold">{req.user.name}</div>
                <div className="text-xs text-[var(--ss-muted)]">Pending</div>
              </div>
              <Button
                variant="ghost"
                className="text-xs text-[var(--ss-coral)]"
                onClick={() => action(`/api/friends/${req.friendshipId}/cancel`)}
              >
                Cancel
              </Button>
            </Card>
          ))}
        </section>
      )}
    </Layout>
  );
}
