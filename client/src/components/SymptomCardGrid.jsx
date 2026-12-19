import {
  Baby,
  Bandage,
  Droplets,
  HeartPulse,
  ShieldAlert,
  Stethoscope,
  Thermometer,
  Wind
} from 'lucide-react';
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
          <button
            key={card.id}
            type="button"
            onClick={() => onToggle(card.id)}
            aria-pressed={selected}
            className={`min-h-[88px] p-3.5 rounded-xl border text-left flex flex-col justify-between gap-2 transition duration-150 ${
              selected
                ? card.redFlag
                  ? 'bg-red-50 border-[#DC2626] ring-2 ring-red-200 text-red-950'
                  : 'bg-teal-50 border-[#0F4C5C] ring-2 ring-teal-100 text-[#0F4C5C]'
                : 'bg-white border-[#E2E8F0] hover:border-slate-300 hover:bg-slate-50 text-[#334155]'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                  selected
                    ? card.redFlag
                      ? 'bg-[#DC2626] text-white'
                      : 'bg-[#0F4C5C] text-white'
                    : card.redFlag
                    ? 'bg-red-50 text-[#DC2626]'
                    : 'bg-slate-100 text-[#0F4C5C]'
                }`}
              >
                <Icon className="w-5 h-5" />
              </div>
              {card.redFlag && (
                <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-red-100 text-[#DC2626]">
                  {t('urgent')}
                </span>
              )}
            </div>
            <span className="text-xs sm:text-sm font-semibold leading-snug">{t(card.labelKey)}</span>
          </button>
        );
      })}
    </div>
  );
}
