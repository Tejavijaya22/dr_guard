import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { useLangA11y } from '../context/LanguageAccessibilityContext';

export default function DisclaimerBanner({ compact = false }) {
  const { t } = useLangA11y();

  return (
    <div
      role="note"
      className="flex items-start gap-3 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200/90 text-amber-950 text-xs shadow-xs"
    >
      <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
      <p className="leading-relaxed">
        <span className="font-bold">Medical & Research Disclaimer: </span>
        {compact ? t('disclaimerShort') : t('disclaimerFull')}
      </p>
    </div>
  );
}
