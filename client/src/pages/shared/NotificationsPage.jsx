import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, ExternalLink } from 'lucide-react';
import DashboardLayout from '../../layouts/DashboardLayout';
import EmptyState from '../../components/EmptyState';
import { notificationApi } from '../../api/userApi';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { formatDateTime } from '../../utils/constants';

export default function NotificationsPage() {
  const toast = useToast();
  const { setUnreadCount, subscribe } = useSocket();
  const [items, setItems] = useState([]);
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await notificationApi.list({
        unreadOnly: unreadOnly ? 'true' : undefined,
        limit: 40,
      });
      setItems(res.items || []);
      setUnreadCount(res.unreadCount || 0);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [unreadOnly, setUnreadCount, toast]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(
    () => subscribe('notification:new', loadNotifications),
    [subscribe, loadNotifications]
  );

  const handleMarkRead = async (id) => {
    try {
      await notificationApi.markRead(id);
      await loadNotifications();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleMarkAll = async () => {
    try {
      await notificationApi.markAllRead();
      toast.success('All notifications marked as read');
      await loadNotifications();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-5 max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Notifications</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Real-time operational alerts, assignment dispatches, and status
              updates.
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={unreadOnly}
                onChange={(e) => setUnreadOnly(e.target.checked)}
                className="rounded border-slate-300"
              />
              Unread only
            </label>
            <button
              type="button"
              onClick={handleMarkAll}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-navy-900 text-white hover:bg-navy-800"
            >
              <CheckCheck className="w-4 h-4" />
              Mark All Read
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-sm divide-y divide-slate-100">
          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 bg-slate-100 rounded-lg animate-pulse" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No notifications"
              description="You're all caught up."
            />
          ) : (
            items.map((n) => (
              <div
                key={n._id}
                className={`p-4 flex items-start justify-between gap-4 ${
                  n.isRead ? 'bg-white' : 'bg-blue-50/40'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    {!n.isRead && (
                      <span className="w-2 h-2 rounded-full bg-brand-600 shrink-0" />
                    )}
                    <p className="text-sm font-bold text-slate-900">{n.title}</p>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                      {n.type}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">{n.message}</p>
                  <p className="text-[11px] text-slate-400">
                    {formatDateTime(n.createdAt)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {n.link && (
                    <Link
                      to={n.link}
                      onClick={() => !n.isRead && handleMarkRead(n._id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-brand-50 text-brand-700 hover:bg-brand-100"
                    >
                      Open
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  )}
                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => handleMarkRead(n._id)}
                      className="px-2.5 py-1 rounded-md text-xs font-semibold border border-slate-200 text-slate-600 hover:bg-slate-50"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
