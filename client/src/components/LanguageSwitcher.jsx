import { Globe } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export default function LanguageSwitcher({ variant = 'light' }) {
  const { lang, setLang } = useLanguage();
  const isDark = variant === 'dark';

  return (
    <div
      role="group"
      aria-label="Language selector"
      className={`inline-flex items-center rounded-lg p-0.5 border text-xs font-semibold transition ${
        isDark
          ? 'bg-white/10 border-white/20 text-white'
          : 'bg-slate-100 border-slate-200 text-slate-700'
      }`}
    >
      <Globe className={`w-3.5 h-3.5 mx-1.5 ${isDark ? 'text-teal-200' : 'text-[#0F4C5C]'}`} />
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`px-2 py-1 rounded-md transition ${
          lang === 'en'
            ? isDark
              ? 'bg-white text-[#0F4C5C]'
              : 'bg-white text-[#0F4C5C] shadow-sm'
            : 'opacity-75 hover:opacity-100'
        }`}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('kn')}
        className={`px-2 py-1 rounded-md transition ${
          lang === 'kn'
            ? isDark
              ? 'bg-white text-[#0F4C5C]'
              : 'bg-white text-[#0F4C5C] shadow-sm'
            : 'opacity-75 hover:opacity-100'
        }`}
      >
        ಕನ್ನಡ
      </button>
    </div>
  );
}
