import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Copy, Share2, Trash2, Pencil, MailCheck, KeyRound, Moon, Sun, LogOut } from 'lucide-react';
import { Layout } from '../components/Layout.jsx';
import { Card, Input, Button, Badge, Alert } from '../components/ui.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';
import { apiRequest } from '../api/client.js';

export function ProfilePage() {
  const { user, setUser, logout } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const [editing, setEditing] = useState(false);
  const [counts, setCounts] = useState({ rooms: 0, friends: 0 });
  const [name, setName] = useState(user?.name || '');
  const [username, setUsername] = useState(user?.username || '');
  const [email, setEmail] = useState(user?.email || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [avatar, setAvatar] = useState(user?.avatar || '');
  const [upiId, setUpiId] = useState(user?.upiId || '');
  const [contactNumber, setContactNumber] = useState(user?.contactNumber || '');
  const [shareContactNumber, setShareContactNumber] = useState(Boolean(user?.shareContactNumber));
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [resending, setResending] = useState(false);
  const [sendingReset, setSendingReset] = useState(false);

  useEffect(() => {
    Promise.all([
      apiRequest('/api/rooms').catch(() => ({ rooms: [] })),
      apiRequest('/api/friends').catch(() => ({ friends: [] })),
    ]).then(([roomsRes, friendsRes]) => {
      setCounts({
        rooms: (roomsRes.rooms || []).length,
        friends: (friendsRes.friends || []).length,
      });
    });
  }, []);

  function openEdit() {
    setName(user?.name || '');
    setUsername(user?.username || '');
    setEmail(user?.email || '');
    setCurrentPassword('');
    setAvatar(user?.avatar || '');
    setUpiId(user?.upiId || '');
    setContactNumber(user?.contactNumber || '');
    setShareContactNumber(Boolean(user?.shareContactNumber));
    setEditing(true);
    setError('');
    setMessage('');
  }

  async function handleCopyId() {
    if (!user?.publicId) return;
    await navigator.clipboard.writeText(user.publicId);
    setMessage(`Copied ${user.publicId}`);
  }

  async function handleShareId() {
    if (!user?.publicId) return;
    if (navigator.share) {
      await navigator.share({
        title: 'Add me on SmartSplit',
        text: `Add me on SmartSplit using my ID: ${user.publicId}`,
      });
    } else {
      await handleCopyId();
    }
  }

  async function handleResendVerification() {
    if (!user?.email) return;
    setError('');
    setMessage('');
    setResending(true);
    try {
      const data = await apiRequest('/api/auth/resend-verification', {
        method: 'POST',
        body: { email: user.email },
      });
      setMessage(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setResending(false);
    }
  }

  async function handleChangePassword() {
    if (!user?.email) return;
    setError('');
    setMessage('');
    setSendingReset(true);
    try {
      const data = await apiRequest('/api/auth/forgot-password', {
        method: 'POST',
        body: { email: user.email },
      });
      setMessage(data.message || 'Password reset link sent to your email.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSendingReset(false);
    }
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    setError('');
    setMessage('');
    setSaving(true);
    try {
      const emailChanged = email.trim().toLowerCase() !== (user?.email || '').toLowerCase();
      const body = {
        name,
        username,
        email,
        avatar,
        upiId,
        contactNumber,
        shareContactNumber,
        ...(emailChanged ? { currentPassword } : {}),
      };
      const data = await apiRequest('/api/users/profile', {
        method: 'PATCH',
        body,
      });
      setUser(data.user);
      setMessage(data.message);
      setCurrentPassword('');
      setEditing(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteAccount() {
    if (
      !window.confirm(
        'Delete your account? Personal details are removed, while shared history remains under "Deleted user". Blocked if you have unpaid dues.'
      )
    ) {
      return;
    }
    setError('');
    setMessage('');
    try {
      await apiRequest('/api/users/account', { method: 'DELETE' });
      setUser(null);
      navigate('/login');
    } catch (err) {
      setError(err.message);
    }
  }

  const joinedLabel = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Not added';

  const initials = (user?.name || '?')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const emailChanged = email.trim().toLowerCase() !== (user?.email || '').toLowerCase();

  return (
    <Layout title="Profile" subtitle={`@${user?.username || ''}`}>
      {error && <Alert type="error">{error}</Alert>}
      {message && <Alert type="success">{message}</Alert>}

      {editing ? (
        <Card className="mx-auto max-w-xl space-y-3.5">
          <h2 className="text-base font-bold">Edit profile</h2>
          <form onSubmit={handleSaveProfile} className="space-y-3">
            <Input
              label="Full name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Input
              label="Username (unique)"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <Input
              label="Email (unique)"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {emailChanged && (
              <Input
                label="Current password (required to change email)"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
              />
            )}
            <Input
              label="Avatar URL (optional)"
              placeholder="https://..."
              value={avatar}
              onChange={(e) => setAvatar(e.target.value)}
            />
            <Input
              label="UPI ID (visible to friends & roommates only)"
              placeholder="name@okicici"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
            />
            <Input
              label="Contact number (optional)"
              placeholder="+91 98765 43210"
              value={contactNumber}
              onChange={(e) => setContactNumber(e.target.value)}
            />
            <label className="flex items-center gap-2.5 text-xs font-medium">
              <input
                type="checkbox"
                checked={shareContactNumber}
                onChange={(e) => setShareContactNumber(e.target.checked)}
                className="h-4 w-4 accent-[var(--ss-primary)]"
              />
              Share my contact number with friends & roommates
            </label>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="secondary" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save profile'}
              </Button>
            </div>
          </form>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-start">
          {/* Left column: Read-only summary */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--ss-primary-soft)] text-lg font-extrabold text-[var(--ss-primary)] overflow-hidden">
                  {user?.avatar ? (
                    <img src={user.avatar} alt={user.name} className="h-14 w-14 object-cover" />
                  ) : (
                    initials
                  )}
                </div>
                <div className="min-w-0">
                  <h1 className="truncate text-lg font-bold">{user?.name}</h1>
                  <p className="truncate text-xs text-[var(--ss-muted)]">@{user?.username}</p>
                </div>
              </div>
              <Button variant="secondary" className="px-3 text-xs shrink-0" onClick={openEdit}>
                <Pencil className="h-4 w-4" /> Edit profile
              </Button>
            </div>

            {/* SmartSplit ID */}
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--ss-surface)] p-3">
              <div>
                <div className="text-[11px] font-semibold text-[var(--ss-muted)]">SmartSplit ID</div>
                <div className="font-mono text-base font-extrabold tracking-wide">
                  {user?.publicId || 'Not added'}
                </div>
              </div>
              <div className="flex gap-1.5">
                <button onClick={handleCopyId} aria-label="Copy ID" className="ss-icon-btn">
                  <Copy className="h-4 w-4" />
                </button>
                <button onClick={handleShareId} aria-label="Share ID" className="ss-icon-btn">
                  <Share2 className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Summary Rows */}
            <dl className="divide-y divide-[var(--ss-border)] text-xs">
              <div className="flex items-center justify-between py-2.5 gap-2">
                <dt className="text-[var(--ss-muted)]">Email</dt>
                <dd className="font-medium truncate">{user?.email || 'Not added'}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-2">
                <dt className="text-[var(--ss-muted)]">Email status</dt>
                <dd>
                  {user?.isEmailVerified ? (
                    <Badge tone="green">Verified</Badge>
                  ) : (
                    <Badge tone="amber">Unverified</Badge>
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-2">
                <dt className="text-[var(--ss-muted)]">UPI ID</dt>
                <dd className="font-mono font-medium">{user?.upiId || 'Not added'}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-2">
                <dt className="text-[var(--ss-muted)]">Contact number</dt>
                <dd className="font-medium">{user?.contactNumber || 'Not added'}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-2">
                <dt className="text-[var(--ss-muted)]">Contact sharing</dt>
                <dd className="font-semibold">{user?.shareContactNumber ? 'On' : 'Off'}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-2">
                <dt className="text-[var(--ss-muted)]">Joined</dt>
                <dd className="font-medium">{joinedLabel}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-2">
                <dt className="text-[var(--ss-muted)]">Rooms</dt>
                <dd className="font-bold tabular-nums">{counts.rooms}</dd>
              </div>
              <div className="flex items-center justify-between py-2.5 gap-2">
                <dt className="text-[var(--ss-muted)]">Friends</dt>
                <dd className="font-bold tabular-nums">{counts.friends}</dd>
              </div>
            </dl>

            {!user?.isEmailVerified && (
              <Button
                variant="secondary"
                className="w-full text-xs"
                disabled={resending}
                onClick={handleResendVerification}
              >
                <MailCheck className="h-4 w-4" />
                {resending ? 'Sending...' : 'Resend verification'}
              </Button>
            )}
          </Card>

          {/* Right column: Password reset & Account deletion */}
          <div className="space-y-4">
            <Card className="space-y-2.5">
              <div className="text-sm font-semibold">Appearance</div>
              <Button variant="secondary" className="w-full justify-between" onClick={toggleTheme}>
                <span className="flex items-center gap-2">
                  {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  {dark ? 'Dark theme' : 'Light theme'}
                </span>
                <span className="text-xs text-[var(--ss-muted)]">Switch</span>
              </Button>
            </Card>

            <Card className="space-y-2.5">
              <div className="text-sm font-semibold">Change password</div>
              <p className="text-xs text-[var(--ss-muted)]">
                We will email a one-time reset link (valid for 15 minutes) to your registered email address.
              </p>
              <Button
                variant="secondary"
                className="w-full"
                disabled={sendingReset}
                onClick={handleChangePassword}
              >
                <KeyRound className="h-4 w-4" />
                {sendingReset ? 'Sending link...' : 'Change password'}
              </Button>
            </Card>

            <Card className="space-y-2.5">
              <Button
                variant="secondary"
                className="w-full"
                onClick={() => setShowLogoutConfirm(true)}
              >
                <LogOut className="h-4 w-4" /> Log out
              </Button>
            </Card>

            <Card className="space-y-2.5">
              <div className="text-sm font-semibold text-[var(--ss-coral)]">Delete account</div>
              <p className="text-xs text-[var(--ss-muted)]">
                Removes your personal details while keeping shared expense history under &quot;Deleted user&quot;. Blocked while dues are unpaid.
              </p>
              <Button variant="danger" className="w-full" onClick={handleDeleteAccount}>
                <Trash2 className="h-4 w-4" /> Delete account
              </Button>
            </Card>
          </div>
        </div>
      )}

      {showLogoutConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => e.target === e.currentTarget && setShowLogoutConfirm(false)}
        >
          <div className="w-full max-w-xs space-y-4 rounded-2xl border border-[var(--ss-border)] bg-[var(--ss-card)] p-5">
            <h2 className="text-base font-semibold">Log out of SmartSplit?</h2>
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" onClick={() => setShowLogoutConfirm(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={async () => {
                  setShowLogoutConfirm(false);
                  await logout();
                }}
              >
                Log out
              </Button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
