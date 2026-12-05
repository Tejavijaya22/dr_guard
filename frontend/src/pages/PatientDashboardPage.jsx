import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RefreshCw,
  User,
  Calendar,
  FileText,
  Eye,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useScreening } from '../context/ScreeningContext';
import { useLangA11y } from '../context/LanguageAccessibilityContext';
import { generateReport, downloadReportBlob } from '../services/api';

export default function PatientDashboardPage() {
  const { profile, user } = useAuth();
  const { examinations, loadingExams, selectExamination, startNewExamination } = useScreening();
  const { t } = useLangA11y();
  const navigate = useNavigate();

  const totalExams = examinations.length;
  let goodQualityCount = 0;
  let latestSeverity = 'No screenings yet';
  let latestSub = 'Start a screening to view AI results';

  examinations.forEach((ex) => {
    ['OD', 'OS'].forEach((eye) => {
      const q = ex.eyes?.[eye]?.quality?.quality_status;
      if (q === 'Good' || q === 'Acceptable') goodQualityCount += 1;
    });
  });

  if (examinations.length > 0) {
    const latest = examinations[0];
    const odPred = latest.eyes?.OD?.prediction;
    const osPred = latest.eyes?.OS?.prediction;
    if (odPred || osPred) {
      latestSeverity = [
        odPred ? `OD: ${odPred.predicted_label}` : null,
        osPred ? `OS: ${osPred.predicted_label}` : null,
      ]
        .filter(Boolean)
        .join(' | ');
      latestSub = `Session ${latest.examination.session_code}`;
    } else {
      latestSeverity = 'Awaiting AI Prediction';
      latestSub = `Session ${latest.examination.session_code}`;
    }
  }

  const handleNewScreening = async () => {
    await startNewExamination();
    navigate('/upload');
  };

  const handleDownloadPdf = async (examItem) => {
    try {
      let rep = examItem.reports?.[0];
      if (!rep) {
        const gen = await generateReport(examItem.examination.id);
        rep = gen.report;
      }
      const blob = await downloadReportBlob(rep.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = rep.file_name || `DRGuard_Report_${examItem.examination.session_code}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert('Unable to download PDF report: ' + err.message);
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Page Title & Primary Action (matching reference Screenshot 2) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {t('nav.patientDashboard')}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Welcome back, <strong className="text-slate-700">{profile?.full_name || user?.email}</strong>. Your profile, previous examinations and reports.
          </p>
        </div>

        <button
          onClick={handleNewScreening}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white text-xs font-semibold shadow-sm transition-all"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{t('actions.newScreening')}</span>
        </button>
      </div>

      {/* Patient Profile Summary Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900">Patient Profile</h2>
        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="w-12 h-12 rounded-full bg-violet-100 border border-violet-200 text-violet-700 flex items-center justify-center shrink-0">
            <User className="w-6 h-6" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 flex-1 text-xs">
            <div>
              <span className="text-slate-400 block">Name</span>
              <span className="font-semibold text-slate-900">{profile?.full_name || 'N/A'}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Email</span>
              <span className="font-semibold text-slate-900">{profile?.email || user?.email}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Role</span>
              <span className="font-semibold text-slate-900 capitalize">{profile?.role || 'Patient'}</span>
            </div>
            <div>
              <span className="text-slate-400 block">Member since</span>
              <span className="font-semibold text-slate-900">
                {profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : 'Today'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3 Summary KPI Cards matching reference Screenshot 2 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-xl p-5 bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-sm">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-violet-100">
            Total Examinations
          </span>
          <div className="text-3xl font-bold mt-2">{totalExams}</div>
          <p className="text-xs text-violet-100 mt-1">Recorded in your secure account</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Good / Acceptable Images
          </span>
          <div className="text-3xl font-bold text-slate-900 mt-2">{goodQualityCount}</div>
          <p className="text-xs text-slate-500 mt-1">Cleared by OpenCV Quality Assessment</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Latest Screening Result
          </span>
          <div className="text-base font-bold text-slate-900 mt-2">{latestSeverity}</div>
          <p className="text-xs text-slate-500 mt-1">{latestSub}</p>
        </div>
      </div>

      {/* Examination History Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Examination History</h2>
            <p className="text-xs text-slate-500">Previous uploads, quality status, AI predictions and doctor review status</p>
          </div>
          <button
            onClick={() => navigate('/history')}
            className="text-xs font-semibold text-violet-700 hover:text-violet-800 inline-flex items-center gap-1"
          >
            <span>View Full History</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {loadingExams ? (
          <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin text-violet-600" />
            <span>Loading your examinations...</span>
          </div>
        ) : examinations.length === 0 ? (
          <div className="py-8 text-center space-y-3 border border-dashed border-slate-200 rounded-xl">
            <Eye className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs text-slate-500">No retinal examinations recorded yet.</p>
            <button
              onClick={handleNewScreening}
              className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold"
            >
              Start Your First Screening
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {examinations.slice(0, 6).map((item) => {
              const ex = item.examination;
              const od = item.eyes?.OD;
              const os = item.eyes?.OS;
              return (
                <div
                  key={ex.id}
                  className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {new Date(ex.examination_date).toLocaleString()}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[11px]">
                      {ex.session_code}
                    </span>
                    {od?.quality && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          od.quality.quality_status === 'Good' || od.quality.quality_status === 'Acceptable'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        OD Quality: {od.quality.quality_status}
                      </span>
                    )}
                    {os?.quality && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          os.quality.quality_status === 'Good' || os.quality.quality_status === 'Acceptable'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border border-amber-200'
                        }`}
                      >
                        OS Quality: {os.quality.quality_status}
                      </span>
                    )}
                    {od?.prediction && (
                      <span className="px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200 text-[11px] font-semibold">
                        OD: {od.prediction.predicted_label}
                      </span>
                    )}
                    {os?.prediction && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-[11px] font-semibold">
                        OS: {os.prediction.predicted_label}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-medium capitalize">
                      {ex.status === 'reviewed' ? <CheckCircle2 className="w-3 h-3" /> : <AlertTriangle className="w-3 h-3" />}
                      {ex.status.replace('_', ' ')}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={async () => {
                        await selectExamination(ex.id);
                        navigate('/bilateral');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-white text-xs font-medium text-slate-700"
                    >
                      Open
                    </button>
                    <button
                      onClick={() => handleDownloadPdf(item)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-white text-xs font-semibold text-slate-700"
                    >
                      <FileText className="w-3.5 h-3.5 text-violet-600" />
                      <span>PDF Report</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
