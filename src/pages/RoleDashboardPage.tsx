import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Boxes,
  Building2,
  ClipboardList,
  Package,
  RefreshCw,
  Truck,
  Users,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { apiRequest } from '../services/api';
import { AppView, UserSession } from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface RoleDashboardPageProps {
  user: UserSession;
  onNavigate: (view: AppView) => void;
}

interface DashboardSummaryResponse {
  role: 'ADMIN' | 'DONOR' | 'NGO';
  metrics: Record<string, number>;
  recentLogs?: Array<{
    id: number;
    admin_name: string;
    action_type: string;
    target_table: string;
    action_summary: string;
    created_at: string;
  }>;
  upcomingExpiries?: Array<{
    id: number;
    product_name: string;
    quantity: number;
    unit: string;
    expiry_date: string;
    expiry_status: string;
    days_remaining: number;
    category_name: string;
  }>;
}

export function RoleDashboardPage({ user, onNavigate }: RoleDashboardPageProps) {
  const [data, setData] = useState<DashboardSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadSummary() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<DashboardSummaryResponse>('/api/dashboard/summary');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSummary();
  }, [user.id, user.role]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-64 bg-neutral-200 rounded animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white rounded-xl border border-neutral-200 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white rounded-xl border border-red-200 p-6 space-y-3">
        <p className="text-sm font-semibold text-red-900">Unable to load dashboard data from MySQL</p>
        <p className="text-sm text-red-700">{error || 'No summary returned.'}</p>
        <button
          type="button"
          onClick={loadSummary}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#123D2B] text-white rounded-lg"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry</span>
        </button>
      </div>
    );
  }

  const m = data.metrics || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#123D2B]">
            {user.role === 'ADMIN'
              ? 'RePlate Admin — Platform Overview'
              : user.role === 'DONOR'
              ? 'RePlate Donor — Inventory & Surplus Dashboard'
              : 'RePlate NGO — Food Recovery & Allocation Dashboard'}
          </h1>
          <p className="text-sm text-[#25352D]/75 mt-0.5">
            Live summary computed directly from MySQL relational records.
          </p>
        </div>

        <button
          type="button"
          onClick={loadSummary}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium bg-white border border-neutral-200 rounded-lg text-[#123D2B] hover:bg-[#DDF3E5]/40 transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Refresh Metrics</span>
        </button>
      </div>

      {user.role === 'NGO' && user.verification_status !== 'APPROVED' && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-sm text-amber-950">
          <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">
              NGO Verification Status: {user.verification_status}
            </p>
            <p className="text-xs text-amber-900 mt-1">
              You can browse available surplus food and nearby donation centres now. An administrator must approve your NGO registration before you can submit donation requests.
            </p>
          </div>
        </div>
      )}

      {/* Role-Specific KPI Grid */}
      {user.role === 'ADMIN' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            label="Registered Users"
            value={Number(m.total_users || 0)}
            sub={`${Number(m.total_donors || 0)} Donors · ${Number(m.total_ngos || 0)} NGOs (${Number(m.pending_ngos || 0)} pending)`}
            icon={Users}
            onClick={() => onNavigate('users')}
          />
          <MetricCard
            label="Food Products & Alerts"
            value={Number(m.total_products || 0)}
            sub={`${Number(m.expiring_soon_products || 0)} expiring soon · ${Number(m.active_expiry_alerts || 0)} open alerts`}
            icon={Package}
            onClick={() => onNavigate('expiry-alerts')}
          />
          <MetricCard
            label="Surplus Listings & Requests"
            value={Number(m.active_listings || 0)}
            sub={`${Number(m.available_units || 0)} available units · ${Number(m.pending_requests || 0)} pending requests`}
            icon={Boxes}
            onClick={() => onNavigate('surplus')}
          />
          <MetricCard
            label="Completed Redistributions"
            value={Number(m.completed_redistributions || 0)}
            sub={`${Number(m.delivered_quantity || 0)} delivered units · ${Number(m.active_centres || 0)} centres`}
            icon={Truck}
            onClick={() => onNavigate('redistributions')}
          />
        </div>
      )}

      {user.role === 'DONOR' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            label="Food Inventory Items"
            value={Number(m.total_products || 0)}
            sub={`${Number(m.safe_products || 0)} safe · ${Number(m.expiring_soon_products || 0)} expiring soon · ${Number(m.expired_products || 0)} expired`}
            icon={Package}
            onClick={() => onNavigate('inventory')}
          />
          <MetricCard
            label="Active Surplus Listings"
            value={Number(m.active_listings || 0)}
            sub={`${Number(m.available_units || 0)} units currently listed`}
            icon={Boxes}
            onClick={() => onNavigate('surplus')}
          />
          <MetricCard
            label="Pending NGO Requests"
            value={Number(m.pending_requests || 0)}
            sub={`${Number(m.total_requests || 0)} total historical requests`}
            icon={ClipboardList}
            onClick={() => onNavigate('requests')}
          />
          <MetricCard
            label="Completed Donations"
            value={Number(m.completed_redistributions || 0)}
            sub={`${Number(m.total_allocated_units || 0)} total units allocated`}
            icon={Truck}
            onClick={() => onNavigate('redistributions')}
          />
        </div>
      )}

      {user.role === 'NGO' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <MetricCard
            label="Available Surplus Listings"
            value={Number(m.available_listings || 0)}
            sub={`${Number(m.available_units || 0)} units eligible for request`}
            icon={Boxes}
            onClick={() => onNavigate('surplus')}
          />
          <MetricCard
            label="My Pending Requests"
            value={Number(m.pending_requests || 0)}
            sub={`${Number(m.accepted_requests || 0)} accepted · ${Number(m.total_requests || 0)} total`}
            icon={ClipboardList}
            onClick={() => onNavigate('requests')}
          />
          <MetricCard
            label="Completed Deliveries"
            value={Number(m.completed_deliveries || 0)}
            sub={`${Number(m.total_allocated_units || 0)} units allocated to your NGO`}
            icon={Truck}
            onClick={() => onNavigate('redistributions')}
          />
          <MetricCard
            label="Active Donation Centres"
            value={Number(m.active_centres || 0)}
            sub="Search hubs by city or PIN code"
            icon={Building2}
            onClick={() => onNavigate('centres')}
          />
        </div>
      )}

      {/* Donor Upcoming Expiry Reminders */}
      {user.role === 'DONOR' && (
        <div className="bg-white rounded-xl border border-neutral-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#E7A83E]" />
              <h2 className="font-display font-semibold text-base text-[#123D2B]">
                Priority Expiry Reminders
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('expiry-alerts')}
              className="text-xs font-medium text-[#168653] hover:underline inline-flex items-center gap-1"
            >
              <span>Manage All Alerts</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {data.upcomingExpiries && data.upcomingExpiries.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-[#25352D]/65 border-b border-neutral-200">
                  <tr>
                    <th className="py-2.5 pr-4 font-medium">Product</th>
                    <th className="py-2.5 pr-4 font-medium">Category</th>
                    <th className="py-2.5 pr-4 font-medium text-right">Quantity</th>
                    <th className="py-2.5 pr-4 font-medium">Expiry Date</th>
                    <th className="py-2.5 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {data.upcomingExpiries.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F7F8F3]/60">
                      <td className="py-2.5 pr-4 font-medium text-[#123D2B]">{item.product_name}</td>
                      <td className="py-2.5 pr-4 text-[#25352D]/75">{item.category_name}</td>
                      <td className="py-2.5 pr-4 text-right font-mono tabular-nums">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="py-2.5 pr-4 font-mono text-xs tabular-nums">
                        {String(item.expiry_date).slice(0, 10)} ({item.days_remaining}d)
                      </td>
                      <td className="py-2.5">
                        <StatusBadge status={item.expiry_status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-[#25352D]/70 py-4">
              No expiring or expired items currently flagged in your inventory.
            </p>
          )}
        </div>
      )}

      {/* Admin Audit Activity Logs */}
      {user.role === 'ADMIN' && (
        <div className="bg-white rounded-xl border border-neutral-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-semibold text-base text-[#123D2B]">
              Recent Administrative Activity Logs
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="text-xs font-medium text-[#168653] hover:underline inline-flex items-center gap-1"
            >
              <span>Open SQL Reports</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {data.recentLogs && data.recentLogs.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-[#25352D]/65 border-b border-neutral-200">
                  <tr>
                    <th className="py-2.5 pr-4 font-medium">Action</th>
                    <th className="py-2.5 pr-4 font-medium">Table</th>
                    <th className="py-2.5 pr-4 font-medium">Summary</th>
                    <th className="py-2.5 font-medium">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {data.recentLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#F7F8F3]/60">
                      <td className="py-2.5 pr-4 font-mono text-xs text-[#123D2B]">{log.action_type}</td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-[#25352D]/75">{log.target_table}</td>
                      <td className="py-2.5 pr-4 text-[#25352D]">{log.action_summary}</td>
                      <td className="py-2.5 font-mono text-xs text-[#25352D]/65 tabular-nums">
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-[#25352D]/70 py-4">
              No administrative actions recorded yet.
            </p>
          )}
        </div>
      )}

      {/* Quick Action Bar */}
      <div className="bg-white rounded-xl border border-neutral-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="text-sm text-[#25352D]">
          <span className="font-semibold text-[#123D2B]">Quick Navigation:</span>{' '}
          Jump straight into active workflows backed by MySQL transactions.
        </div>
        <div className="flex flex-wrap gap-2">
          {user.role !== 'NGO' && (
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="px-3.5 py-2 text-xs font-medium bg-[#168653] text-white rounded-lg hover:bg-[#123D2B] transition-colors"
            >
              Manage Food Inventory
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('surplus')}
            className="px-3.5 py-2 text-xs font-medium bg-[#F7F8F3] border border-neutral-300 text-[#123D2B] rounded-lg hover:bg-[#DDF3E5]/50 transition-colors"
          >
            {user.role === 'NGO' ? 'Browse & Match Surplus' : 'Surplus Listings'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="px-3.5 py-2 text-xs font-medium bg-[#F7F8F3] border border-neutral-300 text-[#123D2B] rounded-lg hover:bg-[#DDF3E5]/50 transition-colors"
          >
            Analytics &amp; Reports
          </button>
        </div>
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  sub,
  icon: Icon,
  onClick,
}: {
  label: string;
  value: number;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-left bg-white rounded-xl border border-neutral-200 p-5 hover:border-[#168653] transition-colors flex flex-col justify-between gap-3"
    >
      <div className="flex items-center justify-between w-full">
        <span className="text-xs font-medium text-[#25352D]/75">{label}</span>
        <Icon className="w-4 h-4 text-[#168653]" />
      </div>
      <div>
        <p className="font-mono text-2xl font-bold text-[#123D2B] tabular-nums">{value}</p>
        <p className="text-xs text-[#25352D]/70 mt-1">{sub}</p>
      </div>
    </button>
  );
}
