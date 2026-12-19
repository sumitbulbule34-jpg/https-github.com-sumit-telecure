import { motion } from 'framer-motion';
import { Check } from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

const STAGES = [
  { status: 'requested', labelKey: 'ambulanceStatusRequested' },
  { status: 'en_route', labelKey: 'ambulanceStatusEnRoute' },
  { status: 'arrived', labelKey: 'ambulanceStatusArrived' }
];

export default function AmbulanceProgress({ status }) {
  const { t } = useLanguage();
  const activeIndex = STAGES.findIndex((stage) => stage.status === status);

  if (activeIndex < 0) return null;

  const progress = (activeIndex / (STAGES.length - 1)) * 100;

  return (
    <div className="space-y-2.5" role="group" aria-label={t(STAGES[activeIndex].labelKey)}>
      <div className="relative grid grid-cols-3">
        <div className="absolute left-[16.67%] right-[16.67%] top-3 h-1 rounded-full bg-slate-200">
          <motion.div
            className="h-full rounded-full bg-[#0F4C5C]"
            initial={false}
            animate={{ width: `${progress}%` }}
            transition={{ type: 'spring', stiffness: 110, damping: 22 }}
          />
        </div>
        {STAGES.map((stage, index) => {
          const complete = index <= activeIndex;
          return (
            <div
              key={stage.status}
              className="relative z-10 flex flex-col items-center gap-1.5 text-center"
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full border-2 text-[10px] font-bold transition-colors ${
                  complete
                    ? 'border-[#0F4C5C] bg-[#0F4C5C] text-white'
                    : 'border-slate-300 bg-white text-slate-500'
                }`}
              >
                {index < activeIndex ? <Check className="h-3.5 w-3.5" /> : index + 1}
              </span>
              <span
                className={`text-[10px] leading-tight sm:text-[11px] ${
                  index === activeIndex
                    ? 'font-bold text-[#0F4C5C]'
                    : complete
                    ? 'font-medium text-slate-700'
                    : 'text-[#64748B]'
                }`}
              >
                {t(stage.labelKey)}
              </span>
            </div>
          );
        })}
      </div>
      <div
        className="sr-only"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        aria-valuetext={t(STAGES[activeIndex].labelKey)}
      />
    </div>
  );
}
