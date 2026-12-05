import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LayoutDashboard, Users, FolderKanban, ScrollText, Loader2, AlertTriangle } from 'lucide-react';
import { getAdminStats } from '../services/api';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    getAdminStats()
      .then(setStats)
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <LayoutDashboard className="w-6 h-6 text-violet-600" />
          <span>Admin Dashboard</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          All counts are computed directly from live Supabase PostgreSQL records.
        </p>
      </div>

      {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{err}</div>}

      {stats && !stats.service_role_configured && (
        <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            <strong>Note:</strong> <code>SUPABASE_SERVICE_ROLE_KEY</code> is not set in <code>backend/.env</code>. Admin queries run using your Admin JWT via Supabase RLS, and creating brand-new doctor Auth accounts directly requires the service-role key (promoting existing registered users still works).
          </span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
          <span>Loading live database statistics...</span>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          <div className="rounded-xl p-4 bg-gradient-to-br from-violet-600 to-indigo-600 text-white">
            <span className="text-[11px] uppercase text-violet-100">Total Users</span>
            <div className="text-2xl font-bold mt-1">{stats?.total_users ?? 0}</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <span className="text-[11px] uppercase text-slate-400">Patients</span>
            <div className="text-2xl font-bold text-slate-900 mt-1">{stats?.total_patients ?? 0}</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <span className="text-[11px] uppercase text-slate-400">Doctors</span>
            <div className="text-2xl font-bold text-slate-900 mt-1">{stats?.total_doctors ?? 0}</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <span className="text-[11px] uppercase text-slate-400">Examinations</span>
            <div className="text-2xl font-bold text-slate-900 mt-1">{stats?.total_examinations ?? 0}</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <span className="text-[11px] uppercase text-slate-400">Pending Reviews</span>
            <div className="text-2xl font-bold text-amber-600 mt-1">{stats?.pending_doctor_reviews ?? 0}</div>
          </div>
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <span className="text-[11px] uppercase text-slate-400">Reports Generated</span>
            <div className="text-2xl font-bold text-slate-900 mt-1">{stats?.total_reports ?? 0}</div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link to="/admin/users" className="bg-white rounded-xl border border-slate-200 p-5 hover:border-violet-400 transition-colors space-y-2">
          <Users className="w-6 h-6 text-violet-600" />
          <h2 className="text-sm font-bold text-slate-900">User & Role Management</h2>
          <p className="text-xs text-slate-500">Search registered Supabase users, filter by role/status, and authorize Doctor accounts.</p>
        </Link>
        <Link to="/admin/examinations" className="bg-white rounded-xl border border-slate-200 p-5 hover:border-violet-400 transition-colors space-y-2">
          <FolderKanban className="w-6 h-6 text-violet-600" />
          <h2 className="text-sm font-bold text-slate-900">Examination Oversight</h2>
          <p className="text-xs text-slate-500">Inspect examination dates, IQA statuses, AI prediction states, and doctor review progress.</p>
        </Link>
        <Link to="/admin/audit-logs" className="bg-white rounded-xl border border-slate-200 p-5 hover:border-violet-400 transition-colors space-y-2">
          <ScrollText className="w-6 h-6 text-violet-600" />
          <h2 className="text-sm font-bold text-slate-900">Security Audit Logs</h2>
          <p className="text-xs text-slate-500">Inspect registration, image upload/deletion, prediction, review, and role-change audit trails.</p>
        </Link>
      </div>
    </div>
  );
}
