import { Siren } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export default function SOSButton({ onClick, disabled = false }) {
  const { t } = useLanguage();

  return (
    <div className="flex flex-col items-center text-center gap-3">
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        aria-label={`${t('sosButtonLabel')} — ${t('sosButtonSub')}`}
        className="sos-breathing group relative w-44 h-44 sm:w-48 sm:h-48 rounded-full bg-[#DC2626] hover:bg-red-700 active:scale-[0.98] text-white flex flex-col items-center justify-center gap-1.5 border-4 border-red-200 transition-transform duration-200 disabled:opacity-60"
      >
        <Siren className="w-11 h-11 sm:w-12 sm:h-12 text-white" strokeWidth={2.2} />
        <span className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-none">
          {t('sosButtonLabel')}
        </span>
        <span className="text-xs font-semibold text-red-100 px-4 leading-tight">
          {t('sosButtonSub')}
        </span>
      </button>
      <p className="text-xs text-[#64748B] max-w-xs">{t('sosSafeNote')}</p>
    </div>
  );
}
