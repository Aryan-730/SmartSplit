import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Home, Moon, Sun, User, LogOut, Users, X } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../api/client.js';
import { formatINR } from '../utils/currency.js';
import { Button } from './ui.jsx';

function formatBadge(count) {
  if (!count || count <= 0) return null;
  return count > 9 ? '9+' : String(count);
}

export function Layout({ title = 'SmartSplit', subtitle = 'Split bills in INR', children }) {
  const { dark, toggleTheme } = useTheme();
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [friendReqCount, setFriendReqCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const refreshBadges = useCallback(async () => {
    if (!user) return;
    try {
      const data = await apiRequest('/api/users/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
      setFriendReqCount(data.pendingFriendRequestsCount || 0);
    } catch {
      // Ignore transient polling errors
    }
  }, [user]);

  useEffect(() => {
    refreshBadges();
  }, [refreshBadges, location.pathname]);

  useEffect(() => {
    if (!user) return;
    const onFocus = () => refreshBadges();
    const onCustomRefresh = () => refreshBadges();
    window.addEventListener('focus', onFocus);
    window.addEventListener('smartsplit:refresh-badges', onCustomRefresh);
    const interval = window.setInterval(refreshBadges, 30000);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('smartsplit:refresh-badges', onCustomRefresh);
      window.clearInterval(interval);
    };
  }, [user, refreshBadges]);

  async function handleNotificationClick(note) {
    if (!note.isRead) {
      try {
        await apiRequest(`/api/users/notifications/${note._id}/read`, { method: 'PATCH' });
        setNotifications((prev) =>
          prev.map((n) => (n._id === note._id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Navigate anyway
      }
    }
    setShowNotifications(false);
    if (note.type === 'friend_request' || note.type === 'friend_accepted') {
      navigate('/friends');
    } else if (note.roomId) {
      navigate(`/rooms/${note.roomId}`);
    }
  }

  async function handleMarkAllRead() {
    try {
      await apiRequest('/api/users/notifications/read-all', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      // Ignore error
    }
  }

  async function handleConfirmLogout() {
    setShowLogoutConfirm(false);
    await logout();
  }

  const isHome = location.pathname === '/';
  const isFriends = location.pathname === '/friends';
  const isProfile = location.pathname === '/profile';
  const friendBadge = formatBadge(friendReqCount);
  const bellBadge = formatBadge(unreadCount);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--ss-bg)] text-[var(--ss-text)]">
      <header className="sticky top-0 z-30 border-b border-[var(--ss-border)] bg-[var(--ss-card)]">
        <div className="mx-auto flex max-w-md items-center justify-between gap-2 px-3 py-2.5 sm:px-4 lg:max-w-[1100px] lg:px-6">
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold sm:text-base">{title}</div>
            <div className="truncate text-[11px] text-[var(--ss-muted)] sm:text-xs">{subtitle}</div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {user && (
              <Link
                to="/"
                aria-label="Home (My Rooms)"
                aria-current={isHome ? 'page' : undefined}
                className={`ss-icon-btn ${isHome ? 'ss-icon-btn-active' : ''}`}
              >
                <Home className="h-5 w-5" />
              </Link>
            )}

            {user && (
              <Link
                to="/friends"
                aria-label="Friends"
                aria-current={isFriends ? 'page' : undefined}
                className={`ss-icon-btn relative ${isFriends ? 'ss-icon-btn-active' : ''}`}
              >
                <Users className="h-5 w-5" />
                {friendBadge && (
                  <span
                    className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
                    style={{ backgroundColor: 'var(--ss-coral)' }}
                  >
                    {friendBadge}
                  </span>
                )}
              </Link>
            )}

            {user && (
              <button
                onClick={() => {
                  setShowNotifications(true);
                  refreshBadges();
                }}
                aria-label="Notifications"
                className="ss-icon-btn relative"
              >
                <Bell className="h-5 w-5" />
                {bellBadge && (
                  <span
                    className="absolute -right-0.5 -top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
                    style={{ backgroundColor: 'var(--ss-amber)' }}
                  >
                    {bellBadge}
                  </span>
                )}
              </button>
            )}

            <button
              onClick={toggleTheme}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="ss-icon-btn"
            >
              {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>

            {user && (
              <>
                <Link
                  to="/profile"
                  aria-label="Profile"
                  aria-current={isProfile ? 'page' : undefined}
                  className={`ss-icon-btn ${isProfile ? 'ss-icon-btn-active' : ''}`}
                >
                  <User className="h-5 w-5" />
                </Link>
                <button
                  onClick={() => setShowLogoutConfirm(true)}
                  aria-label="Log out"
                  className="ss-icon-btn"
                >
                  <LogOut className="h-5 w-5" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-4 px-4 py-5 lg:max-w-[1100px] lg:px-6">{children}</main>

      {/* Notifications Sheet */}
      {showNotifications && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={(e) => e.target === e.currentTarget && setShowNotifications(false)}
        >
          <div className="max-h-[80vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-3xl border border-[var(--ss-border)] bg-[var(--ss-card)] p-5 shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold">Notifications</h2>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="text-xs font-semibold text-[var(--ss-primary)] hover:underline"
                  >
                    Mark all as read
                  </button>
                )}
                <button
                  onClick={() => setShowNotifications(false)}
                  aria-label="Close notifications"
                  className="ss-icon-btn"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>
            {notifications.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--ss-muted)]">
                No notifications yet.
              </p>
            ) : (
              <div className="max-h-[60vh] space-y-2 overflow-y-auto pr-1">
                {notifications.map((note) => {
                  const dateStr = note.createdAt
                    ? new Date(note.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                      })
                    : '';
                  const amtStr =
                    note.meta?.amountPaise ? formatINR(note.meta.amountPaise) : '';
                  return (
                    <button
                      key={note._id}
                      onClick={() => handleNotificationClick(note)}
                      className="w-full rounded-2xl border border-[var(--ss-border)] p-3 text-left transition hover:bg-[var(--ss-surface)]"
                      style={{
                        backgroundColor: note.isRead ? 'var(--ss-bg)' : 'var(--ss-primary-soft)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm font-medium">{note.message}</div>
                        {amtStr && (
                          <span className="shrink-0 text-xs font-bold tabular-nums text-[var(--ss-primary)]">
                            {amtStr}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-[11px] text-[var(--ss-muted)]">
                        {dateStr}
                        {dateStr ? ' • ' : ''}
                        {note.isRead ? 'Read' : 'Unread • Tap to open'}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Logout Confirmation Dialog */}
      {showLogoutConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => e.target === e.currentTarget && setShowLogoutConfirm(false)}
        >
          <div className="w-full max-w-xs space-y-4 rounded-3xl border border-[var(--ss-border)] bg-[var(--ss-card)] p-5 shadow-2xl">
            <h2 className="text-base font-bold">Log out of SmartSplit?</h2>
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" onClick={() => setShowLogoutConfirm(false)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={handleConfirmLogout}>
                Log out
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
