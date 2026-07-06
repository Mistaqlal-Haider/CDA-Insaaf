import { useState, useEffect, useRef, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import api from '../../api/axiosInstance';
import { getSocket } from '../../api/socket';

/* ══════════════════════════════════════════════════════════════════
   Helpers
   ══════════════════════════════════════════════════════════════════ */
const fmtRelative = (iso) => {
  const diff = Date.now() - new Date(iso).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return 'Just now';
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
};

/* Classify a notification for Super Admin Escalation */
const isCritical = (n) => {
  const text = (n?.title || n?.message || '').toLowerCase();
  return text.includes('critical') || text.includes('escalation');
};

/* ══════════════════════════════════════════════════════════════════
   Sound Helper
   ══════════════════════════════════════════════════════════════════ */
const playNotificationSound = () => {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();

    osc.type = 'sine';
    // Gentle chime
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.1);

    gainNode.gain.setValueAtTime(0, ctx.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.3, ctx.currentTime + 0.05);
    gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.5);
  } catch (e) {
    // Ignore audio autoplay restrictions
  }
};

/* ══════════════════════════════════════════════════════════════════
   Bell SVG icon
   ══════════════════════════════════════════════════════════════════ */
function BellIcon({ hasUnread }) {
  return (
    <svg
      className="w-5 h-5"
      fill="none"
      stroke="currentColor"
      strokeWidth={hasUnread ? 2.2 : 1.8}
      viewBox="0 0 24 24"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
      />
    </svg>
  );
}

/* ══════════════════════════════════════════════════════════════════
   NotificationBell
   ══════════════════════════════════════════════════════════════════ */
