import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Columns2, AlertTriangle, CheckCircle2, Info, Eye, BrainCircuit, Loader2 } from 'lucide-react';
import { useScreening } from '../context/ScreeningContext';

export default function BilateralComparisonPage() {
  const { activeExam, runEyePrediction } = useScreening();
  const navigate = useNavigate();
  const [runningAll, setRunningAll] = useState(false);
  const [err, setErr] = useState('');

  if (!activeExam) {
    return (
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-4">
        <Columns2 className="w-10 h-10 text-violet-600 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900">No Active Examination</h2>
        <button
          onClick={() => navigate('/upload')}
          className="px-5 py-2.5 rounded-xl bg-violet-600 text-white text-xs font-semibold"
        >
          Start Bilateral Screening
        </button>
      </div>
    );
  }

  const od = activeExam.eyes?.OD;
  const os = activeExam.eyes?.OS;
  const bilat = activeExam.bilateral;

  const odGrade = od?.prediction?.predicted_grade;
  const osGrade = os?.prediction?.predicted_grade;
  const complete = bilat?.comparison_status === 'complete' && odGrade != null && osGrade != null;
  const diff = complete ? Math.abs(odGrade - osGrade) : null;

  const canPredictOd = od?.image && (!od?.quality || ['Good', 'Acceptable'].includes(od.quality.quality_status)) && !od?.prediction;
  const canPredictOs = os?.image && (!os?.quality || ['Good', 'Acceptable'].includes(os.quality.quality_status)) && !os?.prediction;

  const handleRunPendingPredictions = async () => {
    setErr('');
    setRunningAll(true);
    try {
      if (canPredictOd) await runEyePrediction(activeExam.examination.id, 'OD');
      if (canPredictOs) await runEyePrediction(activeExam.examination.id, 'OS');
    } catch (error) {
      setErr(error.message);
    } finally {
      setRunningAll(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Bilateral Right-Eye (OD) & Left-Eye (OS) Analysis</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Session <strong className="font-mono text-violet-700">{activeExam.examination.session_code}</strong> • Grades are compared per eye and never merged into one diagnosis.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(canPredictOd || canPredictOs) && (
            <button
              onClick={handleRunPendingPredictions}
              disabled={runningAll}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold disabled:opacity-50"
            >
              {runningAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BrainCircuit className="w-3.5 h-3.5" />}
              <span>{runningAll ? 'Running AI Prediction...' : 'Run DR Prediction Now'}</span>
            </button>
          )}
          <button
            onClick={() => navigate('/reports')}
            className="px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold"
          >
            View / Export PDF Report
          </button>
        </div>
      </div>

      {err && <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{err}</div>}

      {/* Side-by-Side Comparison Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-700">
              <th className="p-4 font-bold">Parameter</th>
              <th className="p-4 font-bold">Right Eye (OD)</th>
              <th className="p-4 font-bold">Left Eye (OS)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            <tr>
              <td className="p-4 font-semibold text-slate-700">Fundus Preview</td>
              <td className="p-4">
                {od?.image?.signed_url ? (
                  <img src={od.image.signed_url} alt="Right eye OD" className="h-32 rounded-lg object-contain bg-slate-950" />
                ) : (
                  <span className="text-slate-400">No Right Eye (OD) image uploaded</span>
                )}
              </td>
              <td className="p-4">
                {os?.image?.signed_url ? (
                  <img src={os.image.signed_url} alt="Left eye OS" className="h-32 rounded-lg object-contain bg-slate-950" />
                ) : (
                  <span className="text-slate-400">No Left Eye (OS) image uploaded</span>
                )}
              </td>
            </tr>
            <tr>
              <td className="p-4 font-semibold text-slate-700">Image Quality</td>
              <td className="p-4">
                {od?.quality ? `${od.quality.quality_status} (${od.quality.overall_score}/100)` : 'Not assessed'}
              </td>
              <td className="p-4">
                {os?.quality ? `${os.quality.quality_status} (${os.quality.overall_score}/100)` : 'Not assessed'}
              </td>
            </tr>
            <tr>
              <td className="p-4 font-semibold text-slate-700">Predicted Grade</td>
              <td className="p-4 font-bold text-slate-900">
                {od?.prediction ? `${od.prediction.predicted_label} (Grade ${od.prediction.predicted_grade})` : 'Unavailable — Run DR Prediction'}
              </td>
              <td className="p-4 font-bold text-slate-900">
                {os?.prediction ? `${os.prediction.predicted_label} (Grade ${os.prediction.predicted_grade})` : 'Unavailable — Run DR Prediction'}
              </td>
            </tr>
            <tr>
              <td className="p-4 font-semibold text-slate-700">Confidence</td>
              <td className="p-4">
                {od?.prediction?.confidence != null ? `${od.prediction.confidence}%` : 'N/A'}
              </td>
              <td className="p-4">
                {os?.prediction?.confidence != null ? `${os.prediction.confidence}%` : 'N/A'}
              </td>
            </tr>
            <tr>
              <td className="p-4 font-semibold text-slate-700">Grad-CAM</td>
              <td className="p-4">
                {od?.gradcam?.overlay_signed_url ? (
                  <button
                    onClick={() => navigate('/gradcam')}
                    className="inline-flex items-center gap-1 text-violet-700 font-semibold hover:underline"
                  >
                    <Eye className="w-3.5 h-3.5" /> View heatmap
                  </button>
                ) : (
                  <span className="text-slate-400">Not available</span>
                )}
              </td>
              <td className="p-4">
                {os?.gradcam?.overlay_signed_url ? (
                  <button
                    onClick={() => navigate('/gradcam')}
                    className="inline-flex items-center gap-1 text-violet-700 font-semibold hover:underline"
                  >
                    <Eye className="w-3.5 h-3.5" /> View heatmap
                  </button>
                ) : (
                  <span className="text-slate-400">Not available</span>
                )}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Bilateral Summary Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Absolute Grade Difference = |OD Grade − OS Grade|
            </span>
            <h2 className="text-lg font-bold text-slate-900 mt-0.5">
              {complete ? `Grade Difference: ${diff}` : 'Bilateral comparison incomplete'}
            </h2>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
              !complete
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : bilat?.review_suggested
                ? 'bg-violet-50 text-violet-800 border-violet-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            {complete ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
            <span>{bilat?.status_label || (complete ? 'Comparison Complete' : 'Bilateral comparison incomplete')}</span>
          </span>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          {bilat?.summary_notes ||
            'Upload and classify both Right Eye (OD) and Left Eye (OS) images within the same session to calculate inter-eye grade difference.'}
        </p>

        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-500 flex items-start gap-2">
          <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <span>
            Different DR severity between Right Eye (OD) and Left Eye (OS) is clinically possible and is not automatically a model error.
          </span>
        </div>
      </div>
    </div>
  );
}
