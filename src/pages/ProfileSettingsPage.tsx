import React, { useEffect, useState } from 'react';
import { Save, CheckCircle2, AlertCircle } from 'lucide-react';
import { apiRequest } from '../services/api';
import { UserSession } from '../types';

interface ProfileSettingsPageProps {
  user: UserSession;
  onUserUpdated: (updated: UserSession) => void;
}

export function ProfileSettingsPage({ user, onUserUpdated }: ProfileSettingsPageProps) {
  const [fullName, setFullName] = useState(user.full_name);
  const [phone, setPhone] = useState(user.phone || '');
  const [reminderDays, setReminderDays] = useState(user.reminder_interval_days || 3);

  // Donor / NGO profile fields
  const [orgName, setOrgName] = useState('');
  const [donorType, setDonorType] = useState('RESTAURANT');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [fssaiNo, setFssaiNo] = useState('');
  const [pickupWindow, setPickupWindow] = useState('');
  const [capacityKg, setCapacityKg] = useState(100);
  const [storageCap, setStorageCap] = useState('ALL');
  const [preferredCats, setPreferredCats] = useState('');
  const [regNumber, setRegNumber] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    apiRequest<{ user: UserSession; profile: Record<string, unknown> | null }>('/api/auth/me')
      .then((res) => {
        setFullName(res.user.full_name);
        setPhone(res.user.phone || '');
        setReminderDays(res.user.reminder_interval_days || 3);
        if (res.profile) {
          setOrgName(String(res.profile.organization_name || ''));
          setAddress(String(res.profile.address || ''));
          setCity(String(res.profile.city || ''));
          setStateName(String(res.profile.state || ''));
          setPinCode(String(res.profile.pin_code || ''));
          if (res.user.role === 'DONOR') {
            setDonorType(String(res.profile.donor_type || 'INDIVIDUAL'));
            setFssaiNo(String(res.profile.fssai_license_no || ''));
            setPickupWindow(String(res.profile.default_pickup_window || ''));
          } else if (res.user.role === 'NGO') {
            setRegNumber(String(res.profile.registration_number || ''));
            setCapacityKg(Number(res.profile.service_capacity_kg || 100));
            setStorageCap(String(res.profile.storage_capability || 'ALL'));
            setPreferredCats(String(res.profile.preferred_categories || ''));
          }
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load profile.'))
      .finally(() => setLoading(false));
  }, [user.id]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: fullName,
          phone,
          reminder_interval_days: reminderDays,
          organization_name: orgName,
          donor_type: donorType,
          address,
          city,
          state: stateName,
          pin_code: pinCode,
          fssai_license_no: fssaiNo,
          default_pickup_window: pickupWindow,
          service_capacity_kg: capacityKg,
          storage_capability: storageCap,
          preferred_categories: preferredCats,
        }),
      });
      setSuccessMsg(res.message);
      onUserUpdated({
        ...user,
        full_name: fullName,
        phone,
        reminder_interval_days: reminderDays,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="h-64 bg-white rounded-xl border border-neutral-200 animate-pulse" />;
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#123D2B]">
          Profile &amp; Reminder Settings
        </h1>
        <p className="text-sm text-[#25352D]/75 mt-0.5">
          Maintain your account details, organization address, and configurable expiry alert interval.
        </p>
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

      <form onSubmit={handleSave} className="bg-white rounded-xl border border-neutral-200 p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Email Address (Read-only)</label>
            <input
              type="email"
              disabled
              value={user.email}
              className="w-full px-3 py-2 text-sm border border-neutral-200 bg-[#F7F8F3] rounded-lg text-[#25352D]/70"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Phone Number</label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">
              Expiry Reminder Interval (1–30 Days)
            </label>
            <input
              type="number"
              min={1}
              max={30}
              value={reminderDays}
              onChange={(e) => setReminderDays(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
            />
          </div>
        </div>

        {user.role !== 'ADMIN' && (
          <div className="pt-4 border-t border-neutral-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Organization / Donor Name *</label>
              <input
                type="text"
                required
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
              />
            </div>

            {user.role === 'DONOR' ? (
              <div>
                <label className="block text-xs font-medium mb-1">Donor Type</label>
                <select
                  value={donorType}
                  onChange={(e) => setDonorType(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                >
                  <option value="INDIVIDUAL">Individual</option>
                  <option value="RESTAURANT">Restaurant</option>
                  <option value="GROCERY_STORE">Grocery Store</option>
                  <option value="CATERER">Caterer</option>
                  <option value="BAKERY">Bakery</option>
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium mb-1">NGO Registration Number</label>
                <input
                  type="text"
                  disabled
                  value={regNumber}
                  className="w-full px-3 py-2 text-sm border border-neutral-200 bg-[#F7F8F3] rounded-lg"
                />
              </div>
            )}

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Street Address *</label>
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

            <div className="grid grid-cols-2 gap-3">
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
            </div>

            {user.role === 'DONOR' ? (
              <>
                <div>
                  <label className="block text-xs font-medium mb-1">FSSAI License No.</label>
                  <input
                    type="text"
                    value={fssaiNo}
                    onChange={(e) => setFssaiNo(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Default Pickup Window</label>
                  <input
                    type="text"
                    value={pickupWindow}
                    onChange={(e) => setPickupWindow(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                  />
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-medium mb-1">Daily Capacity (kg)</label>
                  <input
                    type="number"
                    min={1}
                    value={capacityKg}
                    onChange={(e) => setCapacityKg(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Storage Capability</label>
                  <select
                    value={storageCap}
                    onChange={(e) => setStorageCap(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
                  >
                    <option value="ALL">All Storage Types</option>
                    <option value="AMBIENT">Ambient Only</option>
                    <option value="REFRIGERATED">Refrigerated</option>
                    <option value="FROZEN">Frozen</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium mb-1">Preferred Categories</label>
                  <input
                    type="text"
                    value={preferredCats}
                    onChange={(e) => setPreferredCats(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                  />
                </div>
              </>
            )}
          </div>
        )}

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#168653] text-white text-sm font-medium rounded-lg hover:bg-[#123D2B] disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
