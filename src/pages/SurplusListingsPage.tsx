import React, { useEffect, useState } from 'react';
import { Plus, Search, Sparkles, MapPin, CalendarClock, Trash2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../services/api';
import {
  DonationCentre,
  FoodCategory,
  FoodProduct,
  SurplusListing,
  UserSession,
} from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface SurplusListingsPageProps {
  user: UserSession;
  categories: FoodCategory[];
}

function getLocalDateTimeInput(offsetHours = 0): string {
  const d = new Date();
  d.setHours(d.getHours() + offsetHours);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function SurplusListingsPage({ user, categories }: SurplusListingsPageProps) {
  const [listings, setListings] = useState<SurplusListing[]>([]);
  const [eligibleProducts, setEligibleProducts] = useState<FoodProduct[]>([]);
  const [centres, setCentres] = useState<DonationCentre[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters
  const [searchQ, setSearchQ] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterCity, setFilterCity] = useState('');
  const [filterPin, setFilterPin] = useState('');
  const [smartMatchMode, setSmartMatchMode] = useState(false);
  const [matchingNote, setMatchingNote] = useState<string | null>(null);

  // Donor Create Listing Form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<number>(0);
  const [title, setTitle] = useState('');
  const [totalQty, setTotalQty] = useState<number>(10);
  const [pickupAddress, setPickupAddress] = useState('');
  const [pickupCity, setPickupCity] = useState('');
  const [pickupPin, setPickupPin] = useState('');
  const [availableFrom, setAvailableFrom] = useState(() => getLocalDateTimeInput(0));
  const [deadline, setDeadline] = useState(() => getLocalDateTimeInput(24));
  const [handlingNotes, setHandlingNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // NGO Request Modal State
  const [requestListing, setRequestListing] = useState<SurplusListing | null>(null);
  const [reqQuantity, setReqQuantity] = useState<number>(1);
  const [reqCentreId, setReqCentreId] = useState<string>('');
  const [reqNotes, setReqNotes] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);

  async function loadListings() {
    setLoading(true);
    setError(null);
    try {
      if (smartMatchMode && user.role === 'NGO') {
        const res = await apiRequest<{
          matches: SurplusListing[];
          matchingMethodology: string;
        }>('/api/surplus/smart-match');
        setListings(res.matches);
        setMatchingNote(res.matchingMethodology);
      } else {
        setMatchingNote(null);
        const params = new URLSearchParams();
        if (user.role === 'DONOR') params.set('mine', '1');
        if (searchQ.trim()) params.set('q', searchQ.trim());
        if (filterCategory) params.set('category_id', filterCategory);
        if (filterCity.trim()) params.set('city', filterCity.trim());
        if (filterPin.trim()) params.set('pin_code', filterPin.trim());
        const res = await apiRequest<{ listings: SurplusListing[] }>(
          `/api/surplus?${params.toString()}`
        );
        setListings(res.listings);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load surplus listings.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadListings();
  }, [smartMatchMode, filterCategory]);

  useEffect(() => {
    if (user.role === 'DONOR' || user.role === 'ADMIN') {
      apiRequest<{ products: FoodProduct[] }>('/api/products')
        .then((res) => {
          const valid = res.products.filter(
            (p) => p.expiry_status !== 'EXPIRED' && Number(p.quantity) > 0 && !p.is_wasted
          );
          setEligibleProducts(valid);
          if (valid.length > 0) {
            setSelectedProductId(valid[0].id);
            setTotalQty(Number(valid[0].quantity));
          }
        })
        .catch(() => undefined);
    }
    if (user.role === 'NGO') {
      apiRequest<{ centres: DonationCentre[] }>('/api/centres')
        .then((res) => setCentres(res.centres))
        .catch(() => undefined);
    }
  }, [user.role]);

  async function handlePublishListing(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await apiRequest('/api/surplus', {
        method: 'POST',
        body: JSON.stringify({
          product_id: selectedProductId,
          title,
          total_quantity: totalQty,
          pickup_address: pickupAddress,
          pickup_city: pickupCity,
          pickup_pin_code: pickupPin,
          available_from: availableFrom,
          collection_deadline: deadline,
          handling_notes: handlingNotes,
        }),
      });
      setSuccessMsg('Surplus food listing published to MySQL.');
      setTitle('');
      setHandlingNotes('');
      setAvailableFrom(getLocalDateTimeInput(0));
      setDeadline(getLocalDateTimeInput(24));
      setShowCreateForm(false);
      await loadListings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish surplus listing.');
    } finally {
      setSaving(false);
    }
  }

  async function handleCancelListing(id: number) {
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiRequest<{ message: string }>(`/api/surplus/${id}`, {
        method: 'DELETE',
      });
      setSuccessMsg(res.message);
      await loadListings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel listing.');
    }
  }

  function openRequestModal(item: SurplusListing) {
    setRequestListing(item);
    setReqQuantity(Math.min(10, Number(item.available_quantity)));
    setReqCentreId('');
    setReqNotes('');
    setError(null);
  }

  async function handleSubmitRequest(e: React.FormEvent) {
    e.preventDefault();
    if (!requestListing) return;
    setSubmittingReq(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const listingId = requestListing.listing_id || requestListing.id;
      await apiRequest('/api/requests', {
        method: 'POST',
        body: JSON.stringify({
          listing_id: listingId,
          requested_quantity: reqQuantity,
          donation_centre_id: reqCentreId ? Number(reqCentreId) : null,
          ngo_notes: reqNotes,
        }),
      });
      setSuccessMsg(`Donation request submitted for "${requestListing.title}".`);
      setRequestListing(null);
      await loadListings();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit request.');
    } finally {
      setSubmittingReq(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#123D2B]">
            {user.role === 'DONOR' ? 'My Surplus Food Listings' : 'Available Surplus Food Catalog'}
          </h1>
          <p className="text-sm text-[#25352D]/75 mt-0.5">
            {user.role === 'NGO'
              ? 'Search verified non-expired surplus food or use transparent rule-based SQL matching.'
              : 'Publish non-expired inventory for NGO pickup with collection deadlines and handling notes.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {user.role === 'NGO' && (
            <button
              type="button"
              onClick={() => setSmartMatchMode((prev) => !prev)}
              className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg border transition-colors ${
                smartMatchMode
                  ? 'bg-[#123D2B] text-white border-[#123D2B]'
                  : 'bg-white text-[#123D2B] border-neutral-300 hover:bg-[#DDF3E5]/50'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>{smartMatchMode ? 'Smart SQL Match: ON' : 'Smart Rule-Based Match'}</span>
            </button>
          )}

          {user.role !== 'NGO' && (
            <button
              type="button"
              onClick={() => setShowCreateForm((prev) => !prev)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#168653] text-white text-sm font-medium rounded-lg hover:bg-[#123D2B] transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Publish Surplus Food</span>
            </button>
          )}
        </div>
      </div>

      {matchingNote && (
        <div className="p-3.5 rounded-lg bg-[#DDF3E5]/70 border border-[#168653]/30 text-xs text-[#123D2B]">
          <span className="font-semibold">Rule-Based SQL Ranking Active:</span> {matchingNote}
        </div>
      )}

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

      {/* Create Surplus Listing Form */}
      {showCreateForm && user.role !== 'NGO' && (
        <form onSubmit={handlePublishListing} className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
          <h2 className="font-display font-semibold text-base text-[#123D2B]">
            Create Surplus Food Listing
          </h2>
          {eligibleProducts.length === 0 ? (
            <p className="text-sm text-amber-800 bg-amber-50 p-3 rounded-lg">
              No eligible non-expired products with quantity &gt; 0 found in inventory. Add a valid food product first.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Inventory Product (Non-Expired Only) *</label>
                <select
                  value={selectedProductId}
                  onChange={(e) => {
                    const pid = Number(e.target.value);
                    setSelectedProductId(pid);
                    const found = eligibleProducts.find((p) => p.id === pid);
                    if (found) setTotalQty(Number(found.quantity));
                  }}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  {eligibleProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.product_name} ({p.quantity} {p.unit} · Exp {String(p.expiry_date).slice(0, 10)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Listing Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Evening Surplus Sourdough & Produce"
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Surplus Quantity *</label>
                <input
                  type="number"
                  step="0.01"
                  min={0.01}
                  required
                  value={totalQty}
                  onChange={(e) => setTotalQty(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Pickup Address *</label>
                <input
                  type="text"
                  required
                  value={pickupAddress}
                  onChange={(e) => setPickupAddress(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Pickup City *</label>
                <input
                  type="text"
                  required
                  value={pickupCity}
                  onChange={(e) => setPickupCity(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Pickup PIN Code *</label>
                <input
                  type="text"
                  required
                  value={pickupPin}
                  onChange={(e) => setPickupPin(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Available From *</label>
                <input
                  type="datetime-local"
                  required
                  value={availableFrom}
                  onChange={(e) => setAvailableFrom(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Collection Deadline *</label>
                <input
                  type="datetime-local"
                  required
                  value={deadline}
                  onChange={(e) => setDeadline(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1">Handling / Pickup Notes</label>
                <input
                  type="text"
                  value={handlingNotes}
                  onChange={(e) => setHandlingNotes(e.target.value)}
                  placeholder="Loading dock instructions or container needs"
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                />
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="px-4 py-2 text-xs font-medium border border-neutral-300 rounded-lg"
            >
              Cancel
            </button>
            {eligibleProducts.length > 0 && (
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-medium bg-[#168653] text-white rounded-lg hover:bg-[#123D2B] disabled:opacity-50"
              >
                {saving ? 'Publishing...' : 'Publish Listing'}
              </button>
            )}
          </div>
        </form>
      )}

      {/* Search Filters */}
      {!smartMatchMode && (
        <div className="bg-white rounded-xl border border-neutral-200 p-4 flex flex-wrap items-center gap-3">
          <div className="flex-1 min-w-[180px] relative">
            <Search className="w-4 h-4 text-[#25352D]/50 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && loadListings()}
              placeholder="Search food title, product, or donor..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-300 rounded-lg"
            />
          </div>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={filterCity}
            onChange={(e) => setFilterCity(e.target.value)}
            placeholder="Filter City"
            className="w-36 px-3 py-2 text-sm border border-neutral-300 rounded-lg"
          />
          <input
            type="text"
            value={filterPin}
            onChange={(e) => setFilterPin(e.target.value)}
            placeholder="PIN Code"
            className="w-28 px-3 py-2 text-sm border border-neutral-300 rounded-lg"
          />
          <button
            type="button"
            onClick={loadListings}
            className="px-4 py-2 text-xs font-medium bg-[#123D2B] text-white rounded-lg hover:bg-[#168653]"
          >
            Filter
          </button>
        </div>
      )}

      {/* NGO Request Modal */}
      {requestListing && (
        <form onSubmit={handleSubmitRequest} className="bg-white rounded-xl border-2 border-[#168653] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-semibold text-base text-[#123D2B]">
              Request Surplus Allocation: {requestListing.title}
            </h2>
            <button
              type="button"
              onClick={() => setRequestListing(null)}
              className="text-xs text-[#25352D]/70 hover:text-[#123D2B]"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">
                Required Quantity (max {requestListing.available_quantity} {requestListing.unit}) *
              </label>
              <input
                type="number"
                step="0.01"
                min={0.01}
                max={Number(requestListing.available_quantity)}
                required
                value={reqQuantity}
                onChange={(e) => setReqQuantity(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Preferred Donation Centre (Optional)</label>
              <select
                value={reqCentreId}
                onChange={(e) => setReqCentreId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
              >
                <option value="">Direct Donor Pickup</option>
                {centres.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.centre_name} ({c.city} - {c.pin_code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Pickup / Cold-Chain Notes</label>
              <input
                type="text"
                value={reqNotes}
                onChange={(e) => setReqNotes(e.target.value)}
                placeholder="Vehicle ETA or insulated boxes ready"
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRequestListing(null)}
              className="px-4 py-2 text-xs border border-neutral-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submittingReq}
              className="px-4 py-2 text-xs font-medium bg-[#168653] text-white rounded-lg hover:bg-[#123D2B] disabled:opacity-50"
            >
              {submittingReq ? 'Submitting Request...' : 'Submit Donation Request'}
            </button>
          </div>
        </form>
      )}

      {/* Listings Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 bg-white rounded-xl border border-neutral-200 animate-pulse" />
          ))}
        </div>
      ) : listings.length === 0 ? (
        <div className="bg-white rounded-xl border border-neutral-200 p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-[#123D2B]">No surplus listings found.</p>
          <p className="text-xs text-[#25352D]/70">
            {user.role === 'NGO'
              ? 'No active non-expired surplus listings match your filters right now.'
              : 'Publish surplus food from your non-expired inventory to connect with verified NGOs.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {listings.map((item) => {
            const lid = item.listing_id || item.id;
            return (
              <div
                key={lid}
                className="bg-white rounded-xl border border-neutral-200 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display font-semibold text-base text-[#123D2B]">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#25352D]/70 mt-0.5">
                        {item.category_name} · {item.donor_organization || item.donor_name} · {item.storage_condition}
                      </p>
                    </div>
                    <StatusBadge status={item.listing_status} />
                  </div>

                  {item.total_match_score !== undefined && (
                    <div className="bg-[#F7F8F3] rounded-lg p-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-[#123D2B]">
                        SQL Match Score: <span className="font-mono">{item.total_match_score}/100</span>
                      </span>
                      <span className="font-mono text-[11px] text-[#25352D]/75">
                        Urgency {item.urgency_score} · Location {item.location_score} · Fit {item.category_storage_score} · Cap {item.capacity_score}
                      </span>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 text-xs pt-1">
                    <div>
                      <span className="text-[#25352D]/65">Available / Total</span>
                      <p className="font-mono font-semibold text-[#168653] tabular-nums">
                        {item.available_quantity} / {item.total_quantity} {item.unit}
                      </p>
                    </div>
                    <div>
                      <span className="text-[#25352D]/65">Product Expiry</span>
                      <p className="font-mono font-medium text-[#123D2B] tabular-nums">
                        {String(item.expiry_date).slice(0, 10)} ({item.days_until_expiry}d left)
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1 text-xs text-[#25352D]/80">
                    <p className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#168653] shrink-0" />
                      <span>
                        {item.pickup_address}, {item.pickup_city} ({item.pickup_pin_code})
                      </span>
                    </p>
                    <p className="flex items-center gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5 text-[#168653] shrink-0" />
                      <span>
                        Deadline: {new Date(item.collection_deadline).toLocaleString()}
                      </span>
                    </p>
                    {item.allergen_info && (
                      <p className="text-[11px] text-[#25352D]/70">
                        Allergens: {item.allergen_info}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-neutral-100 flex items-center justify-between gap-2">
                  <StatusBadge status={item.expiry_status} />

                  {user.role === 'NGO' ? (
                    <button
                      type="button"
                      disabled={user.verification_status !== 'APPROVED'}
                      onClick={() => openRequestModal(item)}
                      className="px-3.5 py-1.5 text-xs font-medium bg-[#168653] text-white rounded-lg hover:bg-[#123D2B] disabled:opacity-50"
                    >
                      {user.verification_status === 'APPROVED'
                        ? 'Request Allocation'
                        : 'Pending Admin Verification'}
                    </button>
                  ) : (
                    ['AVAILABLE', 'PARTIALLY_ALLOCATED'].includes(item.listing_status) && (
                      <button
                        type="button"
                        onClick={() => handleCancelListing(lid)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Cancel Listing</span>
                      </button>
                    )
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
