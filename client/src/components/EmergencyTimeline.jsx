import { Check, Clock, PhoneCall } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useLanguage } from '../i18n/LanguageContext';

const EVENT_LABEL_KEYS = {
  CREATED: 'eventCreated',
  ALERTED: 'eventAlerted',
  ESCALATED: 'statusEscalated',
  ACCEPTED: 'statusDoctorAccepted',
  DECLINED: 'eventDeclined',
  CONSULTATION_STARTED: 'eventConsultationStarted',
  RESOLVED: 'statusResolved',
  PRESCRIPTION_ISSUED: 'eventPrescriptionIssued',
  AMBULANCE_REQUESTED: 'eventAmbulanceRequested',
  ALERT_TIMEOUT: 'eventAlertTimeout',
  FALLBACK_108: 'statusFallback108',
  DEMO_FALLBACK_108: 'statusFallback108',
  CANCELLED: 'statusCancelled'
};

const ACTOR_ROLE_KEYS = {
  patient: 'rolePatient',
  doctor: 'roleDoctor',
  worker: 'roleWorker',
  admin: 'roleAdmin',
  system: 'roleSystem'
};

function getStepIndex(status) {
  switch (status) {
    case 'pending':
      return 1;
    case 'alerted':
    case 'escalated':
      return 2;
    case 'accepted':
      return 3;
    case 'in_consultation':
      return 4;
    case 'resolved':
      return 5;
    case 'fallback_108':
      return 2;
    default:
      return 0;
  }
}

export function EmergencyProgressSteps({ status }) {
  const { t } = useLanguage();
  if (status === 'cancelled') {
    return (
      <div className="text-sm font-semibold text-slate-700" role="status">
        {t('statusCancelled')}
      </div>
    );
  }
  const activeIndex = getStepIndex(status);
  const isFallback = status === 'fallback_108';

  const steps = [
    { key: 'pending', label: t('statusRequestReceived') },
    { key: 'finding', label: t('statusFindingDoctor') },
    { key: 'alerted', label: isFallback ? t('statusFallback108') : t('statusDoctorAlerted') },
    { key: 'accepted', label: t('statusDoctorAccepted') },
    { key: 'in_consultation', label: t('statusConsultation') },
    { key: 'resolved', label: t('statusResolved') }
  ];

  return (
    <div className="w-full overflow-x-auto pb-1">
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 min-w-[420px]">
        {steps.map((step, idx) => {
          const completed = idx < activeIndex || (status === 'resolved' && idx === 5);
          const current = idx === activeIndex && status !== 'resolved';
          const fallbackHighlight = isFallback && idx === 2;

          return (
            <div key={step.key} className="flex flex-col items-center text-center gap-1.5">
              <div
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border transition ${
                  fallbackHighlight
                    ? 'bg-[#DC2626] border-red-700 text-white'
                    : completed
                    ? 'bg-[#16A34A] border-emerald-700 text-white'
                    : current
                    ? 'bg-[#0F4C5C] border-[#164E63] text-white ring-4 ring-teal-100'
                    : 'bg-slate-100 border-slate-300 text-slate-500'
                }`}
              >
                {fallbackHighlight ? (
                  <PhoneCall className="w-3.5 h-3.5" />
                ) : completed ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  idx + 1
                )}
              </div>
              <span
                className={`text-[11px] leading-tight font-medium ${
                  fallbackHighlight
                    ? 'text-[#DC2626] font-bold'
                    : current || completed
                    ? 'text-slate-900 font-semibold'
                    : 'text-[#64748B]'
                }`}
              >
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function EmergencyTimeline({ timeline = [], status, showStepper = false }) {
  const { t } = useLanguage();

  return (
    <div className="space-y-4">
      {showStepper && status && <EmergencyProgressSteps status={status} />}

      {!timeline || timeline.length === 0 ? (
        <p className="text-xs text-[#64748B]">{t('noTimelineEvents')}</p>
      ) : (
        <ol className="relative border-s-2 border-[#E2E8F0] ms-3 space-y-3">
          <AnimatePresence initial={false}>
            {timeline.map((entry, idx) => {
              const isCritical =
                entry.event === 'FALLBACK_108' ||
                entry.event === 'DEMO_FALLBACK_108' ||
                entry.event === 'ALERT_TIMEOUT';
              const isSuccess = entry.event === 'RESOLVED' || entry.event === 'ACCEPTED';
              return (
                <motion.li
                  key={`${entry.event}-${idx}`}
                  layout
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -8 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                  className="ms-5"
                >
                  <span
                    className={`absolute flex items-center justify-center w-6 h-6 rounded-full -start-3 ring-4 ring-white ${
                      isCritical
                        ? 'bg-[#DC2626] text-white'
                        : isSuccess
                        ? 'bg-[#16A34A] text-white'
                        : 'bg-[#0F4C5C] text-white'
                    }`}
                  >
                    <Clock className="w-3 h-3" />
                  </span>
                  <div className="bg-slate-50 border border-[#E2E8F0] rounded-lg p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-slate-800">
                        {EVENT_LABEL_KEYS[entry.event]
                          ? t(EVENT_LABEL_KEYS[entry.event])
                          : entry.event.replace(/_/g, ' ')}
                      </span>
                      <span className="text-[11px] text-[#64748B]">
                        {entry.timestamp ? new Date(entry.timestamp).toLocaleTimeString() : ''}
                      </span>
                    </div>
                    <p className="text-xs text-[#334155] mt-1 leading-relaxed">
                      {entry.event === 'CANCELLED' ? t('cancelRequestAuditNote') : entry.note}
                    </p>
                    <p className="text-[11px] text-[#64748B] mt-1">
                      {`${entry.actorName} (${
                        ACTOR_ROLE_KEYS[entry.actorRole]
                          ? t(ACTOR_ROLE_KEYS[entry.actorRole])
                          : entry.actorRole
                      })`}
                    </p>
                  </div>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
      )}
    </div>
  );
}
