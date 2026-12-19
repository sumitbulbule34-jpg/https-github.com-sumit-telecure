import { PhoneCall, ShieldAlert, X } from 'lucide-react';
import { FIRST_AID_CARDS } from '../utils/constants';
import { useLanguage } from '../i18n/LanguageContext';

export default function Fallback108Modal({ emergency, onClose }) {
  const { t } = useLanguage();
  if (!emergency) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border-2 border-red-600 max-w-2xl w-full shadow-2xl overflow-hidden my-6">
        <div className="bg-red-600 text-white px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-7 h-7 shrink-0" />
            <div>
              <h2 className="text-lg sm:text-xl font-bold">{t('fallback108Title')}</h2>
              <p className="text-xs text-red-100">
                {t('caseId')}: {emergency._id?.slice(-6).toUpperCase()} •{' '}
                {emergency.location?.address || t('ruralKarnataka')}
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg bg-white/15 hover:bg-white/25"
              aria-label={t('close')}
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="p-6 space-y-5">
          <p className="text-slate-700 text-sm sm:text-base leading-relaxed">
            {t('fallback108Desc')}
          </p>

          <a
            href="tel:108"
            className="w-full min-h-[56px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-lg font-extrabold flex items-center justify-center gap-3 shadow-md transition"
          >
            <PhoneCall className="w-6 h-6" />
            {t('call108Now')} (108)
          </a>

          <div className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
              {t('immediateFirstAidGuidance')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-64 overflow-y-auto pr-1">
              {FIRST_AID_CARDS.map((card) => (
                <div
                  key={card.id}
                  className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-slate-800 whitespace-pre-line"
                >
                  <div className="font-bold text-amber-950 mb-1">
                    {t(`firstAidTitle_${card.id}`)}
                  </div>
                  {card.steps}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
