import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BrainCircuit,
  Loader2,
  Volume2,
  VolumeX,
  AlertTriangle,
  ArrowRight,
  Columns2,
} from 'lucide-react';
import { useScreening } from '../context/ScreeningContext';
import { useLangA11y } from '../context/LanguageAccessibilityContext';

const GRADE_BADGES = {
  0: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  1: 'bg-blue-50 text-blue-800 border-blue-200',
  2: 'bg-amber-50 text-amber-800 border-amber-200',
  3: 'bg-orange-50 text-orange-800 border-orange-200',
  4: 'bg-red-50 text-red-800 border-red-200',
};

export default function DrPredictionPage() {
  const { activeExam, runEyePrediction, workingEye } = useScreening();
  const { t, speak, stopSpeaking, speaking } = useLangA11y();
  const navigate = useNavigate();
  const [err, setErr] = useState('');

  if (!activeExam) {
    return (
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-4">
        <BrainCircuit className="w-10 h-10 text-violet-600 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900">No Active Screening Session</h2>
        <p className="text-xs text-slate-500">Start by uploading retinal images and passing Quality Assessment.</p>
        <button
          onClick={() => navigate('/upload')}
          className="px-5 py-2.5 rounded-xl bg-violet-600 text-white text-xs font-semibold"
        >
          Go to Image Upload
        </button>
      </div>
    );
  }

  const handlePredict = async (eyeSide) => {
    setErr('');
    try {
      await runEyePrediction(activeExam.examination.id, eyeSide);
    } catch (error) {
      setErr(error.message);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Diabetic Retinopathy Prediction Results</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            5-class MobileNetV2 classification trained on APTOS 2019 (No DR, Mild, Moderate, Severe, Proliferative DR).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/gradcam')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
          >
            <span>Grad-CAM Heatmaps</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => navigate('/bilateral')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold shadow-sm"
          >
            <Columns2 className="w-3.5 h-3.5" />
            <span>Bilateral Comparison</span>
          </button>
        </div>
      </div>

      {err && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{err}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {['OD', 'OS'].map((eyeSide) => {
          const eye = activeExam.eyes?.[eyeSide];
          const qa = eye?.quality;
          const pred = eye?.prediction;
          const qaBlocked = !qa || qa.quality_status === 'Poor' || qa.quality_status === 'Unsuitable';
          const isRunning = workingEye === `predict-${eyeSide}`;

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

                {eye?.image && !qaBlocked && (
                  <button
                    onClick={() => handlePredict(eyeSide)}
                    disabled={isRunning}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold disabled:opacity-50"
                  >
                    {isRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <BrainCircuit className="w-3.5 h-3.5" />}
                    <span>{pred ? 'Re-run Prediction' : 'Run DR Prediction'}</span>
                  </button>
                )}
              </div>

              {!eye?.image ? (
                <div className="py-10 text-center border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
                  No {eyeSide} image uploaded in this session.
                </div>
              ) : qaBlocked ? (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
                  <div className="font-bold">Prediction Blocked by Image Quality Gate</div>
                  <p>
                    {!qa
                      ? 'Please run Image Quality Assessment first before classifying this eye.'
                      : `Image quality status is "${qa.quality_status}". Upload a clearer retinal image before running AI prediction.`}
                  </p>
                  <button
                    onClick={() => navigate('/quality')}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-semibold"
                  >
                    Go to Quality Assessment
                  </button>
                </div>
              ) : (
                <>
                  <div className="rounded-xl overflow-hidden bg-slate-950 h-44 flex items-center justify-center border border-slate-200">
                    {eye.image.signed_url && (
                      <img src={eye.image.signed_url} alt={`${eyeSide} retinal image`} className="max-h-44 object-contain" />
                    )}
                  </div>

                  {!pred ? (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 text-center">
                      Image quality passed ({qa.quality_status}). Click <strong>Run DR Prediction</strong> to classify and generate Grad-CAM.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className={`p-4 rounded-xl border ${GRADE_BADGES[pred.predicted_grade] || GRADE_BADGES[0]}`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider">
                            Predicted Grade {pred.predicted_grade}
                          </span>
                          {pred.confidence != null && (
                            <span className="text-xs font-bold">Model Score: {pred.confidence}%</span>
                          )}
                        </div>
                        <div className="text-lg font-bold mt-1">{t(`drGrades.${pred.predicted_grade}`) || pred.predicted_label}</div>
                      </div>

                      {pred.class_probabilities && (
                        <div className="space-y-1.5">
                          <div className="text-xs font-semibold text-slate-700">Class Probability Breakdown</div>
                          {Object.entries(pred.class_probabilities).map(([cls, pct]) => (
                            <div key={cls} className="space-y-0.5">
                              <div className="flex justify-between text-[11px] text-slate-600">
                                <span>{cls}</span>
                                <span className="font-mono">{pct}%</span>
                              </div>
                              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                                <div className="h-1.5 bg-violet-600 rounded-full" style={{ width: `${Math.min(100, pct)}%` }} />
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="text-xs text-slate-600 bg-slate-50 rounded-lg p-3 border border-slate-200 space-y-1">
                        <div><strong>Quality Status:</strong> {qa.quality_status} ({qa.overall_score}/100)</div>
                        <div><strong>Model Version:</strong> {pred.model_version}</div>
                        <div><strong>Predicted At:</strong> {new Date(pred.created_at).toLocaleString()}</div>
                        <p className="pt-1">{pred.clinical_notes}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          speaking
                            ? stopSpeaking()
                            : speak(
                                `${eyeSide === 'OD' ? 'Right eye' : 'Left eye'} prediction is ${pred.predicted_label} with model score ${pred.confidence} percent. ${pred.clinical_notes} Remember this is a research prototype, not a medical diagnosis.`
                              )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
                      >
                        {speaking ? <VolumeX className="w-3.5 h-3.5 text-red-600" /> : <Volume2 className="w-3.5 h-3.5 text-violet-600" />}
                        <span>{speaking ? t('actions.stopReading') : t('actions.readAloud')}</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
