import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Clock, MapPin, XCircle } from 'lucide-react';
import { SourceBadge, UrgencyBadge } from './StatusBadge';
import { useLanguage } from '../i18n/LanguageContext';

const RING_RADIUS = 23;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export default function DoctorAlertModal({ alertData, onAccept, onDecline, busy }) {
  const { t } = useLanguage();
  const [secondsLeft, setSecondsLeft] = useState(20);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!alertData?.alertExpiresAt && !alertData?.emergency?.alertExpiresAt) return;
    const expiry = new Date(
      alertData.alertExpiresAt || alertData.emergency.alertExpiresAt
    ).getTime();

    const updateTimer = () => {
      const diff = Math.max(0, Math.ceil((expiry - Date.now()) / 1000));
      setSecondsLeft(diff);
    };
    updateTimer();
    const id = setInterval(updateTimer, 500);
    return () => clearInterval(id);
  }, [alertData]);

  if (!alertData) return null;
  const em = alertData.emergency || alertData;
  const distanceKm = alertData.distanceKm ?? em.distanceKm;
  const patientName =
    em.patientId?.name || em.assistedPatientInfo?.name || 'Rural Emergency Patient';
  const isCritical = em.urgency === 'critical';
  const countdownProgress = Math.min(1, Math.max(0, secondsLeft / 20));
  const countdownColor =
    secondsLeft <= 5 ? '#DC2626' : secondsLeft <= 10 ? '#F59E0B' : '#0F4C5C';
  const shouldPulseCountdown = secondsLeft <= 5 && !prefersReducedMotion;

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.18, ease: 'easeOut' }}
    >
      <motion.div
        className={`w-full max-w-lg overflow-hidden rounded-2xl border-2 bg-white shadow-2xl ${
          isCritical ? 'border-[#DC2626]' : 'border-[#F59E0B]'
        }`}
        initial={{ opacity: 0, y: 10, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.22, ease: 'easeOut' }}
      >
        <div className="flex items-center justify-between gap-3 bg-slate-900 px-5 py-4 text-white">
          <div className="flex items-center gap-3">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                isCritical ? 'bg-[#DC2626]' : 'bg-[#F59E0B]'
              }`}
            >
              <AlertTriangle className="h-5 w-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold leading-tight">{t('doctorIncomingAlert')}</h2>
              <p className="text-xs text-slate-300">
                Case #{em._id?.slice(-6).toUpperCase()} • {t('doctorImmediateResponse')}
              </p>
            </div>
          </div>

          <div
            className="relative flex h-14 w-14 shrink-0 items-center justify-center"
            role="timer"
            aria-label={`${secondsLeft} ${t('doctorSecondsAutoEscalation')}`}
          >
            <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 56 56">
              <circle
                cx="28"
                cy="28"
                r={RING_RADIUS}
                fill="none"
                stroke="rgba(255,255,255,0.2)"
                strokeWidth="4"
              />
              <motion.circle
                cx="28"
                cy="28"
                r={RING_RADIUS}
                fill="none"
                stroke={countdownColor}
                strokeWidth="4"
                strokeLinecap="round"
                strokeDasharray={RING_CIRCUMFERENCE}
                initial={{ strokeDashoffset: 0 }}
                animate={{
                  strokeDashoffset: RING_CIRCUMFERENCE * (1 - countdownProgress),
                  opacity: shouldPulseCountdown ? [1, 0.5, 1] : 1
                }}
                transition={{
                  strokeDashoffset: { duration: 0.45, ease: 'linear' },
                  opacity: shouldPulseCountdown
                    ? { duration: 0.65, repeat: Infinity, ease: 'easeInOut' }
                    : { duration: 0.15 }
                }}
              />
            </svg>
            <span className="text-sm font-extrabold tabular-nums">{secondsLeft}s</span>
          </div>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UrgencyBadge urgency={em.urgency} />
              <SourceBadge source={em.source} />
            </div>
            {typeof distanceKm === 'number' && Number.isFinite(distanceKm) && (
              <span className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-bold text-[#0F4C5C]">
                {distanceKm} {t('doctorDistanceAway')}
              </span>
            )}
          </div>

          <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F5F8FA] p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-900">{patientName}</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B]">
                <Clock className="h-3 w-3" />
                {em.createdAt ? new Date(em.createdAt).toLocaleTimeString() : 'Just now'}
              </span>
            </div>
            <p className="text-sm font-semibold text-slate-900">{em.symptoms}</p>
            {em.triageReason && (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-900">
                {em.triageReason}
              </p>
            )}
            <div className="flex items-center gap-1.5 pt-1 text-xs text-[#64748B]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#0F4C5C]" />
              <span>{em.location?.address || 'Rural Karnataka'}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <motion.button
              type="button"
              disabled={busy}
              onClick={() => onDecline(em._id)}
              whileTap={{ scale: 0.97 }}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <XCircle className="h-4 w-4 text-slate-500" />
              {t('doctorDecline')}
            </motion.button>
            <motion.button
              type="button"
              disabled={busy}
              onClick={() => onAccept(em._id)}
              whileTap={{ scale: 0.97 }}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#16A34A] text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              {busy ? t('doctorClaiming') : t('doctorAcceptCase')}
            </motion.button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
