import { useEffect, useState } from 'react';
import { Bell, Check, CheckCheck, RefreshCw, ShieldAlert } from 'lucide-react';
import { apiRequest } from '../services/api';
import { AppNotification, ExpiryAlert, UserSession } from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface ExpiryAlertsPageProps {
  user: UserSession;
  onNotificationsChanged: () => void;
}

export function ExpiryAlertsPage({ user, onNotificationsChanged }: ExpiryAlertsPageProps) {
  const [alerts, setAlerts] = useState<ExpiryAlert[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [onlyUnread, setOnlyUnread] = useState(false);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const notifPromise = apiRequest<{ notifications: AppNotification[] }>(
        `/api/notifications${onlyUnread ? '?unread=1' : ''}`
      );
      const alertPromise =
        user.role !== 'NGO'
          ? apiRequest<{ alerts: ExpiryAlert[] }>('/api/expiry-alerts')
          : Promise.resolve({ alerts: [] });

      const [notifRes, alertRes] = await Promise.all([notifPromise, alertPromise]);
      setNotifications(notifRes.notifications);
      setAlerts(alertRes.alerts);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load alerts & notifications.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
  }, [onlyUnread, user.role]);

  async function handleRunScan() {
    setScanning(true);
    setMessage(null);
    setError(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/expiry-alerts/scan', {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setMessage(res.message);
      await loadAll();
      onNotificationsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Expiry scan failed.');
    } finally {
      setScanning(false);
    }
  }

  async function handleAcknowledgeAlert(id: number) {
    try {
      await apiRequest(`/api/expiry-alerts/${id}/acknowledge`, { method: 'PATCH' });
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to acknowledge alert.');
    }
  }

  async function handleMarkRead(id: number) {
    try {
      await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
      await loadAll();
      onNotificationsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update notification.');
    }
  }

  async function handleMarkAllRead() {
    try {
      await apiRequest('/api/notifications/read-all', { method: 'PATCH' });
      await loadAll();
      onNotificationsChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark all read.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#123D2B]">
            Expiry Alerts &amp; Notification History
          </h1>
          <p className="text-sm text-[#25352D]/75 mt-0.5">
            In-app MySQL notification records generated from product expiry dates and workflow events.
          </p>
        </div>

        {user.role !== 'NGO' && (
          <button
            type="button"
            onClick={handleRunScan}
            disabled={scanning}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#168653] text-white text-sm font-medium rounded-lg hover:bg-[#123D2B] disabled:opacity-50 transition-colors"
          >
            <RefreshCw className={`w-4 h-4 ${scanning ? 'animate-spin' : ''}`} />
            <span>{scanning ? 'Scanning Dates...' : 'Run Expiry Scan Now'}</span>
          </button>
        )}
      </div>

      {message && (
        <div className="p-3.5 rounded-lg bg-[#DDF3E5] text-sm text-[#123D2B]">{message}</div>
      )}
      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">{error}</div>
      )}

      {/* Expiry Alerts Section (Donor & Admin) */}
      {user.role !== 'NGO' && (
        <div className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#E7A83E]" />
            <h2 className="font-display font-semibold text-base text-[#123D2B]">
              Active &amp; Historical Product Expiry Alerts
            </h2>
          </div>

          {loading ? (
            <div className="h-24 bg-neutral-100 rounded animate-pulse" />
          ) : alerts.length === 0 ? (
            <p className="text-sm text-[#25352D]/70 py-3">
              No expiry alerts logged yet. Run an expiry scan after adding products near expiry.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F7F8F3] text-xs text-[#25352D]/75 border-b border-neutral-200">
                  <tr>
                    <th className="py-2.5 px-3 font-medium">Product</th>
                    <th className="py-2.5 px-3 font-medium">Level</th>
                    <th className="py-2.5 px-3 font-medium text-right">Qty</th>
                    <th className="py-2.5 px-3 font-medium">Expiry</th>
                    <th className="py-2.5 px-3 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {alerts.map((al) => (
                    <tr key={al.id}>
                      <td className="py-2.5 px-3">
                        <p className="font-medium text-[#123D2B]">{al.product_name}</p>
                        <p className="text-xs text-[#25352D]/65">{al.category_name}</p>
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusBadge status={al.alert_level} />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {al.quantity} {al.unit}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs tabular-nums">
                        {String(al.expiry_date).slice(0, 10)} ({al.days_remaining}d)
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {al.is_acknowledged ? (
                          <span className="text-xs text-[#25352D]/60">Acknowledged</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleAcknowledgeAlert(al.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[#F7F8F3] border border-neutral-300 rounded hover:bg-[#DDF3E5]/60"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Acknowledge</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Notifications History */}
      <div className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#168653]" />
            <h2 className="font-display font-semibold text-base text-[#123D2B]">
              Notification Inbox
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#F7F8F3] rounded-lg">
              <button
                type="button"
                onClick={() => setOnlyUnread(false)}
                className={`px-3 py-1 text-xs font-medium rounded ${
                  !onlyUnread ? 'bg-white text-[#123D2B] shadow-sm' : 'text-[#25352D]/70'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => setOnlyUnread(true)}
                className={`px-3 py-1 text-xs font-medium rounded ${
                  onlyUnread ? 'bg-white text-[#123D2B] shadow-sm' : 'text-[#25352D]/70'
                }`}
              >
                Unread Only
              </button>
            </div>

            <button
              type="button"
              onClick={handleMarkAllRead}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#123D2B] text-white rounded-lg hover:bg-[#168653]"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark All Read</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="h-24 bg-neutral-100 rounded animate-pulse" />
        ) : notifications.length === 0 ? (
          <p className="text-sm text-[#25352D]/70 py-4">
            No notifications found for this filter.
          </p>
        ) : (
          <div className="divide-y divide-neutral-100">
            {notifications.map((n) => (
              <div
                key={n.id}
                className={`py-3.5 flex flex-wrap items-start justify-between gap-3 ${
                  n.is_read ? 'opacity-70' : ''
                }`}
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={n.notification_type} />
                    <span className="text-xs font-mono text-[#25352D]/60">
                      {new Date(n.created_at).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#123D2B]">{n.title}</p>
                  <p className="text-sm text-[#25352D]/80">{n.message}</p>
                </div>

                {!n.is_read ? (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n.id)}
                    className="px-3 py-1.5 text-xs font-medium bg-[#F7F8F3] border border-neutral-300 rounded-lg hover:bg-[#DDF3E5]"
                  >
                    Mark Read
                  </button>
                ) : (
                  <span className="text-xs text-[#25352D]/55">Read</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
