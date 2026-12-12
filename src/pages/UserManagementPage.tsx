import { useEffect, useState } from 'react';
import { Check, Search, ShieldCheck, UserX, UserCheck, X } from 'lucide-react';
import { apiRequest } from '../services/api';
import { StatusBadge } from '../components/StatusBadge';

interface ManagedUser {
  id: number;
  full_name: string;
  email: string;
  role: 'ADMIN' | 'DONOR' | 'NGO';
  phone: string | null;
  is_active: number;
  verification_status: 'PENDING' | 'APPROVED' | 'REJECTED';
  created_at: string;
  donor_org: string | null;
  donor_type: string | null;
  donor_city: string | null;
  ngo_org: string | null;
  registration_number: string | null;
  ngo_city: string | null;
}

export function UserManagementPage() {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [roleFilter, setRoleFilter] = useState('');
  const [verifyFilter, setVerifyFilter] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function loadUsers() {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (roleFilter) params.set('role', roleFilter);
      if (verifyFilter) params.set('verification_status', verifyFilter);
      if (searchQ.trim()) params.set('q', searchQ.trim());
      const res = await apiRequest<{ users: ManagedUser[] }>(`/api/admin/users?${params.toString()}`);
      setUsers(res.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load registered users.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, [roleFilter, verifyFilter]);

  async function updateUserStatus(
    id: number,
    payload: { verification_status?: string; is_active?: boolean }
  ) {
    setError(null);
    setMessage(null);
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/users/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setMessage(res.message);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update user status.');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#123D2B]">
          User &amp; NGO Verification Management
        </h1>
        <p className="text-sm text-[#25352D]/75 mt-0.5">
          Approve or reject NGO registrations, monitor Donor accounts, and manage platform access.
        </p>
      </div>

      {error && <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900">{error}</div>}
      {message && <div className="p-3.5 rounded-lg bg-[#DDF3E5] text-sm text-[#123D2B]">{message}</div>}

      <div className="bg-white rounded-xl border border-neutral-200 p-4 flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[200px] relative">
          <Search className="w-4 h-4 text-[#25352D]/50 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadUsers()}
            placeholder="Search by name, email, or organization..."
            className="w-full pl-9 pr-3 py-2 text-sm border border-neutral-300 rounded-lg"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
        >
          <option value="">All Roles</option>
          <option value="ADMIN">Admin</option>
          <option value="DONOR">Donor</option>
          <option value="NGO">NGO</option>
        </select>
        <select
          value={verifyFilter}
          onChange={(e) => setVerifyFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-neutral-300 rounded-lg bg-white"
        >
          <option value="">All Verification States</option>
          <option value="PENDING">Pending Verification</option>
          <option value="APPROVED">Approved</option>
          <option value="REJECTED">Rejected</option>
        </select>
        <button
          type="button"
          onClick={loadUsers}
          className="px-4 py-2 text-xs font-medium bg-[#123D2B] text-white rounded-lg"
        >
          Search
        </button>
      </div>

      <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 bg-neutral-100 rounded animate-pulse" />
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#25352D]/70">
            No users match the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F7F8F3] text-xs text-[#25352D]/75 border-b border-neutral-200">
                <tr>
                  <th className="py-3 px-4 font-medium">User &amp; Organization</th>
                  <th className="py-3 px-4 font-medium">Role</th>
                  <th className="py-3 px-4 font-medium">Verification</th>
                  <th className="py-3 px-4 font-medium">Account</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-[#F7F8F3]/60">
                    <td className="py-3 px-4">
                      <p className="font-medium text-[#123D2B]">{u.full_name}</p>
                      <p className="text-xs text-[#25352D]/70 font-mono">{u.email}</p>
                      {(u.donor_org || u.ngo_org) && (
                        <p className="text-xs text-[#25352D]/80 mt-0.5">
                          {u.ngo_org || u.donor_org}
                          {u.registration_number ? ` · Reg: ${u.registration_number}` : ''}
                          {u.donor_city || u.ngo_city ? ` · ${u.donor_city || u.ngo_city}` : ''}
                        </p>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-semibold text-[#123D2B]">
                      {u.role}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={u.verification_status} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge status={u.is_active ? 'ACTIVE' : 'INACTIVE'} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {u.role === 'NGO' && u.verification_status !== 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => updateUserStatus(u.id, { verification_status: 'APPROVED' })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[#168653] text-white rounded hover:bg-[#123D2B]"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Approve NGO</span>
                          </button>
                        )}
                        {u.role === 'NGO' && u.verification_status === 'PENDING' && (
                          <button
                            type="button"
                            onClick={() => updateUserStatus(u.id, { verification_status: 'REJECTED' })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-red-50 text-red-700 border border-red-200 rounded"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Reject</span>
                          </button>
                        )}
                        {u.role !== 'ADMIN' && (
                          <button
                            type="button"
                            onClick={() => updateUserStatus(u.id, { is_active: !u.is_active })}
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-neutral-300 rounded hover:bg-neutral-100"
                          >
                            {u.is_active ? (
                              <>
                                <UserX className="w-3.5 h-3.5 text-red-700" />
                                <span>Deactivate</span>
                              </>
                            ) : (
                              <>
                                <UserCheck className="w-3.5 h-3.5 text-[#168653]" />
                                <span>Activate</span>
                              </>
                            )}
                          </button>
                        )}
                        {u.role === 'ADMIN' && (
                          <span className="inline-flex items-center gap-1 text-xs text-[#25352D]/60">
                            <ShieldCheck className="w-3.5 h-3.5" /> Protected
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
