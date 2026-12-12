import React, { useEffect, useState } from 'react';
import { Building2, MapPin, Phone, Plus, Search, Snowflake, Pencil, Trash2 } from 'lucide-react';
import { apiRequest } from '../services/api';
import { DonationCentre, UserSession } from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface DonationCentresPageProps {
  user: UserSession;
}

export function DonationCentresPage({ user }: DonationCentresPageProps) {
  const [centres, setCentres] = useState<DonationCentre[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [cityFilter, setCityFilter] = useState('');
  const [pinFilter, setPinFilter] = useState('');
  const [coldOnly, setColdOnly] = useState(false);

  // Admin Create/Edit Centre Form
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [centreName, setCentreName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [operatingHours, setOperatingHours] = useState('08:00 AM - 08:00 PM');
  const [coldStorage, setColdStorage] = useState(true);
  const [capacityKg, setCapacityKg] = useState(500);
  const [saving, setSaving] = useState(false);

  async function loadCentres() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (cityFilter.trim()) params.set('city', cityFilter.trim());
      if (pinFilter.trim()) params.set('pin_code', pinFilter.trim());
      if (coldOnly) params.set('cold_storage', '1');
      const res = await apiRequest<{ centres: DonationCentre[] }>(`/api/centres?${params.toString()}`);
      setCentres(res.centres);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load donation centres.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCentres();
  }, [coldOnly]);

  function openCreate() {
    setEditingId(null);
    setCentreName('');
    setAddress('');
    setCity('');
    setStateName('');
    setPinCode('');
    setContactPerson('');
    setContactPhone('');
    setContactEmail('');
    setOperatingHours('08:00 AM - 08:00 PM');
    setColdStorage(true);
    setCapacityKg(500);
    setShowForm(true);
  }

  function openEdit(c: DonationCentre) {
    setEditingId(c.id);
    setCentreName(c.centre_name);
    setAddress(c.address);
    setCity(c.city);
    setStateName(c.state);
    setPinCode(c.pin_code);
    setContactPerson(c.contact_person);
    setContactPhone(c.contact_phone);
    setContactEmail(c.contact_email || '');
    setOperatingHours(c.operating_hours);
    setColdStorage(Boolean(c.cold_storage_available));
    setCapacityKg(Number(c.capacity_kg));
    setShowForm(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const payload = {
        centre_name: centreName,
        address,
        city,
        state: stateName,
        pin_code: pinCode,
        contact_person: contactPerson,
        contact_phone: contactPhone,
        contact_email: contactEmail || null,
        operating_hours: operatingHours,
        cold_storage_available: coldStorage,
        capacity_kg: capacityKg,
      };
      if (editingId) {
        await apiRequest(`/api/centres/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        setSuccessMsg('Donation centre updated.');
      } else {
        await apiRequest('/api/centres', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        setSuccessMsg('New donation centre registered.');
      }
      setShowForm(false);
      await loadCentres();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save centre.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(id: number) {
    try {
      await apiRequest(`/api/centres/${id}`, { method: 'DELETE' });
      setSuccessMsg('Donation centre updated.');
      await loadCentres();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update centre.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#123D2B]">
            Food Donation Centres
          </h1>
          <p className="text-sm text-[#25352D]/75 mt-0.5">
            Search verified community collection hubs by city or PIN code.
          </p>
        </div>

        {user.role === 'ADMIN' && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#168653] text-white text-sm font-medium rounded-lg hover:bg-[#123D2B]"
          >
            <Plus className="w-4 h-4" />
            <span>Register Donation Centre</span>
          </button>
        )}
      </div>

      {error && <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">{error}</div>}
      {successMsg && <div className="p-3.5 rounded-lg bg-[#DDF3E5] text-sm text-[#123D2B]">{successMsg}</div>}

      {/* City / PIN Search */}
      <div className="bg-white rounded-xl border border-neutral-200 p-4 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[180px] relative">
          <Search className="w-4 h-4 text-[#25352D]/50 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadCentres()}
            placeholder="Search by City (e.g. Bengaluru)..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-300 rounded-lg"
          />
        </div>
        <input
          type="text"
          value={pinFilter}
          onChange={(e) => setPinFilter(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && loadCentres()}
          placeholder="PIN Code (e.g. 560038)"
          className="w-44 px-3 py-2 text-sm border border-neutral-300 rounded-lg"
        />
        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#25352D] px-2 cursor-pointer">
          <input
            type="checkbox"
            checked={coldOnly}
            onChange={(e) => setColdOnly(e.target.checked)}
            className="accent-[#168653]"
          />
          <span>Cold Storage Only</span>
        </label>
        <button
          type="button"
          onClick={loadCentres}
          className="px-4 py-2 text-xs font-medium bg-[#123D2B] text-white rounded-lg hover:bg-[#168653]"
        >
          Search Centres
        </button>
      </div>

      {/* Admin Form */}
      {showForm && user.role === 'ADMIN' && (
        <form onSubmit={handleSave} className="bg-white rounded-xl border border-neutral-200 p-6 space-y-4">
          <h2 className="font-display font-semibold text-base text-[#123D2B]">
            {editingId ? 'Edit Donation Centre' : 'Register New Donation Centre'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Centre Name *</label>
              <input
                type="text"
                required
                value={centreName}
                onChange={(e) => setCentreName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Address *</label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">City *</label>
              <input
                type="text"
                required
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">State *</label>
              <input
                type="text"
                required
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">PIN Code *</label>
              <input
                type="text"
                required
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Contact Person *</label>
              <input
                type="text"
                required
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Contact Phone *</label>
              <input
                type="text"
                required
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Contact Email</label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Operating Hours</label>
              <input
                type="text"
                value={operatingHours}
                onChange={(e) => setOperatingHours(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Storage Capacity (kg)</label>
              <input
                type="number"
                min={10}
                value={capacityKg}
                onChange={(e) => setCapacityKg(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>
            <div className="flex items-center pt-5">
              <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={coldStorage}
                  onChange={(e) => setColdStorage(e.target.checked)}
                  className="accent-[#168653]"
                />
                <span>Cold-Chain Storage Available</span>
              </label>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-xs border border-neutral-300 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-xs font-medium bg-[#168653] text-white rounded-lg"
            >
              {saving ? 'Saving...' : 'Save Donation Centre'}
            </button>
          </div>
        </form>
      )}

      {/* Centres Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-44 bg-white rounded-xl border border-neutral-200 animate-pulse" />
          ))}
        </div>
      ) : centres.length === 0 ? (
        <div className="bg-white rounded-xl border border-neutral-200 p-10 text-center text-sm text-[#25352D]/70">
          No donation centres match this city or PIN code search.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {centres.map((c) => (
            <div key={c.id} className="bg-white rounded-xl border border-neutral-200 p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-[#168653] shrink-0" />
                    <h3 className="font-display font-semibold text-base text-[#123D2B]">
                      {c.centre_name}
                    </h3>
                  </div>
                  <StatusBadge status={c.is_active ? 'ACTIVE' : 'INACTIVE'} />
                </div>

                <p className="text-xs text-[#25352D]/80 flex items-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-[#168653] shrink-0 mt-0.5" />
                  <span>
                    {c.address}, {c.city}, {c.state} — <span className="font-mono font-semibold">{c.pin_code}</span>
                  </span>
                </p>

                <p className="text-xs text-[#25352D]/80 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-[#168653] shrink-0" />
                  <span>
                    {c.contact_person} · <span className="font-mono">{c.contact_phone}</span>
                  </span>
                </p>

                <div className="pt-1 flex flex-wrap items-center gap-3 text-xs text-[#25352D]/75">
                  <span>Hours: {c.operating_hours}</span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">Cap: {c.capacity_kg} kg</span>
                </div>

                {c.cold_storage_available === 1 && (
                  <p className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-800">
                    <Snowflake className="w-3.5 h-3.5" />
                    <span>Refrigerated / Cold-Chain Equipped</span>
                  </p>
                )}
              </div>

              <div className="pt-3 border-t border-neutral-100 flex items-center justify-between text-xs">
                <span className="font-mono text-[#25352D]/70 tabular-nums">
                  {Number(c.total_handovers || 0)} handovers ({Number(c.total_routed_quantity || 0)} units)
                </span>
                {user.role === 'ADMIN' && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(c)}
                      className="p-1.5 rounded hover:bg-neutral-100 text-[#123D2B]"
                      title="Edit centre"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {c.is_active === 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeactivate(c.id)}
                        className="p-1.5 rounded hover:bg-red-50 text-red-700"
                        title="Deactivate centre"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
