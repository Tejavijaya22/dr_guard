import React from 'react';
import { Info, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useLangA11y } from '../context/LanguageAccessibilityContext';

export default function SmartGuidancePanel({ qualityResult = null }) {
  const { t } = useLangA11y();
  const guidanceItems = t('guidance.items');

  const showRetake = qualityResult && !qualityResult.can_proceed;

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
      <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
        <Info className="w-4 h-4 text-violet-600" />
        <span>{t('guidance.title')}</span>
      </div>

      <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-slate-600">
        {Array.isArray(guidanceItems) &&
          guidanceItems.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
              <CheckCircle2 className="w-3.5 h-3.5 text-violet-600 shrink-0 mt-0.5" />
              <span>{item}</span>
            </li>
          ))}
      </ul>

      {showRetake && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            <span>Targeted Retake Guidance (Based on OpenCV IQA)</span>
          </div>
          {qualityResult.rejection_reason && (
            <p className="text-xs text-amber-800">{qualityResult.rejection_reason}</p>
          )}
          {qualityResult.corrective_actions?.length > 0 && (
            <ul className="list-disc list-inside text-xs text-amber-900 space-y-0.5">
              {qualityResult.corrective_actions.map((act, i) => (
                <li key={i}>{act}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
