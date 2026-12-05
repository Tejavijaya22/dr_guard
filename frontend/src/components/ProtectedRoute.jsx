import React, { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loader2, AlertTriangle, Copy, Check, ExternalLink, RefreshCw, LogOut } from 'lucide-react';
import { api } from '../services/api';

export default function ProtectedRoute({ children, allowedRoles }) {
  const { isAuthenticated, role, loading, profile, schemaError, refreshProfile, logout } = useAuth();
  const location = useLocation();
  const [copied, setCopied] = useState(false);
  const [retrying, setRetrying] = useState(false);

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
  const projectRef = supabaseUrl.replace('https://', '').split('.')[0];
  const sqlEditorUrl = projectRef
    ? `https://supabase.com/dashboard/project/${projectRef}/sql/new`
    : 'https://supabase.com/dashboard';

  const handleCopySql = async () => {
    try {
      const res = await api.get('/setup/schema-sql');
      await navigator.clipboard.writeText(res.data.sql);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      alert('Copy contents of supabase/schema.sql from the project folder.');
    }
  };

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await refreshProfile();
    } finally {
      setRetrying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f1f5f9]">
        <div className="flex flex-col items-center gap-3 text-slate-600">
          <Loader2 className="w-8 h-8 animate-spin text-violet-600" />
          <p className="text-sm font-medium">Verifying secure session...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (schemaError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-[#060b22] via-[#0c163a] to-[#08102b] p-6">
        <div className="max-w-xl w-full bg-white rounded-2xl border border-slate-200 p-7 shadow-2xl space-y-4">
          <div className="flex items-center gap-2.5 text-amber-700 font-bold text-lg">
            <AlertTriangle className="w-6 h-6 text-amber-600 shrink-0" />
            <span>One-Time Supabase Database Setup Required</span>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Your authentication succeeded, but your Supabase PostgreSQL tables (<code>public.profiles</code>, <code>examinations</code>, RLS policies, and private storage buckets) have not been created yet:
          </p>
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-mono text-amber-900">
            {schemaError}
          </div>

          <ol className="list-decimal list-inside text-xs text-slate-700 space-y-1.5">
            <li>Click <strong>Copy schema.sql</strong> below.</li>
            <li>Click <strong>Open Supabase SQL Editor</strong>, paste the SQL, and click <strong>Run</strong>.</li>
            <li>Click <strong>I Have Run the SQL — Retry</strong> to enter your DR-Guard dashboard.</li>
          </ol>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button
              onClick={handleCopySql}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copied schema.sql!' : 'Copy schema.sql'}</span>
            </button>

            <a
              href={sqlEditorUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold"
            >
              <ExternalLink className="w-4 h-4 text-violet-600" />
              <span>Open Supabase SQL Editor</span>
            </a>

            <button
              onClick={handleRetry}
              disabled={retrying}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${retrying ? 'animate-spin' : ''}`} />
              <span>{retrying ? 'Checking...' : 'I Have Run the SQL — Retry'}</span>
            </button>

            <button
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 text-xs font-medium ml-auto"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (profile?.account_status === 'suspended') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f1f5f9] p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-red-200 p-6 shadow-sm text-center space-y-2">
          <h2 className="text-lg font-bold text-red-700">Account Suspended</h2>
          <p className="text-xs text-slate-600">
            Your account has been suspended by an administrator. Please contact your institution administrator for assistance.
          </p>
        </div>
      </div>
    );
  }

  if (allowedRoles && role && !allowedRoles.includes(role)) {
    const fallback =
      role === 'admin'
        ? '/admin'
        : role === 'doctor'
        ? '/doctor'
        : role === 'hospital'
        ? '/hospital'
        : '/patient';
    return <Navigate to={fallback} replace />;
  }

  return children;
}