export default function NotificationBell({ isDark }) {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const panelRef = useRef(null);

  /* ── Close on outside click ─────────────────────────────────── */
  useEffect(() => {
    const handler = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  /* ── REST: fetch notifications ──────────────────────────────── */
  const fetchNotifications = useCallback(async () => {
    try {
      setLoading(true);
      // baseURL is already http://localhost:5000/api — do NOT double-prefix
      const res = await api.get('/notifications');
      const data = res.data.data?.notifications || [];
      setNotifications(data);
      setUnreadCount(data.filter((n) => !n.isRead).length);
    } catch {
      // silently fail — not critical path
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  /* ── Real-time socket listeners ─────────────────────────────── */
  useEffect(() => {
    // ── Handler definitions ─────────────────────────────────────
    // Standard bell notification (STATUS_CHANGED, COMMENT_ADDED, etc.)
    const onNotification = (payload) => {
      playNotificationSound();
      setNotifications((prev) => [payload, ...prev]);
      setUnreadCount((prev) => prev + 1);
      toast(payload.message || 'New notification', {
        icon: '🔔',
        duration: 4000,
        style: { fontSize: '13px' },
      });
    };

    // Super Admin high-priority escalation broadcast
    const onEscalationAlert = (payload) => {
      const syntheticNotif = {
        _id: `escalation-${Date.now()}`,
        type: 'ESCALATED',
        message: `⚠️ Ticket #${payload.ticketNumber} escalated by ${payload.escalatedBy}. Reason: "${payload.justification}"`,
        isRead: false,
        createdAt: payload.timestamp || new Date().toISOString(),
        complaint: payload.complaintId,
      };
      playNotificationSound();
      setNotifications((prev) => [syntheticNotif, ...prev]);
      setUnreadCount((prev) => prev + 1);
      toast.error(syntheticNotif.message, { duration: 7000, style: { fontSize: '13px' } });
    };


    // ── Attach listeners ─────────────────────────────────────────
    // The socket may not exist yet at mount (created async inside authStore.login).
    // Poll every 300 ms until it is available, then bind once and stop.
    let bound = false;
    let socketRef = null;

    const bindListeners = (sock) => {
      if (bound) return;
      bound = true;
      socketRef = sock;
      sock.on('notification', onNotification);
      sock.on('escalationAlert', onEscalationAlert);
      // Also re-bind after a reconnect (socket.io drops listeners on reconnect)
      sock.on('connect', () => {
        sock.off('notification', onNotification);
        sock.off('escalationAlert', onEscalationAlert);
        sock.on('notification', onNotification);
        sock.on('escalationAlert', onEscalationAlert);
      });
    };

    const immediateSocket = getSocket();
    if (immediateSocket) {
      bindListeners(immediateSocket);
    } else {
      // Poll until socket is initialized (max 10 s)
      const intervalId = setInterval(() => {
        const s = getSocket();
        if (s) {
          clearInterval(intervalId);
          bindListeners(s);
        }
      }, 300);
      // Cleanup the poll if the component unmounts before socket arrives
      return () => {
        clearInterval(intervalId);
      };
    }

    return () => {
      if (socketRef) {
        socketRef.off('notification', onNotification);
        socketRef.off('escalationAlert', onEscalationAlert);
      }
    };
  }, []);

  /* ── REST: mark all as read ─────────────────────────────────── */
  const handleMarkAllRead = async () => {
    try {
      await api.patch('/notifications/mark-all-read');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {
      toast.error('Failed to mark as read');
    }
  };

  /* ── REST: mark persistently read when clear option is activated ── */
  const handleClearAll = async () => {
    try {
      await api.delete('/notifications');
      setNotifications([]);
      setUnreadCount(0);
    } catch {
      toast.error('Failed to clear notifications');
    }
  };

  /* ── Mark single as read ─────────────────────────────────────── */
  const markOneRead = async (id) => {
    // Optimistic update
    setNotifications((prev) =>
      prev.map((n) => {
        if (n._id === id && !n.isRead) {
          setUnreadCount((count) => Math.max(0, count - 1));
          return { ...n, isRead: true };
        }
        return n;
      })
    );
    try {
      if (!String(id).startsWith('escalation-') && !String(id).startsWith('ticket-')) {
        await api.patch(`/notifications/${id}/read`);
      }
    } catch {
      // silently fail
    }
  };

  return (
    <div className="relative" ref={panelRef}>
      {/* ── Bell Trigger Button ──────────────────────────────── */}
      <button
        id="notification-bell-btn"
        aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ''}`}
        aria-haspopup="true"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="relative p-2 rounded-xl transition-all duration-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
      >
        {/* Pulse ring when unread notifications exist */}
        {unreadCount > 0 && (
          <span
            className="absolute inset-0 rounded-xl animate-ping opacity-20 bg-rose-600"
            style={{ animationDuration: '2s' }}
          />
        )}

        <BellIcon hasUnread={unreadCount > 0} />

        {/* Unread count badge */}
        {unreadCount > 0 && (
          <span className="bg-rose-600 text-white text-[10px] font-bold min-w-[18px] h-[18px] flex items-center justify-center px-1 rounded-full absolute -top-1 -right-1 border-2 border-white dark:border-slate-900">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* ── Dropdown Panel ──────────────────────────────────────── */}
      {open && (
        <div
          id="notification-panel"
          className="w-80 max-h-[450px] absolute right-0 mt-2 z-50 flex flex-col overflow-hidden rounded-xl bg-white border border-slate-200 shadow-xl dark:bg-slate-900 dark:border-slate-800 dark:shadow-black/40"
        >
          {/* ── Panel Header ──────────────────────────────────── */}
          <div className="flex items-center justify-between px-4 py-3 shrink-0 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="text-xs font-bold px-1.5 py-0.5 rounded-full bg-rose-600 text-white">
                  {unreadCount}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors"
                >
                  Mark all read
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  onClick={handleClearAll}
                  className="text-xs font-semibold text-slate-500 hover:text-red-500 dark:text-slate-400 dark:hover:text-red-400 transition-colors"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* ── Notification List ─────────────────────────────── */}
          <div className="overflow-y-auto flex-1">
            {loading ? (
              /* Skeleton */
              <div className="p-3 space-y-2">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="flex gap-3 p-2">
                    <div className="w-8 h-8 rounded-full shrink-0 animate-pulse bg-slate-200 dark:bg-slate-800" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 rounded-lg animate-pulse bg-slate-200 dark:bg-slate-800 w-[75%]" />
                      <div className="h-3 rounded-lg animate-pulse bg-slate-100 dark:bg-slate-900 w-[45%]" />
                    </div>
                  </div>
                ))}
              </div>
            ) : notifications.length === 0 ? (
              /* Empty state */
              <div className="flex flex-col items-center justify-center py-12 px-4 gap-3">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center bg-slate-100 dark:bg-slate-800">
                  <svg
                    className="w-7 h-7 text-slate-400 dark:text-slate-500"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.5}
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                    />
                  </svg>
                </div>
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  You're all caught up
                </p>
                <p className="text-xs text-center text-slate-500 dark:text-slate-400">
                  New alerts will appear here in real-time
                </p>
              </div>
            ) : (
              /* Notification rows */
              notifications.map((n) => {
                const isCrit = isCritical(n);
                const isRead = n.isRead;

                let rowClass = "border-b p-3.5 flex flex-col transition-colors cursor-pointer ";
                if (isCrit) {
                  rowClass += "border-l-4 border-rose-500 bg-rose-50/20 dark:border-l-4 dark:border-rose-500 dark:bg-rose-950/10";
                } else if (isRead) {
                  rowClass += "bg-transparent opacity-70 text-slate-500 dark:text-slate-400 border-slate-100 dark:border-slate-800/60";
                } else {
                  rowClass += "bg-slate-50/60 text-slate-800 border-slate-100 dark:bg-slate-800/30 dark:text-slate-200 dark:border-slate-800/60";
                }

                return (
                  <div
                    key={n._id}
                    onClick={() => markOneRead(n._id)}
                    className={rowClass}
                  >
                    <div className="flex items-start gap-3">
                      {/* Type icon bubble */}
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-sm mt-0.5 ${
                          isCrit
                            ? 'bg-rose-100 text-rose-600 dark:bg-rose-900/30 dark:text-rose-400'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
                        }`}
                      >
                        {isCrit ? '⚠️' : n.type === 'STATUS_CHANGED' ? '🔄' : n.type === 'COMMENT_ADDED' ? '💬' : n.type === 'NEW_REGISTRATION' ? '👤' : '🔔'}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <p
                          className={`text-xs leading-relaxed ${
                            isCrit
                              ? 'text-rose-700 dark:text-rose-300 font-semibold'
                              : isRead
                              ? 'text-slate-500 dark:text-slate-400'
                              : 'text-slate-800 dark:text-slate-200 font-semibold'
                          }`}
                        >
                          {n.message}
                        </p>
                        <p className="text-[10px] mt-1 text-slate-400 dark:text-slate-500">
                          {fmtRelative(n.createdAt)}
                        </p>
                      </div>

                      {/* Unread dot */}
                      {!isRead && (
                        <span
                          className={`w-2 h-2 rounded-full shrink-0 mt-1.5 ${
                            isCrit ? 'bg-rose-500' : 'bg-blue-600 dark:bg-blue-400'
                          }`}
                        />
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* ── Panel Footer ──────────────────────────────────── */}
          {!loading && notifications.length > 0 && (
            <div className="px-4 py-2.5 shrink-0 flex items-center justify-center border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
              <button
                onClick={fetchNotifications}
                className="text-xs font-semibold flex items-center gap-1.5 text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors"
              >
                <svg
                  className="w-3 h-3"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
                Refresh
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
