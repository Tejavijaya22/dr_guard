import React, { useEffect, useState } from 'react';
import { ScrollText, Loader2 } from 'lucide-react';
import { getAdminAuditLogs } from '../services/api';

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    getAdminAuditLogs()
      .then((res) => setLogs(res.logs || []))
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <ScrollText className="w-6 h-6 text-violet-600" />
          <span>Security & Activity Audit Logs</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Tracks key workflow and security events. Passwords, JWTs, and sensitive credentials are never logged.
        </p>
      </div>

      {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{err}</div>}

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
            <span>Loading audit logs...</span>
          </div>
        ) : logs.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">No audit events recorded yet.</div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="p-3.5 font-semibold">Timestamp</th>
                <th className="p-3.5 font-semibold">Action</th>
                <th className="p-3.5 font-semibold">User ID</th>
                <th className="p-3.5 font-semibold">Record ID</th>
                <th className="p-3.5 font-semibold">Outcome</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="p-3.5 whitespace-nowrap">{new Date(l.created_at).toLocaleString()}</td>
                  <td className="p-3.5 font-mono font-semibold text-slate-900">{l.action}</td>
                  <td className="p-3.5 font-mono text-[11px] text-slate-500">{l.user_id || l.auth_user_id || 'System'}</td>
                  <td className="p-3.5 font-mono text-[11px] text-slate-500">{l.record_id || '-'}</td>
                  <td className="p-3.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        l.outcome === 'success'
                          ? 'bg-emerald-50 text-emerald-700'
                          : l.outcome === 'denied'
                          ? 'bg-amber-50 text-amber-700'
                          : 'bg-red-50 text-red-700'
                      }`}
                    >
                      {l.outcome}
                    </span>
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
