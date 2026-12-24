import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Home, Users, User, Moon, Sun, LogOut, X } from 'lucide-react';
import { useTheme } from '../context/ThemeContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../api/client.js';
import { formatINR } from '../utils/currency.js';
import { BrandWordmark } from './Brand.jsx';
import { Button } from './ui.jsx';

function formatBadge(count) {
  if (!count || count <= 0) return null;
  return count > 9 ? '9+' : String(count);
}

export function Layout({ title = 'SmartSplit', subtitle = '', children }) {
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

  const isRooms = location.pathname === '/' || location.pathname.startsWith('/rooms/');
  const isFriends = location.pathname === '/friends';
  const isProfile = location.pathname === '/profile';
  const friendBadge = formatBadge(friendReqCount);
  const bellBadge = formatBadge(unreadCount);

  const navItems = [
    { to: '/', label: 'Rooms', icon: Home, active: isRooms, badge: null },
    { to: '/friends', label: 'Friends', icon: Users, active: isFriends, badge: friendBadge },
    { to: '/profile', label: 'Profile', icon: User, active: isProfile, badge: null },
  ];

  // Unauthenticated pages: clean single-column layout without sidebar or bottom tabs
  if (!user) {
    return (
      <div className="min-h-screen overflow-x-hidden bg-[var(--ss-bg)] text-[var(--ss-text)]">
        <header className="border-b border-[var(--ss-border)] bg-[var(--ss-card)]">
          <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <BrandWordmark size={24} />
              {subtitle && <div className="mt-0.5 truncate text-xs text-[var(--ss-muted)]">{subtitle}</div>}
            </div>
            <button
              onClick={toggleTheme}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="ss-icon-btn shrink-0"
            >
              {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-md space-y-4 px-4 py-6">{children}</main>
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--ss-bg)] text-[var(--ss-text)] lg:flex">
      {/* Desktop slim left sidebar */}
      <aside className="hidden lg:flex lg:w-[220px] lg:shrink-0 lg:flex-col lg:border-r lg:border-[var(--ss-border)] lg:bg-[var(--ss-card)] lg:sticky lg:top-0 lg:h-screen">
        <div className="border-b border-[var(--ss-border)] px-5 py-4">
          <BrandWordmark size={24} />
          <div className="mt-0.5 text-xs text-[var(--ss-muted)]">Shared ledger</div>
        </div>
        <nav className="flex-1 space-y-1 p-3" aria-label="Main navigation">
          {navItems.map(({ to, label, icon: Icon, active, badge }) => (
            <Link
              key={to}
              to={to}
              aria-current={active ? 'page' : undefined}
              className="ss-tap ss-interactive flex items-center justify-between rounded-lg px-3 text-sm font-medium"
              style={{
                backgroundColor: active ? 'var(--ss-primary-soft)' : 'transparent',
                color: active ? 'var(--ss-primary)' : 'var(--ss-text)',
              }}
            >
              <span className="flex items-center gap-3">
                <Icon className="h-5 w-5" />
                <span>{label}</span>
              </span>
              {badge && (
                <span
                  className="flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[11px] font-bold text-white"
                  style={{ backgroundColor: 'var(--ss-coral)' }}
                >
                  {badge}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="space-y-1 border-t border-[var(--ss-border)] p-3">
          <button
            onClick={toggleTheme}
            className="ss-tap ss-interactive flex w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-[var(--ss-text)] hover:bg-[var(--ss-surface)]"
          >
            {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            <span>{dark ? 'Light theme' : 'Dark theme'}</span>
          </button>
          <button
            onClick={() => setShowLogoutConfirm(true)}
            className="ss-tap ss-interactive flex w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-[var(--ss-coral)] hover:bg-[var(--ss-coral-soft)]"
          >
            <LogOut className="h-5 w-5" />
            <span>Log out</span>
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean header: title + notifications bell only */}
        <header className="sticky top-0 z-30 border-b border-[var(--ss-border)] bg-[var(--ss-card)]">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-2.5 lg:px-8">
            <div className="min-w-0 flex-1">
              {title === 'Rooms' ? (
                <BrandWordmark size={22} />
              ) : (
                <h1 className="font-display truncate text-lg font-bold leading-tight">{title}</h1>
              )}
              {subtitle && (
                <div className="truncate text-xs text-[var(--ss-muted)]">{subtitle}</div>
              )}
            </div>
            <button
              onClick={() => {
                setShowNotifications(true);
                refreshBadges();
              }}
              aria-label="Notifications"
              className="ss-icon-btn relative shrink-0"
            >
              <Bell className="h-5 w-5" />
              {bellBadge && (
                <span
                  className="absolute right-0.5 top-0.5 flex h-5 min-w-[20px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
                  style={{ backgroundColor: 'var(--ss-coral)' }}
                >
                  {bellBadge}
                </span>
              )}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-3xl flex-1 space-y-5 px-4 pb-24 pt-5 lg:px-8 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Bottom navigation"
        className="ss-safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-[var(--ss-border)] bg-[var(--ss-card)] lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-3">
          {navItems.map(({ to, label, icon: Icon, active, badge }) => (
            <Link
              key={to}
              to={to}
              aria-current={active ? 'page' : undefined}
              className="ss-tap ss-interactive relative flex flex-col items-center justify-center gap-0.5 py-2 text-xs font-medium"
              style={{ color: active ? 'var(--ss-primary)' : 'var(--ss-muted)' }}
            >
              <span className="relative">
                <Icon className="h-5 w-5" />
                {badge && (
                  <span
                    className="absolute -right-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full px-1 text-[10px] font-bold text-white"
                    style={{ backgroundColor: 'var(--ss-coral)' }}
                  >
                    {badge}
                  </span>
                )}
              </span>
              <span>{label}</span>
            </Link>
          ))}
        </div>
      </nav>

      {/* Notifications Sheet */}
      {showNotifications && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 sm:items-center sm:p-4"
          onClick={(e) => e.target === e.currentTarget && setShowNotifications(false)}
        >
          <div className="max-h-[80vh] w-full max-w-md space-y-3 overflow-y-auto rounded-t-2xl border border-[var(--ss-border)] bg-[var(--ss-card)] p-5 sm:rounded-2xl">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Notifications</h2>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="text-xs font-medium text-[var(--ss-primary)] hover:underline"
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
              <p className="py-8 text-center text-sm text-[var(--ss-muted)]">
                No notifications yet.
              </p>
            ) : (
              <div className="max-h-[60vh] divide-y divide-[var(--ss-border)] overflow-y-auto border-y border-[var(--ss-border)]">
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
                      className="ss-row-interactive w-full px-2 py-3 text-left"
                      style={{
                        backgroundColor: note.isRead ? 'transparent' : 'var(--ss-primary-soft)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-sm">{note.message}</div>
                        {amtStr && (
                          <span className="shrink-0 text-sm font-semibold tabular-nums">
                            {amtStr}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs text-[var(--ss-muted)]">
                        {dateStr}
                        {dateStr ? ' · ' : ''}
                        {note.isRead ? 'Read' : 'Unread'}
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
          <div className="w-full max-w-xs space-y-4 rounded-2xl border border-[var(--ss-border)] bg-[var(--ss-card)] p-5">
            <h2 className="text-base font-semibold">Log out of SmartSplit?</h2>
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
