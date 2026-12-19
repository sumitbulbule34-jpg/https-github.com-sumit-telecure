import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { translations } from './translations';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('telecure_lang') || 'en');

  const toggleLanguage = useCallback((next) => {
    const value = next || (lang === 'en' ? 'kn' : 'en');
    setLang(value);
    localStorage.setItem('telecure_lang', value);
  }, [lang]);

  const t = useCallback((key, params) => {
    const message = translations[lang]?.[key] || translations.en[key] || key;
    return Object.entries(params || {}).reduce(
      (text, [name, value]) => text.split(`{${name}}`).join(String(value)),
      message
    );
  }, [lang]);
  const value = useMemo(
    () => ({ lang, setLang: toggleLanguage, toggleLanguage, t }),
    [lang, toggleLanguage, t]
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
