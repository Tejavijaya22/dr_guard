import React, { useState } from 'react';
import { FileText, Download, Loader2, PlusCircle, Mail, CheckCircle2, Trash2 } from 'lucide-react';
import { useScreening } from '../context/ScreeningContext';
import { generateReport, downloadReportBlob, emailReport, deleteReport } from '../services/api';

export default function ReportsPage() {
  const { examinations, reloadActiveExam } = useScreening();
  const [generatingId, setGeneratingId] = useState(null);
  const [emailingId, setEmailingId] = useState(null);
  const [deliveryMode, setDeliveryMode] = useState('attachment');
  const [successMsg, setSuccessMsg] = useState('');
  const [err, setErr] = useState('');

  const handleGenerateAndDownload = async (examId, sessionCode) => {
    setErr('');
    setSuccessMsg('');
    setGeneratingId(examId);
    try {
      const res = await generateReport(examId);
      await reloadActiveExam(examId);
      const blob = await downloadReportBlob(res.report.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = res.report.file_name || `DRGuard_Report_${sessionCode}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setErr(error.message);
    } finally {
      setGeneratingId(null);
    }
  };

  const handleSendEmail = async (examId) => {
    setErr('');
    setSuccessMsg('');
    setEmailingId(examId);
    try {
      const res = await emailReport(examId, deliveryMode);
      await reloadActiveExam(examId);
      setSuccessMsg(`Report sent to ${res.recipient} (${res.delivery_mode}).`);
    } catch (error) {
      setErr(error.message);
    } finally {
      setEmailingId(null);
    }
  };

  const handleDownloadExisting = async (rep) => {
    try {
      const blob = await downloadReportBlob(rep.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = rep.file_name || 'DRGuard_Report.pdf';
      a.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setErr(error.message);
    }
  };

  const handleDeleteReport = async (examId, repId) => {
    if (!window.confirm('Delete this PDF screening report?')) return;
    setErr('');
    setSuccessMsg('');
    try {
      await deleteReport(repId);
      await reloadActiveExam(examId);
      setSuccessMsg('Screening report deleted.');
    } catch (error) {
      setErr(error.message);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <FileText className="w-6 h-6 text-violet-600" />
            <span>PDF Screening Reports</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Download or email examination reports generated directly from your recorded images, IQA metrics, AI grades, Grad-CAM overlays, and doctor reviews.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs shrink-0">
          <Mail className="w-3.5 h-3.5 text-violet-600" />
          <span className="text-slate-600 font-medium">Email Mode:</span>
          <select
            value={deliveryMode}
            onChange={(e) => setDeliveryMode(e.target.value)}
            aria-label="Email delivery mode"
            className="bg-transparent font-semibold text-slate-900 focus:outline-none cursor-pointer"
          >
            <option value="attachment">Direct PDF Attachment</option>
            <option value="link">Expiring Signed Link</option>
            <option value="both">Both (Attachment + Link)</option>
          </select>
        </div>
      </div>

      {successMsg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}
      {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{err}</div>}

      <div className="space-y-3">
        {examinations.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-500">
            No examinations found. Complete a screening to generate a PDF report.
          </div>
        ) : (
          examinations.map((item) => {
            const ex = item.examination;
            const reps = item.reports || [];
            return (
              <div key={ex.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-slate-900 font-mono">{ex.session_code}</div>
                    <div className="text-xs text-slate-500">
                      {new Date(ex.examination_date).toLocaleString()} • Status: {ex.status.replace('_', ' ')}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => handleSendEmail(ex.id)}
                      disabled={emailingId === ex.id}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-violet-200 bg-violet-50 hover:bg-violet-100 text-violet-800 text-xs font-semibold disabled:opacity-50"
                    >
                      {emailingId === ex.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Mail className="w-3.5 h-3.5" />
                      )}
                      <span>Email Report</span>
                    </button>

                    <button
                      onClick={() => handleGenerateAndDownload(ex.id, ex.session_code)}
                      disabled={generatingId === ex.id}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      {generatingId === ex.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <PlusCircle className="w-3.5 h-3.5" />
                      )}
                      <span>Download PDF</span>
                    </button>
                  </div>
                </div>

                {reps.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <div className="text-[11px] font-semibold text-slate-500">Previously Generated Reports</div>
                    {reps.map((r) => (
                      <div key={r.id} className="flex items-center justify-between gap-2 text-xs bg-slate-50 px-3 py-2 rounded-lg border border-slate-200">
                        <span className="truncate">{r.file_name} • {new Date(r.created_at).toLocaleString()}</span>
                        <div className="flex items-center gap-3 shrink-0">
                          <button
                            onClick={() => handleDownloadExisting(r)}
                            className="inline-flex items-center gap-1 text-violet-700 font-semibold hover:underline"
                          >
                            <Download className="w-3.5 h-3.5" /> Download
                          </button>
                          <button
                            onClick={() => handleDeleteReport(ex.id, r.id)}
                            className="inline-flex items-center gap-1 text-red-600 font-semibold hover:underline"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
