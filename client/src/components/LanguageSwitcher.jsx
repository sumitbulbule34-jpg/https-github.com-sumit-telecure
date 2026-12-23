import { Globe } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export default function LanguageSwitcher({ variant = 'light', compact = false }) {
  const { lang, setLang, languages, t } = useLanguage();
  const isDark = variant === 'dark';

  return (
    <label
      className={`inline-flex min-w-0 items-center gap-1.5 border px-2 py-1.5 text-xs font-semibold transition ${
        isDark
          ? 'border-white/30 bg-white/10 text-white'
          : 'border-[#0D1B1E]/20 bg-[#F6F7F4] text-[#0D1B1E]'
      }`}
    >
      <Globe className={`h-3.5 w-3.5 shrink-0 ${isDark ? 'text-teal-200' : 'text-[#0F4C5C]'}`} />
      <span className="sr-only">{t('languageSelectorLabel')}</span>
      <select
        aria-label={t('languageSelectorLabel')}
        value={lang}
        onChange={(event) => setLang(event.target.value)}
        className={`max-w-[118px] min-w-0 cursor-pointer appearance-none bg-transparent pr-1 text-xs font-bold focus:outline-none ${
          compact ? 'sm:max-w-[132px]' : ''
        }`}
      >
        {languages.map(({ code, name }) => (
          <option key={code} value={code} className="bg-white text-[#0D1B1E]">
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
