import React, { createContext, useContext, useEffect, useState } from 'react';
import { getTranslation } from '../utils/translations';

const LanguageAccessibilityContext = createContext(null);

export function LanguageAccessibilityProvider({ children }) {
  const [language, setLanguage] = useState(() => localStorage.getItem('drguard_lang') || 'en');
  const [fontSize, setFontSize] = useState(() => localStorage.getItem('drguard_font') || 'md');
  const [highContrast, setHighContrast] = useState(() => localStorage.getItem('drguard_contrast') === 'true');
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    localStorage.setItem('drguard_lang', language);
  }, [language]);

  useEffect(() => {
    localStorage.setItem('drguard_font', fontSize);
    const root = document.documentElement;
    root.classList.remove('font-size-sm', 'font-size-md', 'font-size-lg');
    root.classList.add(`font-size-${fontSize}`);
  }, [fontSize]);

  useEffect(() => {
    localStorage.setItem('drguard_contrast', String(highContrast));
    const root = document.documentElement;
    if (highContrast) {
      root.classList.add('high-contrast');
    } else {
      root.classList.remove('high-contrast');
    }
  }, [highContrast]);

  const t = (path) => getTranslation(language, path);

  const speak = (text) => {
    if (!('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language === 'te' ? 'te-IN' : language === 'hi' ? 'hi-IN' : 'en-US';
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  };

  return (
    <LanguageAccessibilityContext.Provider
      value={{
        language,
        setLanguage,
        fontSize,
        setFontSize,
        highContrast,
        setHighContrast,
        t,
        speak,
        stopSpeaking,
        speaking,
      }}
    >
      {children}
    </LanguageAccessibilityContext.Provider>
  );
}

export function useLangA11y() {
  const ctx = useContext(LanguageAccessibilityContext);
  if (!ctx) throw new Error('useLangA11y must be used inside LanguageAccessibilityProvider');
  return ctx;
}
