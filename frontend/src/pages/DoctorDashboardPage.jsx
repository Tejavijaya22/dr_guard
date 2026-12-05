import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Stethoscope, CheckCircle2, Clock, Loader2, ArrowRight } from 'lucide-react';
import { getDoctorCases, getDoctorStats } from '../services/api';

export default function DoctorDashboardPage() {
  const [cases, setCases] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    Promise.all([getDoctorCases(), getDoctorStats()])
      .then(([cRes, sRes]) => {
        setCases(cRes.cases || []);
        setStats(sRes);
      })
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  const pending = cases.filter((c) => c.examination.status !== 'reviewed');
  const completed = cases.filter((c) => c.examination.status === 'reviewed');

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Stethoscope className="w-6 h-6 text-violet-600" />
            <span>Doctor Dashboard — Human-in-the-Loop Review</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Review AI predictions per eye, record Agree/Disagree clinical grades separately, and verify bilateral cases.
          </p>
        </div>
      </div>

      {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{err}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl p-5 bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-sm">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-violet-100">Pending Reviews</span>
          <div className="text-3xl font-bold mt-2">{pending.length}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Total Eyes Reviewed</span>
          <div className="text-3xl font-bold text-slate-900 mt-2">{stats?.total_reviewed ?? 0}</div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">AI-Doctor Agreement</span>
          <div className="text-3xl font-bold text-emerald-700 mt-2">
            {stats?.agreement_percentage != null ? `${stats.agreement_percentage}%` : 'N/A'}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            Agree: {stats?.agreement_count ?? 0} • Disagree: {stats?.disagreement_count ?? 0}
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">Completed Cases</span>
          <div className="text-3xl font-bold text-slate-900 mt-2">{completed.length}</div>
        </div>
      </div>

      {/* Confusion matrix when enough reviewed cases exist */}
      {stats?.confusion_matrix_available && stats.confusion_matrix && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-slate-900">Doctor-Reviewed vs AI Grade Confusion Matrix</h2>
          <div className="overflow-x-auto">
            <table className="text-xs border-collapse">
              <thead>
                <tr>
                  <th className="p-2 border border-slate-200 bg-slate-50">Doctor \ AI</th>
                  {[0, 1, 2, 3, 4].map((g) => (
                    <th key={g} className="p-2 border border-slate-200 bg-slate-50">AI Grade {g}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {stats.confusion_matrix.map((row, ri) => (
                  <tr key={ri}>
                    <td className="p-2 border border-slate-200 font-semibold bg-slate-50">Dr Grade {ri}</td>
                    {row.map((val, ci) => (
                      <td key={ci} className={`p-2 border border-slate-200 text-center font-mono ${ri === ci ? 'bg-violet-50 font-bold text-violet-800' : ''}`}>
                        {val}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Case Queue Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
        <div className="p-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900">Authorized Patient Screening Cases</h2>
          <span className="text-xs text-slate-500">{cases.length} total cases</span>
        </div>

        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
            <span>Loading authorized cases...</span>
          </div>
        ) : cases.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">No patient examinations available for review yet.</div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="p-3.5 font-semibold">Session & Date</th>
                <th className="p-3.5 font-semibold">Patient</th>
                <th className="p-3.5 font-semibold">OD (Right Eye)</th>
                <th className="p-3.5 font-semibold">OS (Left Eye)</th>
                <th className="p-3.5 font-semibold">Status</th>
                <th className="p-3.5 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cases.map((c) => {
                const ex = c.examination;
                const od = c.eyes?.OD;
                const os = c.eyes?.OS;
                const isReviewed = ex.status === 'reviewed';
                return (
                  <tr key={ex.id} className="hover:bg-slate-50/70">
                    <td className="p-3.5">
                      <div className="font-mono font-semibold text-slate-900">{ex.session_code}</div>
                      <div className="text-[11px] text-slate-400">{new Date(ex.examination_date).toLocaleString()}</div>
                    </td>
                    <td className="p-3.5">
                      <div className="font-semibold text-slate-800">{c.patient?.full_name || 'Patient'}</div>
                      <div className="text-[11px] text-slate-400">Age: {c.patient?.age ?? 'N/A'}</div>
                    </td>
                    <td className="p-3.5">{od?.prediction ? `${od.prediction.predicted_label} (${od.quality?.quality_status || '-'})` : 'Not screened'}</td>
                    <td className="p-3.5">{os?.prediction ? `${os.prediction.predicted_label} (${os.quality?.quality_status || '-'})` : 'Not screened'}</td>
                    <td className="p-3.5">
                      <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        isReviewed ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                      }`}>
                        {isReviewed ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                        {ex.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        onClick={() => navigate(`/doctor/review/${ex.id}`)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-semibold"
                      >
                        <span>Review</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
