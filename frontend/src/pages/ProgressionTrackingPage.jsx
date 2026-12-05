import React, { useEffect, useState } from 'react';
import { TrendingUp, Info, Loader2 } from 'lucide-react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { getProgression } from '../services/api';

export default function ProgressionTrackingPage() {
  const [timeline, setTimeline] = useState([]);
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    getProgression()
      .then((res) => {
        setTimeline(res.timeline || []);
        setNotice(res.notice || '');
      })
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  const chartData = timeline.map((row) => ({
    date: new Date(row.examination_date).toLocaleDateString(),
    session: row.session_code,
    OD: row.od_grade,
    OS: row.os_grade,
  }));

  const prev = timeline.length >= 2 ? timeline[timeline.length - 2] : null;
  const curr = timeline.length >= 1 ? timeline[timeline.length - 1] : null;

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <TrendingUp className="w-6 h-6 text-violet-600" />
          <span>Disease Progression Tracking (Recorded AI Grades)</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Chronological comparison of Right Eye (OD) and Left Eye (OS) AI grades belonging strictly to your account.
        </p>
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-950 flex items-start gap-2">
          <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{err}</div>}

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
          <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
          <span>Loading longitudinal records...</span>
        </div>
      ) : timeline.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
          No examinations recorded yet. Complete two or more screenings over time to view longitudinal comparisons.
        </div>
      ) : (
        <>
          {curr && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2 text-xs">
                <div className="font-bold text-slate-900 text-sm">Previous vs Current — Right Eye (OD)</div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-slate-400 block">Previous ({prev ? new Date(prev.examination_date).toLocaleDateString() : 'N/A'})</span>
                    <span className="font-bold text-slate-900">{prev?.od_label || 'Missing'}</span>
                    <span className="block text-[11px] text-slate-500">Quality: {prev?.od_quality || 'N/A'}</span>
                  </div>
                  <div className="p-3 rounded-lg bg-violet-50 border border-violet-200">
                    <span className="text-violet-600 block">Current ({new Date(curr.examination_date).toLocaleDateString()})</span>
                    <span className="font-bold text-slate-900">{curr.od_label || 'Missing'}</span>
                    <span className="block text-[11px] text-slate-500">Quality: {curr.od_quality || 'N/A'}</span>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2 text-xs">
                <div className="font-bold text-slate-900 text-sm">Previous vs Current — Left Eye (OS)</div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-slate-400 block">Previous ({prev ? new Date(prev.examination_date).toLocaleDateString() : 'N/A'})</span>
                    <span className="font-bold text-slate-900">{prev?.os_label || 'Missing'}</span>
                    <span className="block text-[11px] text-slate-500">Quality: {prev?.os_quality || 'N/A'}</span>
                  </div>
                  <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200">
                    <span className="text-indigo-600 block">Current ({new Date(curr.examination_date).toLocaleDateString()})</span>
                    <span className="font-bold text-slate-900">{curr.os_label || 'Missing'}</span>
                    <span className="block text-[11px] text-slate-500">Quality: {curr.os_quality || 'N/A'}</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Recorded AI DR Grades Over Time (0 = No DR, 4 = Proliferative)</h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis domain={[0, 4]} ticks={[0, 1, 2, 3, 4]} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="OD" name="Right Eye (OD) Grade" stroke="#7c3aed" strokeWidth={2.5} connectNulls={false} />
                  <Line type="monotone" dataKey="OS" name="Left Eye (OS) Grade" stroke="#2563eb" strokeWidth={2.5} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
