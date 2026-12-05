import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Info, Sliders } from 'lucide-react';
import { useScreening } from '../context/ScreeningContext';

export default function GradCamPage() {
  const { activeExam } = useScreening();
  const navigate = useNavigate();
  const [opacity, setOpacity] = useState(75);

  if (!activeExam) {
    return (
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-4">
        <Activity className="w-10 h-10 text-violet-600 mx-auto" />
        <h2 className="text-lg font-bold text-slate-900">No Active Examination</h2>
        <button
          onClick={() => navigate('/upload')}
          className="px-5 py-2.5 rounded-xl bg-violet-600 text-white text-xs font-semibold"
        >
          Start Screening
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Explainable AI — Grad-CAM Heatmaps</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Side-by-side original fundus scan, raw Grad-CAM activation heatmap, and overlay per eye.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-xs">
          <Sliders className="w-3.5 h-3.5 text-violet-600" />
          <span>Overlay Blend:</span>
          <input
            type="range"
            min="20"
            max="100"
            value={opacity}
            onChange={(e) => setOpacity(Number(e.target.value))}
            className="accent-violet-600"
          />
          <span className="font-mono font-semibold">{opacity}%</span>
        </div>
      </div>

      <div className="space-y-6">
        {['OD', 'OS'].map((eyeSide) => {
          const eye = activeExam.eyes?.[eyeSide];
          const gcam = eye?.gradcam;
          const pred = eye?.prediction;

          return (
            <div key={eyeSide} className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-slate-900">
                  {eyeSide === 'OD' ? 'Right Eye (OD)' : 'Left Eye (OS)'}
                </h2>
                {pred && (
                  <span className="px-3 py-1 rounded-full bg-violet-50 border border-violet-200 text-violet-800 text-xs font-semibold">
                    Predicted: {pred.predicted_label} (Grade {pred.predicted_grade})
                  </span>
                )}
              </div>

              {!gcam ? (
                <div className="py-8 text-center border border-dashed border-slate-200 rounded-xl text-xs text-slate-500">
                  No Grad-CAM generated yet for {eyeSide}. Run DR Prediction first.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-slate-700 text-center">Original Fundus Image</div>
                      <div className="rounded-xl overflow-hidden bg-slate-950 h-56 flex items-center justify-center border border-slate-200">
                        {eye.image?.signed_url && (
                          <img src={eye.image.signed_url} alt={`${eyeSide} original`} className="max-h-56 object-contain" />
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-slate-700 text-center">Grad-CAM Heatmap</div>
                      <div className="rounded-xl overflow-hidden bg-slate-950 h-56 flex items-center justify-center border border-slate-200">
                        {gcam.heatmap_signed_url && (
                          <img src={gcam.heatmap_signed_url} alt={`${eyeSide} Grad-CAM heatmap`} className="max-h-56 object-contain" />
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold text-slate-700 text-center">Grad-CAM Overlay</div>
                      <div className="relative rounded-xl overflow-hidden bg-slate-950 h-56 flex items-center justify-center border border-slate-200">
                        {eye.image?.signed_url && (
                          <img src={eye.image.signed_url} alt={`${eyeSide} base`} className="max-h-56 object-contain" />
                        )}
                        {gcam.overlay_signed_url && (
                          <img
                            src={gcam.overlay_signed_url}
                            alt={`${eyeSide} Grad-CAM overlay`}
                            style={{ opacity: opacity / 100 }}
                            className="absolute inset-0 w-full h-full object-contain transition-opacity"
                          />
                        )}
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 bg-slate-50 rounded-lg p-3 border border-slate-200">
                    <strong>Target Layer:</strong> {gcam.target_layer || 'MobileNetV2 final conv'} — {gcam.explanation}
                  </p>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
