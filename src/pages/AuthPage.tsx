import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, ShieldCheck, UserPlus, AlertCircle, CheckCircle2 } from 'lucide-react';
import { apiRequest, setAuthToken } from '../services/api';
import { AppView, DatabaseHealth, UserSession } from '../types';
import { RePlateLogo } from '../components/RePlateLogo';

interface AuthPageProps {
  mode: 'login' | 'register';
  health: DatabaseHealth | null;
  onNavigate: (view: AppView) => void;
  onAuthenticated: (user: UserSession) => void;
}

export function AuthPage({ mode, health, onNavigate, onAuthenticated }: AuthPageProps) {
  const [activeTab, setActiveTab] = useState<'login' | 'register' | 'admin-setup'>(mode);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [requiresPasscode, setRequiresPasscode] = useState(false);

  // Login state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Registration state (Donor or NGO only)
  const [regRole, setRegRole] = useState<'DONOR' | 'NGO'>('DONOR');
  const [fullName, setFullName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [reminderDays, setReminderDays] = useState(3);
  const [orgName, setOrgName] = useState('');
  const [donorType, setDonorType] = useState('RESTAURANT');
  const [regNumber, setRegNumber] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [fssaiNo, setFssaiNo] = useState('');
  const [pickupWindow, setPickupWindow] = useState('09:00 AM - 06:00 PM');
  const [capacityKg, setCapacityKg] = useState(150);
  const [storageCap, setStorageCap] = useState('ALL');
  const [preferredCats, setPreferredCats] = useState('Fresh Produce & Vegetables,Bakery & Artisan Breads');

  // First-run Admin bootstrap state
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminPasscode, setAdminPasscode] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(mode);
    setError(null);
    setSuccessMsg(null);
  }, [mode]);

  useEffect(() => {
    if (health?.connected && health?.schemaReady) {
      apiRequest<{ needsAdminSetup: boolean; requiresEnvPasscode: boolean }>('/api/auth/bootstrap-status')
        .then((res) => {
          setNeedsAdminSetup(res.needsAdminSetup);
          setRequiresPasscode(res.requiresEnvPasscode);
        })
        .catch(() => undefined);
    }
  }, [health]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: UserSession }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      setAuthToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: UserSession; message: string }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: JSON.stringify({
            full_name: fullName,
            email: regEmail,
            password: regPassword,
            role: regRole,
            phone,
            reminder_interval_days: reminderDays,
            organization_name: orgName,
            donor_type: donorType,
            registration_number: regNumber,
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
        }
      );
      setAuthToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAdminBootstrap(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = await apiRequest<{ token: string; user: UserSession; message: string }>(
        '/api/auth/bootstrap-admin',
        {
          method: 'POST',
          body: JSON.stringify({
            full_name: adminName,
            email: adminEmail,
            password: adminPassword,
            phone: adminPhone,
            passcode: adminPasscode,
          }),
        }
      );
      setAuthToken(data.token);
      setSuccessMsg(data.message);
      onAuthenticated(data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin setup failed.');
    } finally {
      setLoading(false);
    }
  }

  function fillDemoCredentials(email: string) {
    setActiveTab('login');
    setLoginEmail(email);
    setLoginPassword('DemoUser@2026');
    setError(null);
  }

  const dbBlocked = !health?.connected || !health?.schemaReady;

  return (
    <div className="min-h-screen bg-[#F7F8F3] flex flex-col">
      <header className="bg-white border-b border-neutral-200 px-4 sm:px-6 h-16 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onNavigate('landing')}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#123D2B] hover:text-[#168653]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Overview</span>
        </button>

        <div className="flex items-center gap-3">
          <RePlateLogo variant="compact" theme="light" />
          <span className="hidden sm:inline text-xs text-[#168653] font-medium">
            Rescue Food. Redistribute Hope.
          </span>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white rounded-xl border border-neutral-200 p-6 sm:p-8">
          {/* Segmented Mode Tabs */}
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F7F8F3] rounded-lg mb-6">
            <button
              type="button"
              onClick={() => {
                setActiveTab('login');
                setError(null);
              }}
              className={`flex-1 min-w-[120px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'login'
                  ? 'bg-white text-[#123D2B] shadow-sm'
                  : 'text-[#25352D]/70 hover:text-[#123D2B]'
              }`}
            >
              <KeyRound className="w-4 h-4" />
              <span>Sign In</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('register');
                setError(null);
              }}
              className={`flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                activeTab === 'register'
                  ? 'bg-white text-[#123D2B] shadow-sm'
                  : 'text-[#25352D]/70 hover:text-[#123D2B]'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>Register Donor / NGO</span>
            </button>
            {needsAdminSetup && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('admin-setup');
                  setError(null);
                }}
                className={`flex-1 min-w-[150px] inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-md transition-colors ${
                  activeTab === 'admin-setup'
                    ? 'bg-white text-[#123D2B] shadow-sm'
                    : 'text-amber-800 hover:text-[#123D2B]'
                }`}
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Claim First Admin</span>
              </button>
            )}
          </div>

          {dbBlocked && (
            <div className="mb-6 p-4 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-950 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">MySQL Database Not Ready</p>
                <p className="text-xs mt-1 text-amber-900">
                  Authentication queries run directly against MySQL 8.0. Configure your database connection variables and execute <code className="font-mono">database/schema.sql</code> first.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="mb-5 p-3.5 rounded-lg bg-[#DDF3E5] border border-[#168653]/30 text-sm text-[#123D2B] flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#168653] shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {activeTab === 'login' && (
            <form onSubmit={handleLogin} className="space-y-5">
              <div>
                <h1 className="font-display text-xl font-bold text-[#123D2B]">
                  Sign In to RePlate
                </h1>
                <p className="text-sm text-[#25352D]/75 mt-1">
                  Enter your registered email and password. Permissions are verified on the server for Admin, Donor, or NGO access.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#25352D] mb-1.5">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="name@organization.org"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#168653]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#25352D] mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter password"
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-neutral-300 rounded-lg focus:outline-none focus:border-[#168653]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || dbBlocked}
                className="w-full py-2.5 px-4 bg-[#168653] text-white text-sm font-medium rounded-lg hover:bg-[#123D2B] disabled:opacity-50 transition-colors"
              >
                {loading ? 'Verifying Credentials...' : 'Sign In'}
              </button>

              <div className="pt-4 border-t border-neutral-100 space-y-2.5">
                <p className="text-xs font-medium text-[#25352D]/75">
                  Demonstration Seed Accounts (available after running <code className="font-mono">database/seed_demo.sql</code>):
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => fillDemoCredentials('donor.grocery@demo.local')}
                    className="px-3 py-1.5 text-xs bg-[#F7F8F3] border border-neutral-200 rounded hover:bg-[#DDF3E5]/50 text-[#123D2B]"
                  >
                    Fill Demo Donor (Grocery)
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemoCredentials('donor.bakery@demo.local')}
                    className="px-3 py-1.5 text-xs bg-[#F7F8F3] border border-neutral-200 rounded hover:bg-[#DDF3E5]/50 text-[#123D2B]"
                  >
                    Fill Demo Donor (Bakery)
                  </button>
                  <button
                    type="button"
                    onClick={() => fillDemoCredentials('ngo.asha@demo.local')}
                    className="px-3 py-1.5 text-xs bg-[#F7F8F3] border border-neutral-200 rounded hover:bg-[#DDF3E5]/50 text-[#123D2B]"
                  >
                    Fill Demo Verified NGO
                  </button>
                </div>
              </div>
            </form>
          )}

          {activeTab === 'register' && (
            <form onSubmit={handleRegister} className="space-y-5">
              <div>
                <h1 className="font-display text-xl font-bold text-[#123D2B]">
                  Register on RePlate as a Donor or NGO
                </h1>
                <p className="text-sm text-[#25352D]/75 mt-1">
                  Public registration supports Donor and NGO roles only. NGO registrations undergo Admin verification before requesting food.
                </p>
              </div>

              <div className="flex gap-2 p-1 bg-[#F7F8F3] rounded-lg">
                <button
                  type="button"
                  onClick={() => setRegRole('DONOR')}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                    regRole === 'DONOR' ? 'bg-[#123D2B] text-white' : 'text-[#25352D]/75'
                  }`}
                >
                  Food Donor (Individual / Restaurant / Store)
                </button>
                <button
                  type="button"
                  onClick={() => setRegRole('NGO')}
                  className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                    regRole === 'NGO' ? 'bg-[#123D2B] text-white' : 'text-[#25352D]/75'
                  }`}
                >
                  NGO / Community Redistribution Partner
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Contact Full Name *</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Password (min 8 chars) *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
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
                    {regRole === 'DONOR' ? 'Business / Household Name *' : 'NGO Organization Name *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                  />
                </div>

                {regRole === 'DONOR' ? (
                  <div>
                    <label className="block text-xs font-medium mb-1">Donor Category *</label>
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
                    <label className="block text-xs font-medium mb-1">NGO Registration Number *</label>
                    <input
                      type="text"
                      required
                      value={regNumber}
                      onChange={(e) => setRegNumber(e.target.value)}
                      placeholder="e.g. NGO-2026-KA-019"
                      className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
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

                {regRole === 'DONOR' ? (
                  <>
                    <div>
                      <label className="block text-xs font-medium mb-1">FSSAI / Food License (Optional)</label>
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
                      <label className="block text-xs font-medium mb-1">Daily Capacity (kg) *</label>
                      <input
                        type="number"
                        min={1}
                        required
                        value={capacityKg}
                        onChange={(e) => setCapacityKg(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Storage Capability *</label>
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
                      <label className="block text-xs font-medium mb-1">Preferred Food Categories (comma-separated)</label>
                      <input
                        type="text"
                        value={preferredCats}
                        onChange={(e) => setPreferredCats(e.target.value)}
                        className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-xs font-medium mb-1">Expiry Reminder Window (Days)</label>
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

              <button
                type="submit"
                disabled={loading || dbBlocked}
                className="w-full py-2.5 px-4 bg-[#168653] text-white text-sm font-medium rounded-lg hover:bg-[#123D2B] disabled:opacity-50 transition-colors"
              >
                {loading ? 'Saving Record to MySQL...' : `Create ${regRole} Account`}
              </button>
            </form>
          )}

          {activeTab === 'admin-setup' && needsAdminSetup && (
            <form onSubmit={handleAdminBootstrap} className="space-y-5">
              <div>
                <h1 className="font-display text-xl font-bold text-[#123D2B]">
                  First-Run Administrator Setup
                </h1>
                <p className="text-sm text-[#25352D]/75 mt-1">
                  No administrator account exists in the database yet. Claim the primary Admin role now; this setup route automatically locks after creation.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Admin Full Name *</label>
                  <input
                    type="text"
                    required
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Admin Email *</label>
                  <input
                    type="email"
                    required
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Password (min 8 chars) *</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Phone</label>
                  <input
                    type="text"
                    value={adminPhone}
                    onChange={(e) => setAdminPhone(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                  />
                </div>
                {requiresPasscode && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium mb-1">
                      Bootstrap Passcode (from ADMIN_BOOTSTRAP_PASSCODE) *
                    </label>
                    <input
                      type="password"
                      required
                      value={adminPasscode}
                      onChange={(e) => setAdminPasscode(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-lg"
                    />
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={loading || dbBlocked}
                className="w-full py-2.5 px-4 bg-[#123D2B] text-white text-sm font-medium rounded-lg hover:bg-[#168653] disabled:opacity-50 transition-colors"
              >
                {loading ? 'Provisioning Admin Account...' : 'Create Primary Administrator'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
