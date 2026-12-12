import { useEffect, useState } from 'react';
import { Check, X, Ban, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../services/api';
import { DonationRequest, UserSession } from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface DonationRequestsPageProps {
  user: UserSession;
}

export function DonationRequestsPage({ user }: DonationRequestsPageProps) {
  const [requests, setRequests] = useState<DonationRequest[]>([]);
  const [filterStatus, setFilterStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Accept Modal / Inline Confirmation
  const [acceptTarget, setAcceptTarget] = useState<DonationRequest | null>(null);
  const [approvedQty, setApprovedQty] = useState<number>(1);
  const [responseNotes, setResponseNotes] = useState('');
  const [processing, setProcessing] = useState(false);

  async function loadRequests() {
    setLoading(true);
    setError(null);
    try {
      const qs = filterStatus ? `?status=${filterStatus}` : '';
      const res = await apiRequest<{ requests: DonationRequest[] }>(`/api/requests${qs}`);
      setRequests(res.requests);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load donation requests.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, [filterStatus]);

  function openAcceptPanel(reqItem: DonationRequest) {
    setAcceptTarget(reqItem);
    setApprovedQty(Math.min(Number(reqItem.requested_quantity), Number(reqItem.available_quantity)));
    setResponseNotes('Approved for pickup within collection deadline.');
    setError(null);
  }

  async function handleAcceptSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!acceptTarget) return;
    setProcessing(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiRequest<{ message: string }>(`/api/requests/${acceptTarget.id}/accept`, {
        method: 'POST',
        body: JSON.stringify({
          approved_quantity: approvedQty,
          donor_response_notes: responseNotes,
        }),
      });
      setSuccessMsg(res.message);
      setAcceptTarget(null);
      await loadRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transaction failed.');
    } finally {
      setProcessing(false);
    }
  }

  async function handleReject(id: number) {
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiRequest<{ message: string }>(`/api/requests/${id}/reject`, {
        method: 'POST',
        body: JSON.stringify({ donor_response_notes: 'Declined by donor.' }),
      });
      setSuccessMsg(res.message);
      await loadRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reject request.');
    }
  }

  async function handleCancel(id: number) {
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiRequest<{ message: string }>(`/api/requests/${id}/cancel`, {
        method: 'POST',
      });
      setSuccessMsg(res.message);
      await loadRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel request.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#123D2B]">
            Donation Requests &amp; Atomic Allocation
          </h1>
          <p className="text-sm text-[#25352D]/75 mt-0.5">
            Accepting a request executes a MySQL row-locked transaction to deduct available inventory and create a redistribution record.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white border border-neutral-200 rounded-lg">
          {(['', 'PENDING', 'ACCEPTED', 'REJECTED', 'DELIVERED'] as const).map((st) => (
            <button
              key={st || 'ALL'}
              type="button"
              onClick={() => setFilterStatus(st)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                filterStatus === st
                  ? 'bg-[#123D2B] text-white'
                  : 'text-[#25352D]/75 hover:text-[#123D2B]'
              }`}
            >
              {st || 'All'}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 rounded-lg bg-[#DDF3E5] border border-[#168653]/30 text-sm text-[#123D2B] flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#168653] shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Transactional Accept Form */}
      {acceptTarget && (
        <form onSubmit={handleAcceptSubmit} className="bg-white rounded-xl border-2 border-[#168653] p-6 space-y-4">
          <h2 className="font-display font-semibold text-base text-[#123D2B]">
            Confirm Transactional Allocation for Request #{acceptTarget.id}
          </h2>
          <p className="text-xs text-[#25352D]/75">
            NGO: <span className="font-semibold">{acceptTarget.ngo_organization || acceptTarget.ngo_contact_name}</span> · Listing:{' '}
            <span className="font-semibold">{acceptTarget.listing_title}</span> · Available Now:{' '}
            <span className="font-mono font-semibold">{acceptTarget.available_quantity} {acceptTarget.unit}</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">
                Approved Quantity ({acceptTarget.unit}) *
              </label>
              <input
                type="number"
                step="0.01"
                min={0.01}
                max={Number(acceptTarget.available_quantity)}
                required
                value={approvedQty}
                onChange={(e) => setApprovedQty(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Donor Handover Notes</label>
              <input
                type="text"
                value={responseNotes}
                onChange={(e) => setResponseNotes(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAcceptTarget(null)}
              className="px-4 py-2 text-xs border border-neutral-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={processing}
              className="px-4 py-2 text-xs font-medium bg-[#168653] text-white rounded-lg hover:bg-[#123D2B] disabled:opacity-50"
            >
              {processing ? 'Committing MySQL Transaction...' : 'Confirm & Allocate Inventory'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 bg-neutral-100 rounded animate-pulse" />
            ))}
          </div>
        ) : requests.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#25352D]/70">
            No donation requests found for this view.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F7F8F3] text-xs text-[#25352D]/75 border-b border-neutral-200">
                <tr>
                  <th className="py-3 px-4 font-medium">Listing &amp; Category</th>
                  <th className="py-3 px-4 font-medium">Donor / NGO</th>
                  <th className="py-3 px-4 font-medium text-right">Requested</th>
                  <th className="py-3 px-4 font-medium text-right">Approved</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {requests.map((r) => (
                  <tr key={r.id} className="hover:bg-[#F7F8F3]/60">
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#123D2B]">{r.listing_title}</p>
                      <p className="text-xs text-[#25352D]/65">
                        {r.category_name} · {r.pickup_city}
                        {r.centre_name ? ` · Via ${r.centre_name}` : ''}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-xs">
                      <p className="font-medium text-[#123D2B]">
                        NGO: {r.ngo_organization || r.ngo_contact_name}
                      </p>
                      <p className="text-[#25352D]/70">
                        Donor: {r.donor_organization || r.donor_contact_name}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {r.requested_quantity} {r.unit}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {r.approved_quantity !== null ? `${r.approved_quantity} ${r.unit}` : '—'}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={r.request_status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {r.request_status === 'PENDING' && (user.role === 'DONOR' || user.role === 'ADMIN') && (
                          <>
                            <button
                              type="button"
                              onClick={() => openAcceptPanel(r)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[#168653] text-white rounded hover:bg-[#123D2B]"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Accept</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleReject(r.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-red-50 text-red-700 border border-red-200 rounded hover:bg-red-100"
                            >
                              <X className="w-3.5 h-3.5" />
                              <span>Reject</span>
                            </button>
                          </>
                        )}
                        {r.request_status === 'PENDING' && user.role === 'NGO' && (
                          <button
                            type="button"
                            onClick={() => handleCancel(r.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 rounded"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>Cancel</span>
                          </button>
                        )}
                        {r.request_status !== 'PENDING' && (
                          <span className="text-xs text-[#25352D]/60">
                            {r.responded_at ? new Date(r.responded_at).toLocaleDateString() : 'Closed'}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
