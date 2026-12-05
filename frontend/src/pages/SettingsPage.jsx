import React, { useEffect, useState } from 'react';
import { Sliders, Save, CheckCircle2, Globe, Contrast, Type } from 'lucide-react';
import { getSettings, updateSettings } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLangA11y } from '../context/LanguageAccessibilityContext';
import { LANGUAGES } from '../utils/translations';

export default function SettingsPage() {
  const { role } = useAuth();
  const { language, setLanguage, fontSize, setFontSize, highContrast, setHighContrast } = useLangA11y();
  const [thresholds, setThresholds] = useState(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const canEditThresholds = role === 'admin' || role === 'doctor';

  useEffect(() => {
    getSettings()
      .then((res) => setThresholds(res.thresholds))
      .catch(() => {});
  }, []);

  const handleSaveThresholds = async () => {
    setMsg('');
    setErr('');
    setSaving(true);
    try {
      const res = await updateSettings(thresholds);
      setThresholds(res.thresholds);
      setMsg('Quality & bilateral thresholds updated.');
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings, Language & Accessibility</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Configure display language (English, Telugu, Hindi), accessibility controls, and IQA calibration thresholds.
        </p>
      </div>

      {/* Language & Accessibility */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-bold text-slate-900">Language & Accessibility</h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <label className="flex items-center gap-1.5 font-semibold text-slate-700 mb-1.5">
              <Globe className="w-3.5 h-3.5 text-violet-600" /> Language
            </label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} ({l.native})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="flex items-center gap-1.5 font-semibold text-slate-700 mb-1.5">
              <Type className="w-3.5 h-3.5 text-violet-600" /> Text Size
            </label>
            <select
              value={fontSize}
              onChange={(e) => setFontSize(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
            >
              <option value="sm">Small (14px)</option>
              <option value="md">Medium (16px Default)</option>
              <option value="lg">Large (18px)</option>
            </select>
          </div>

          <div>
            <label className="flex items-center gap-1.5 font-semibold text-slate-700 mb-1.5">
              <Contrast className="w-3.5 h-3.5 text-violet-600" /> Contrast Mode
            </label>
            <button
              type="button"
              onClick={() => setHighContrast(!highContrast)}
              className={`w-full px-3 py-2 rounded-lg border font-semibold ${
                highContrast ? 'bg-violet-600 text-white border-violet-600' : 'bg-slate-50 text-slate-700 border-slate-200'
              }`}
            >
              {highContrast ? 'High Contrast: ON' : 'High Contrast: OFF'}
            </button>
          </div>
        </div>
      </div>

      {/* IQA & Bilateral Thresholds */}
      {thresholds && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-violet-600" />
              <span>OpenCV IQA & Bilateral Thresholds</span>
            </h2>
            {canEditThresholds && (
              <button
                onClick={handleSaveThresholds}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-700 text-white text-xs font-semibold"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Thresholds'}</span>
              </button>
            )}
          </div>

          {msg && (
            <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" /> {msg}
            </div>
          )}
          {err && <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{err}</div>}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {[
              ['min_blur_var', 'Min Blur Laplacian Variance'],
              ['min_brightness', 'Min Mean Brightness'],
              ['max_brightness', 'Max Mean Brightness'],
              ['min_contrast', 'Min RMS Contrast'],
              ['min_quality_score', 'Min Composite IQA Score'],
              ['bilateral_asymmetry_threshold', 'Bilateral Asymmetry Alert Threshold'],
            ].map(([key, label]) => (
              <div key={key} className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
                <div className="flex justify-between">
                  <span className="font-semibold text-slate-700">{label}</span>
                  <span className="font-mono font-bold text-violet-700">{thresholds[key]}</span>
                </div>
                <input
                  type="number"
                  disabled={!canEditThresholds}
                  value={thresholds[key]}
                  onChange={(e) => setThresholds((prev) => ({ ...prev, [key]: Number(e.target.value) }))}
                  className="w-full px-2.5 py-1.5 rounded border border-slate-200 bg-white disabled:bg-slate-100"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
