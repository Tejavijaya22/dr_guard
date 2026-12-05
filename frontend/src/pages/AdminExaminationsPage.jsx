import React, { useEffect, useState } from 'react';
import { FolderKanban, Loader2 } from 'lucide-react';
import { getAdminExaminations } from '../services/api';

export default function AdminExaminationsPage() {
  const [exams, setExams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  useEffect(() => {
    getAdminExaminations()
      .then((res) => setExams(res.examinations || []))
      .catch((e) => setErr(e.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
          <FolderKanban className="w-6 h-6 text-violet-600" />
          <span>Examination Management</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Metadata-only administrative overview (dates, quality status, AI prediction status, and doctor review status).
        </p>
      </div>

      {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{err}</div>}

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
        {loading ? (
          <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
            <span>Loading examination records...</span>
          </div>
        ) : exams.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">No examinations recorded yet.</div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="p-3.5 font-semibold">Session Code</th>
                <th className="p-3.5 font-semibold">Examination Date</th>
                <th className="p-3.5 font-semibold">Image Quality</th>
                <th className="p-3.5 font-semibold">AI Prediction</th>
                <th className="p-3.5 font-semibold">Doctor Review</th>
                <th className="p-3.5 font-semibold">Workflow Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {exams.map((ex) => (
                <tr key={ex.id}>
                  <td className="p-3.5 font-mono font-semibold text-slate-900">{ex.session_code}</td>
                  <td className="p-3.5">{new Date(ex.examination_date).toLocaleString()}</td>
                  <td className="p-3.5">{ex.quality_statuses?.join(', ') || 'Not assessed'}</td>
                  <td className="p-3.5">{ex.ai_predictions?.join(' | ') || 'Pending'}</td>
                  <td className="p-3.5">{ex.doctor_reviews?.join(' | ') || 'Pending'}</td>
                  <td className="p-3.5 capitalize">{ex.status.replace('_', ' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
