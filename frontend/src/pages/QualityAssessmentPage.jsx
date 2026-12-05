import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FileCheck2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { useScreening } from '../context/ScreeningContext';
import SmartGuidancePanel from '../components/SmartGuidancePanel';

const STATUS_STYLES = {
  Good: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Acceptable: 'bg-blue-50 text-blue-800 border-blue-200',
  Poor: 'bg-amber-50 text-amber-800 border-amber-200',
  Unsuitable: 'bg-red-50 text-red-800 border-red-200',
};

export default function QualityAssessmentPage() {
  const { activeExam, runEyeQualityAssessment, workingEye } = useScreening();
  const navigate = useNavigate();
  const [lastFeedback, setLastFeedback] = useState(null);
  const [err, setErr] = useState('');

  if (!activeExam) {
    return (
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-4">
        <FileCheck2 className="w-10 h-10 text-violet-600 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900">No Active Examination Session</h2>
        <p className="text-xs text-slate-500">Upload or capture at least one retinal image first to run OpenCV Image Quality Assessment.</p>
        <button
          onClick={() => navigate('/upload')}
          className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold"
        >
          Go to Image Upload
        </button>
      </div>
    );
  }

  const handleAssess = async (eyeSide) => {
    setErr('');
    try {
      const res = await runEyeQualityAssessment(activeExam.examination.id, eyeSide);
      setLastFeedback(res.quality_assessment);
    } catch (error) {
      setErr(error.message);
    }
  };

  const eyes = ['OD', 'OS'];
  const anyCanProceed = eyes.some((e) => {
    const st = activeExam.eyes?.[e]?.quality?.quality_status;
    return st === 'Good' || st === 'Acceptable';
  });

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Image Quality Assessment (IQA)</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Independent OpenCV evaluation for Right Eye (OD) and Left Eye (OS). Poor or Unsuitable images cannot proceed to DR prediction.
          </p>
        </div>

        {anyCanProceed && (
          <button
            onClick={() => navigate('/prediction')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-sm"
          >
            <span>Proceed to DR Prediction</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {err && (
        <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">{err}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {eyes.map((eyeSide) => {
          const eye = activeExam.eyes?.[eyeSide];
          const qa = eye?.quality;
          const isRunning = workingEye === `iqa-${eyeSide}`;
          const status = qa?.quality_status;
          const blocked = status === 'Poor' || status === 'Unsuitable';

          return (
            <div key={eyeSide} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-200">
                    {eyeSide}
                  </span>
                  <h2 className="text-base font-bold text-slate-900 mt-1">
                    {eyeSide === 'OD' ? 'Right Eye (OD)' : 'Left Eye (OS)'}
                  </h2>
                </div>

                {eye?.image && (
                  <button
                    onClick={() => handleAssess(eyeSide)}
                    disabled={isRunning}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {isRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                    <span>{qa ? 'Re-assess Quality' : 'Run Quality Assessment'}</span>
                  </button>
                )}
              </div>

              {!eye?.image ? (
                <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl space-y-2">
                  <p className="text-xs text-slate-500">No {eyeSide} image uploaded in this session.</p>
                  <button
                    onClick={() => navigate('/upload')}
                    className="text-xs font-semibold text-violet-700 hover:underline"
                  >
                    Upload {eyeSide} Image
                  </button>
                </div>
              ) : (
                <>
                  <div className="rounded-xl overflow-hidden bg-slate-950 h-44 flex items-center justify-center border border-slate-200">
                    {eye.image.signed_url && (
                      <img src={eye.image.signed_url} alt={`${eyeSide} retinal scan`} className="max-h-44 object-contain" />
                    )}
                  </div>

                  {!qa ? (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 text-center">
                      Click <strong>Run Quality Assessment</strong> above to evaluate blur, brightness, contrast, and resolution.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className={`p-3.5 rounded-xl border flex items-start gap-2.5 ${STATUS_STYLES[status] || STATUS_STYLES.Unsuitable}`}>
                        {blocked ? (
                          <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
                        ) : status === 'Acceptable' ? (
                          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                        ) : (
                          <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                        )}
                        <div className="space-y-1 text-xs">
                          <div className="font-bold">
                            Quality Status: {status} (Composite Score: {qa.overall_score}/100)
                          </div>
                          <p>{qa.recommendation}</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 text-xs">
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <span className="text-slate-400 block">Blur (Laplacian Var)</span>
                          <span className="font-bold text-slate-900">{qa.blur_variance} — {qa.blur_status}</span>
                        </div>
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <span className="text-slate-400 block">Brightness (Mean)</span>
                          <span className="font-bold text-slate-900">{qa.mean_brightness} — {qa.brightness_status}</span>
                        </div>
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <span className="text-slate-400 block">Contrast (RMS Std)</span>
                          <span className="font-bold text-slate-900">{qa.rms_contrast} — {qa.contrast_status}</span>
                        </div>
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <span className="text-slate-400 block">Resolution</span>
                          <span className="font-bold text-slate-900">{qa.width} × {qa.height} px</span>
                        </div>
                      </div>

                      {qa.issues?.length > 0 && (
                        <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
                          <div className="font-bold">Detected Quality Observations / Rejection Reasons:</div>
                          <ul className="list-disc list-inside space-y-0.5">
                            {qa.issues.map((iss, idx) => (
                              <li key={idx}>{iss}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {blocked && (
                        <button
                          onClick={() => navigate('/upload')}
                          className="w-full py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
                        >
                          Upload or Capture a Clearer {eyeSide} Image
                        </button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>

      <SmartGuidancePanel qualityResult={lastFeedback} />
    </div>
  );
}
