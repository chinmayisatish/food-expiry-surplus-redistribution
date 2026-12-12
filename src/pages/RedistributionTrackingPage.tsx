import { useEffect, useState } from 'react';
import { Truck, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiRequest } from '../services/api';
import { RedistributionRecord, RedistributionStage } from '../types';
import { StatusBadge } from '../components/StatusBadge';

const NEXT_STAGE_MAP: Record<RedistributionStage, RedistributionStage[]> = {
  ACCEPTED: ['SCHEDULED', 'COLLECTED'],
  SCHEDULED: ['COLLECTED'],
  COLLECTED: ['IN_TRANSIT', 'DELIVERED'],
  IN_TRANSIT: ['DELIVERED'],
  DELIVERED: [],
};

export function RedistributionTrackingPage() {
  const [records, setRecords] = useState<RedistributionRecord[]>([]);
  const [filterMode, setFilterMode] = useState<'ALL' | 'PENDING' | 'COMPLETED'>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [editingRecord, setEditingRecord] = useState<RedistributionRecord | null>(null);
  const [nextStage, setNextStage] = useState<RedistributionStage>('SCHEDULED');
  const [notes, setNotes] = useState('');
  const [updating, setUpdating] = useState(false);

  async function loadRecords() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ redistributions: RedistributionRecord[] }>('/api/redistributions');
      setRecords(res.redistributions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load redistribution records.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRecords();
  }, []);

  function openStageUpdate(rec: RedistributionRecord) {
    const allowed = NEXT_STAGE_MAP[rec.current_stage] || [];
    if (allowed.length === 0) return;
    setEditingRecord(rec);
    setNextStage(allowed[0]);
    setNotes('');
    setError(null);
  }

  async function handleStageUpdate(e: React.FormEvent) {
    e.preventDefault();
    if (!editingRecord) return;
    setUpdating(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiRequest<{ message: string }>(
        `/api/redistributions/${editingRecord.id}/stage`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            next_stage: nextStage,
            handover_notes: notes || undefined,
          }),
        }
      );
      setSuccessMsg(res.message);
      setEditingRecord(null);
      await loadRecords();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Stage update failed.');
    } finally {
      setUpdating(false);
    }
  }

  const filtered = records.filter((r) => {
    if (filterMode === 'COMPLETED') return r.current_stage === 'DELIVERED';
    if (filterMode === 'PENDING') return r.current_stage !== 'DELIVERED';
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#123D2B]">
            Redistribution &amp; Delivery Tracking
          </h1>
          <p className="text-sm text-[#25352D]/75 mt-0.5">
            Track accepted allocations through Scheduled, Collected, In Transit, and Delivered stages.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-white border border-neutral-200 rounded-lg">
          {(['ALL', 'PENDING', 'COMPLETED'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setFilterMode(m)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                filterMode === m
                  ? 'bg-[#123D2B] text-white'
                  : 'text-[#25352D]/75 hover:text-[#123D2B]'
              }`}
            >
              {m === 'ALL' ? 'All Records' : m === 'PENDING' ? 'In Progress' : 'Completed'}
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

      {editingRecord && (
        <form onSubmit={handleStageUpdate} className="bg-white rounded-xl border-2 border-[#168653] p-6 space-y-4">
          <h2 className="font-display font-semibold text-base text-[#123D2B]">
            Update Stage for Redistribution #{editingRecord.id} ({editingRecord.listing_title})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Next Stage *</label>
              <select
                value={nextStage}
                onChange={(e) => setNextStage(e.target.value as RedistributionStage)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
              >
                {(NEXT_STAGE_MAP[editingRecord.current_stage] || []).map((st) => (
                  <option key={st} value={st}>
                    {st.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Handover / Delivery Notes</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Verified weight & cold-chain handover"
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingRecord(null)}
              className="px-4 py-2 text-xs border border-neutral-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={updating}
              className="px-4 py-2 text-xs font-medium bg-[#168653] text-white rounded-lg"
            >
              {updating ? 'Updating...' : 'Save Stage Transition'}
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
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#25352D]/70">
            No redistribution records found.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F7F8F3] text-xs text-[#25352D]/75 border-b border-neutral-200">
                <tr>
                  <th className="py-3 px-4 font-medium">Allocation &amp; Food</th>
                  <th className="py-3 px-4 font-medium">Donor → NGO</th>
                  <th className="py-3 px-4 font-medium text-right">Quantity</th>
                  <th className="py-3 px-4 font-medium">Stage</th>
                  <th className="py-3 px-4 font-medium">Timestamps</th>
                  <th className="py-3 px-4 font-medium text-right">Advance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filtered.map((rec) => {
                  const canAdvance = (NEXT_STAGE_MAP[rec.current_stage] || []).length > 0;
                  return (
                    <tr key={rec.id} className="hover:bg-[#F7F8F3]/60">
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#123D2B]">
                          #{rec.id} · {rec.product_name}
                        </p>
                        <p className="text-xs text-[#25352D]/65">
                          {rec.category_name}
                          {rec.centre_name ? ` · Centre: ${rec.centre_name}` : ''}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs">
                        <p>{rec.donor_organization || rec.donor_name}</p>
                        <p className="text-[#168653] font-medium">
                          → {rec.ngo_organization || rec.ngo_name}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                        {rec.allocated_quantity} {rec.unit}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={rec.current_stage} />
                      </td>
                      <td className="py-3 px-4 text-xs font-mono text-[#25352D]/70 tabular-nums">
                        <p>Created: {new Date(rec.created_at).toLocaleDateString()}</p>
                        {rec.delivered_at && (
                          <p className="text-[#168653]">
                            Delivered: {new Date(rec.delivered_at).toLocaleDateString()}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        {canAdvance ? (
                          <button
                            type="button"
                            onClick={() => openStageUpdate(rec)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#123D2B] text-white rounded-lg hover:bg-[#168653]"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>Update</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        ) : (
                          <span className="text-xs text-[#168653] font-medium">Completed</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
