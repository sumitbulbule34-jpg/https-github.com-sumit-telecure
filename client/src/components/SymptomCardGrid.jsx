import {
  Baby,
  Bandage,
  CheckCircle2,
  Droplets,
  HeartPulse,
  ShieldAlert,
  Stethoscope,
  Thermometer,
  Wind
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { SYMPTOM_CARDS } from '../utils/constants';
import { useLanguage } from '../i18n/LanguageContext';

const ICONS = {
  HeartPulse,
  Wind,
  Thermometer,
  Bandage,
  Droplets,
  ShieldAlert,
  Baby,
  Stethoscope
};

export default function SymptomCardGrid({ selectedTags = [], onToggle }) {
  const { t } = useLanguage();

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {SYMPTOM_CARDS.map((card) => {
        const Icon = ICONS[card.icon] || HeartPulse;
        const selected = selectedTags.includes(card.id);
        return (
          <motion.button
            key={card.id}
            type="button"
            onClick={() => onToggle(card.id)}
            aria-pressed={selected}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.97 }}
            animate={{ scale: selected ? 1.02 : 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className={`flex min-h-[116px] flex-col justify-between gap-3 rounded-2xl border p-4 text-left transition-colors duration-150 sm:min-h-[128px] ${
              selected
                ? card.redFlag
                  ? 'border-[#DC2626] bg-red-50 text-red-950 shadow-md ring-2 ring-red-200'
                  : 'border-[#0F4C5C] bg-teal-50 text-[#0F4C5C] shadow-md ring-2 ring-teal-100'
                : 'border-[#CBD5E1] bg-white text-[#334155] shadow-sm hover:border-[#0F4C5C] hover:shadow-md'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl ${
                  selected
                    ? card.redFlag
                      ? 'bg-[#DC2626] text-white'
                      : 'bg-[#0F4C5C] text-white'
                    : card.redFlag
                    ? 'bg-red-50 text-[#DC2626]'
                    : 'bg-slate-100 text-[#0F4C5C]'
                }`}
              >
                <Icon className="h-6 w-6" strokeWidth={2.2} />
              </div>
              <div className="flex items-center gap-1.5">
                {card.redFlag && (
                  <span className="rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#DC2626]">
                    {t('urgent')}
                  </span>
                )}
                <AnimatePresence>
                  {selected && (
                    <motion.span
                      key="selected"
                      initial={{ scale: 0.65, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.65, opacity: 0 }}
                      className={`flex h-6 w-6 items-center justify-center rounded-full ${
                        card.redFlag ? 'bg-[#DC2626] text-white' : 'bg-[#0F4C5C] text-white'
                      }`}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </div>
            <span className="text-sm font-bold leading-snug sm:text-base">{t(card.labelKey)}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
