import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { History, Search, FileText, Eye, Loader2 } from 'lucide-react';
import { useScreening } from '../context/ScreeningContext';
import { generateReport, downloadReportBlob } from '../services/api';

export default function ExaminationHistoryPage() {
  const { examinations, loadingExams, selectExamination } = useScreening();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState(null);

  const filtered = examinations.filter((item) => {
    const code = item.examination.session_code.toLowerCase();
    const status = item.examination.status.toLowerCase();
    const q = search.trim().toLowerCase();
    return !q || code.includes(q) || status.includes(q);
  });

  const handlePdf = async (item) => {
    setBusyId(item.examination.id);
    try {
      let rep = item.reports?.[0];
      if (!rep) {
        const res = await generateReport(item.examination.id);
        rep = res.report;
      }
      const blob = await downloadReportBlob(rep.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = rep.file_name || `DRGuard_Report_${item.examination.session_code}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <History className="w-6 h-6 text-violet-600" />
            <span>Examination History</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Only examinations belonging to your authenticated account are shown here.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search session or status..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
        {loadingExams ? (
          <div className="p-10 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
            <span>Loading examination records...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">No examinations match your query.</div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="p-3.5 font-semibold">Examination Date</th>
                <th className="p-3.5 font-semibold">Right Eye (OD)</th>
                <th className="p-3.5 font-semibold">Left Eye (OS)</th>
                <th className="p-3.5 font-semibold">Image Quality</th>
                <th className="p-3.5 font-semibold">DR Prediction</th>
                <th className="p-3.5 font-semibold">Doctor Review</th>
                <th className="p-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((item) => {
                const ex = item.examination;
                const od = item.eyes?.OD;
                const os = item.eyes?.OS;
                const revList = item.reviews || [];
                return (
                  <tr key={ex.id} className="hover:bg-slate-50/70">
                    <td className="p-3.5">
                      <div className="font-semibold text-slate-900">{new Date(ex.examination_date).toLocaleDateString()}</div>
                      <div className="text-[11px] text-slate-400 font-mono">{ex.session_code}</div>
                    </td>
                    <td className="p-3.5">{od?.image ? 'Uploaded' : 'Not provided'}</td>
                    <td className="p-3.5">{os?.image ? 'Uploaded' : 'Not provided'}</td>
                    <td className="p-3.5">
                      <div>OD: {od?.quality?.quality_status || 'N/A'}</div>
                      <div>OS: {os?.quality?.quality_status || 'N/A'}</div>
                    </td>
                    <td className="p-3.5">
                      <div>OD: {od?.prediction?.predicted_label || 'N/A'}</div>
                      <div>OS: {os?.prediction?.predicted_label || 'N/A'}</div>
                    </td>
                    <td className="p-3.5">
                      {revList.length > 0
                        ? revList.map((r) => `${r.eye_side}: ${r.reviewed_label} (${r.agreement_status})`).join(' | ')
                        : 'Pending'}
                    </td>
                    <td className="p-3.5 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={async () => {
                          await selectExamination(ex.id);
                          navigate('/bilateral');
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:bg-white text-slate-700 font-medium"
                      >
                        <Eye className="w-3.5 h-3.5" /> View
                      </button>
                      <button
                        onClick={() => handlePdf(item)}
                        disabled={busyId === ex.id}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-700 text-white font-medium disabled:opacity-50"
                      >
                        {busyId === ex.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <FileText className="w-3.5 h-3.5" />}
                        <span>PDF</span>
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
