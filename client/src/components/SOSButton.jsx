import { Siren } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLanguage } from '../i18n/LanguageContext';

export default function SOSButton({ onClick, disabled = false }) {
  const { t } = useLanguage();

  return (
    <div className="flex flex-col items-center text-center gap-3">
      <div className="relative flex items-center justify-center py-4">
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute h-44 w-44 rounded-full border-2 border-red-400 sm:h-48 sm:w-48"
          animate={{ scale: [1, 1.28], opacity: [0.45, 0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut' }}
        />
        <motion.span
          aria-hidden="true"
          className="pointer-events-none absolute h-44 w-44 rounded-full border border-red-300 sm:h-48 sm:w-48"
          animate={{ scale: [1, 1.28], opacity: [0.3, 0] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeOut', delay: 1.1 }}
        />
        <motion.button
          type="button"
          disabled={disabled}
          onClick={onClick}
          aria-label={`${t('sosButtonLabel')} — ${t('sosButtonSub')}`}
          whileTap={{ scale: 0.97 }}
          className="sos-breathing group relative z-10 flex h-44 w-44 flex-col items-center justify-center gap-1.5 rounded-full border-4 border-red-200 bg-[#DC2626] text-white transition-colors duration-200 hover:bg-red-700 disabled:opacity-60 sm:h-48 sm:w-48"
        >
          <Siren className="h-11 w-11 text-white sm:h-12 sm:w-12" strokeWidth={2.2} />
          <span className="text-3xl font-extrabold leading-none tracking-tight sm:text-4xl">
            {t('sosButtonLabel')}
          </span>
          <span className="px-4 text-xs font-semibold leading-tight text-red-100">
            {t('sosButtonSub')}
          </span>
        </motion.button>
      </div>
      <p className="text-xs text-[#64748B] max-w-xs">{t('sosSafeNote')}</p>
    </div>
  );
}
