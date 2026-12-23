import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { translations } from './translations';

const LanguageContext = createContext(null);

export const languages = [
  { code: 'en', name: 'English' },
  { code: 'kn', name: 'ಕನ್ನಡ' },
  { code: 'hi', name: 'हिन्दी' },
  { code: 'te', name: 'తెలుగు' },
  { code: 'ta', name: 'தமிழ்' },
  { code: 'mr', name: 'मराठी' },
  { code: 'bn', name: 'বাংলা' }
];

const isLanguageCode = (value) => languages.some(({ code }) => code === value);

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const stored = localStorage.getItem('telecure_lang');
    return isLanguageCode(stored) ? stored : 'en';
  });

  const setLang = useCallback((next) => {
    const value = isLanguageCode(next) ? next : 'en';
    setLangState(value);
    localStorage.setItem('telecure_lang', value);
  }, []);

  const t = useCallback((key, params) => {
    const message =
      (typeof key === 'string' && translations[lang]?.[key]) ||
      (typeof key === 'string' && translations.en[key]) ||
      translations.en.translationUnavailable;
    return Object.entries(params || {}).reduce(
      (text, [name, value]) => text.split(`{${name}}`).join(String(value)),
      message
    );
  }, [lang]);
  const toggleLanguage = useCallback((next) => {
    if (next) {
      setLang(next);
      return;
    }
    const currentIndex = languages.findIndex(({ code }) => code === lang);
    setLang(languages[(currentIndex + 1) % languages.length].code);
  }, [lang, setLang]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo(
    () => ({ lang, setLang, toggleLanguage, t, languages }),
    [lang, setLang, toggleLanguage, t]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
