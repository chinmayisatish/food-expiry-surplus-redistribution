import { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import { Download, RefreshCw } from 'lucide-react';
import { apiRequest } from '../services/api';

interface AnalyticsData {
  categoryAvailability: Array<{
    id: number;
    category_name: string;
    storage_requirement: string;
    inventory_items: number;
    safe_quantity: number;
    expiring_soon_quantity: number;
    wasted_quantity: number;
  }>;
  surplusByCategory: Array<{
    category_name: string;
    listing_count: number;
    available_quantity: number;
    allocated_quantity: number;
  }>;
  monthlyDonations: Array<{
    month_key: string;
    total_transfers: number;
    allocated_quantity: number;
    delivered_quantity: number;
  }>;
  ngoBreakdown: Array<{
    ngo_user_id: number;
    ngo_name: string;
    city: string;
    allocation_count: number;
    delivered_count: number;
    total_allocated_quantity: number;
    delivered_quantity: number;
  }>;
  wastageSummary: {
    total_wasted_or_expired: number;
    total_at_risk: number;
    total_safe: number;
  };
}

export function ReportsAnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function loadReports() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<AnalyticsData>('/api/reports/analytics');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load SQL analytics.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReports();
  }, []);

  function exportCsv() {
    if (!data) return;
    const headers = [
      'Category',
      'Storage',
      'Items',
      'Safe Qty',
      'Expiring Soon Qty',
      'Wasted/Expired Qty',
    ];
    const rows = data.categoryAvailability.map((c) => [
      `"${c.category_name}"`,
      c.storage_requirement,
      c.inventory_items,
      c.safe_quantity,
      c.expiring_soon_quantity,
      c.wasted_quantity,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `food_redistribution_report_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-64 bg-neutral-200 rounded animate-pulse" />
        <div className="h-72 bg-white rounded-xl border border-neutral-200 animate-pulse" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="bg-white rounded-xl border border-red-200 p-6 space-y-3">
        <p className="text-sm font-semibold text-red-900">Unable to run analytical queries</p>
        <p className="text-sm text-red-700">{error}</p>
        <button
          type="button"
          onClick={loadReports}
          className="px-4 py-2 text-xs bg-[#123D2B] text-white rounded-lg"
        >
          Retry Query
        </button>
      </div>
    );
  }

  const w = data.wastageSummary || { total_wasted_or_expired: 0, total_at_risk: 0, total_safe: 0 };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#123D2B]">
            SQL Reports &amp; Sustainability Analytics
          </h1>
          <p className="text-sm text-[#25352D]/75 mt-0.5">
            Aggregated directly from MySQL using <code className="font-mono text-xs">GROUP BY</code>,{' '}
            <code className="font-mono text-xs">HAVING</code>, <code className="font-mono text-xs">JOIN</code>, and{' '}
            <code className="font-mono text-xs">CASE</code> expressions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadReports}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-white border border-neutral-300 rounded-lg hover:bg-[#F7F8F3]"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#168653] text-white rounded-lg hover:bg-[#123D2B]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Wastage & Inventory Risk Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-neutral-200 p-5">
          <p className="text-xs text-[#25352D]/70">Safe Active Inventory Units</p>
          <p className="font-mono text-2xl font-bold text-[#168653] tabular-nums mt-1">
            {Number(w.total_safe)}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-neutral-200 p-5">
          <p className="text-xs text-[#25352D]/70">At-Risk Expiring Soon Units</p>
          <p className="font-mono text-2xl font-bold text-amber-700 tabular-nums mt-1">
            {Number(w.total_at_risk)}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-neutral-200 p-5">
          <p className="text-xs text-[#25352D]/70">Expired / Wasted Units</p>
          <p className="font-mono text-2xl font-bold text-red-700 tabular-nums mt-1">
            {Number(w.total_wasted_or_expired)}
          </p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
          <h2 className="font-display font-semibold text-base text-[#123D2B]">
            Category-Wise Inventory &amp; Expiry Health
          </h2>
          <div className="h-72 w-full min-w-0">
            <ResponsiveContainer width="100%" height={288} minWidth={0}>
              <BarChart data={data.categoryAvailability}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="category_name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="safe_quantity" name="Safe" fill="#168653" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expiring_soon_quantity" name="Expiring Soon" fill="#E7A83E" radius={[4, 4, 0, 0]} />
                <Bar dataKey="wasted_quantity" name="Expired/Wasted" fill="#DC2626" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
          <h2 className="font-display font-semibold text-base text-[#123D2B]">
            Monthly Donation &amp; Delivery Volume
          </h2>
          {data.monthlyDonations.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-sm text-[#25352D]/65">
              No monthly redistribution records recorded yet.
            </div>
          ) : (
            <div className="h-72 w-full min-w-0">
              <ResponsiveContainer width="100%" height={288} minWidth={0}>
                <LineChart data={data.monthlyDonations}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="month_key" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="allocated_quantity" name="Allocated" stroke="#123D2B" strokeWidth={2} />
                  <Line type="monotone" dataKey="delivered_quantity" name="Delivered" stroke="#168653" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* NGO-wise Donations Table */}
      <div className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
        <h2 className="font-display font-semibold text-base text-[#123D2B]">
          NGO-Wise Redistribution Breakdown
        </h2>
        {data.ngoBreakdown.length === 0 ? (
          <p className="text-sm text-[#25352D]/70">No NGO redistribution records found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F7F8F3] text-xs text-[#25352D]/75 border-b border-neutral-200">
                <tr>
                  <th className="py-2.5 px-4 font-medium">NGO Organization</th>
                  <th className="py-2.5 px-4 font-medium">City</th>
                  <th className="py-2.5 px-4 font-medium text-right">Allocations</th>
                  <th className="py-2.5 px-4 font-medium text-right">Completed Deliveries</th>
                  <th className="py-2.5 px-4 font-medium text-right">Allocated Units</th>
                  <th className="py-2.5 px-4 font-medium text-right">Delivered Units</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {data.ngoBreakdown.map((n) => (
                  <tr key={n.ngo_user_id}>
                    <td className="py-2.5 px-4 font-medium text-[#123D2B]">{n.ngo_name}</td>
                    <td className="py-2.5 px-4 text-[#25352D]/75">{n.city}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{n.allocation_count}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{n.delivered_count}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums">{n.total_allocated_quantity}</td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-[#168653]">
                      {n.delivered_quantity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Category Availability Table */}
      <div className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
        <h2 className="font-display font-semibold text-base text-[#123D2B]">
          Category-Wise Surplus Availability
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#F7F8F3] text-xs text-[#25352D]/75 border-b border-neutral-200">
              <tr>
                <th className="py-2.5 px-4 font-medium">Food Category</th>
                <th className="py-2.5 px-4 font-medium text-right">Surplus Listings</th>
                <th className="py-2.5 px-4 font-medium text-right">Available Units</th>
                <th className="py-2.5 px-4 font-medium text-right">Allocated Units</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {data.surplusByCategory.map((c) => (
                <tr key={c.category_name}>
                  <td className="py-2.5 px-4 font-medium text-[#123D2B]">{c.category_name}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.listing_count}</td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-[#168653] font-semibold">
                    {c.available_quantity}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums">{c.allocated_quantity}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
