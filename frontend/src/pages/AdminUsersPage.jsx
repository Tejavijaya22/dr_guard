import React, { useEffect, useState, useCallback } from 'react';
import { Users, Search, UserPlus, Loader2, CheckCircle2 } from 'lucide-react';
import { getAdminUsers, updateAdminUser, provisionDoctor } from '../services/api';

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  // Doctor provisioning form
  const [docEmail, setDocEmail] = useState('');
  const [docName, setDocName] = useState('');
  const [docPassword, setDocPassword] = useState('');
  const [provisioning, setProvisioning] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getAdminUsers({ search, role: roleFilter, status: statusFilter });
      setUsers(res.users || []);
      setErr('');
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  }, [search, roleFilter, statusFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleUpdate = async (id, patch) => {
    setErr('');
    setMsg('');
    try {
      await updateAdminUser(id, patch);
      setMsg('User updated securely.');
      await loadUsers();
    } catch (e) {
      setErr(e.message);
    }
  };

  const handleProvisionDoctor = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setProvisioning(true);
    try {
      const res = await provisionDoctor({
        email: docEmail,
        full_name: docName,
        password: docPassword || undefined,
      });
      setMsg(`Doctor authorization succeeded (${res.mode}).`);
      setDocEmail('');
      setDocName('');
      setDocPassword('');
      await loadUsers();
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setProvisioning(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <Users className="w-6 h-6 text-violet-600" />
          <span>Admin User Management</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Real registered users retrieved from Supabase PostgreSQL. Passwords and tokens are never stored or displayed.
        </p>
      </div>

      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" /> {msg}
        </div>
      )}
      {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{err}</div>}

      {/* Authorize / Create Doctor Account */}
      <form onSubmit={handleProvisionDoctor} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
        <div className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-violet-600" />
          <span>Authorize or Create Doctor Account</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="email"
            required
            placeholder="Doctor email *"
            value={docEmail}
            onChange={(e) => setDocEmail(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs"
          />
          <input
            type="text"
            placeholder="Full name (optional)"
            value={docName}
            onChange={(e) => setDocName(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs"
          />
          <input
            type="password"
            placeholder="Password (only for brand-new account)"
            value={docPassword}
            onChange={(e) => setDocPassword(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 text-xs"
          />
          <button
            type="submit"
            disabled={provisioning}
            className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            {provisioning ? 'Authorizing...' : 'Authorize Doctor'}
          </button>
        </div>
      </form>

      {/* Search & Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by name or email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
        >
          <option value="all">All Roles</option>
          <option value="patient">Patient</option>
          <option value="doctor">Doctor</option>
          <option value="hospital">Hospital</option>
          <option value="admin">Admin</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-200 text-xs bg-white"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="pending">Pending</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
            <span>Loading registered users...</span>
          </div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">No users found.</div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="p-3.5 font-semibold">User ID & Name</th>
                <th className="p-3.5 font-semibold">Email</th>
                <th className="p-3.5 font-semibold">Role</th>
                <th className="p-3.5 font-semibold">Registered</th>
                <th className="p-3.5 font-semibold">Email Verified</th>
                <th className="p-3.5 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="p-3.5">
                    <div className="font-semibold text-slate-900">{u.full_name}</div>
                    <div className="text-[11px] font-mono text-slate-400">{u.id}</div>
                  </td>
                  <td className="p-3.5">{u.email}</td>
                  <td className="p-3.5">
                    <select
                      value={u.role}
                      onChange={(e) => handleUpdate(u.id, { role: e.target.value })}
                      className="px-2 py-1 rounded border border-slate-200 bg-white text-xs"
                    >
                      <option value="patient">patient</option>
                      <option value="doctor">doctor</option>
                      <option value="hospital">hospital</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="p-3.5">{new Date(u.created_at).toLocaleDateString()}</td>
                  <td className="p-3.5">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${u.email_verified ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                      {u.email_verified ? 'Verified' : 'Unverified'}
                    </span>
                  </td>
                  <td className="p-3.5">
                    <select
                      value={u.account_status}
                      onChange={(e) => handleUpdate(u.id, { account_status: e.target.value })}
                      className="px-2 py-1 rounded border border-slate-200 bg-white text-xs"
                    >
                      <option value="active">active</option>
                      <option value="pending">pending</option>
                      <option value="suspended">suspended</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
