import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, MapPin, Timer, XCircle } from 'lucide-react';
import { SourceBadge, UrgencyBadge } from './StatusBadge';

export default function DoctorAlertModal({ alertData, onAccept, onDecline, busy }) {
  const [secondsLeft, setSecondsLeft] = useState(20);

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

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`modal-enter bg-white rounded-xl border-2 max-w-lg w-full shadow-2xl overflow-hidden ${
          isCritical ? 'border-[#DC2626]' : 'border-[#F59E0B]'
        }`}
      >
        <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                isCritical ? 'bg-[#DC2626]' : 'bg-[#F59E0B]'
              }`}
            >
              <AlertTriangle className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold leading-tight">Incoming Emergency Alert</h2>
              <p className="text-xs text-slate-300">
                Case #{em._id?.slice(-6).toUpperCase()} • Immediate response required
              </p>
            </div>
          </div>

          <div
            className={`px-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 ${
              secondsLeft <= 7 ? 'bg-[#DC2626] text-white' : 'bg-white/15 text-white'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            <span>{secondsLeft}s</span>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UrgencyBadge urgency={em.urgency} />
              <SourceBadge source={em.source} />
            </div>
            {typeof distanceKm === 'number' && Number.isFinite(distanceKm) && (
              <span className="text-xs font-bold text-[#0F4C5C] bg-teal-50 px-2.5 py-1 rounded-full border border-teal-200">
                {distanceKm} km away
              </span>
            )}
          </div>

          <div className="bg-[#F5F8FA] border border-[#E2E8F0] rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-slate-900">{patientName}</span>
              <span className="text-[11px] text-[#64748B] inline-flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {em.createdAt ? new Date(em.createdAt).toLocaleTimeString() : 'Just now'}
              </span>
            </div>
            <p className="text-sm font-semibold text-slate-900">{em.symptoms}</p>
            {em.triageReason && (
              <p className="text-xs font-medium text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                {em.triageReason}
              </p>
            )}
            <div className="text-xs text-[#64748B] flex items-center gap-1.5 pt-1">
              <MapPin className="w-3.5 h-3.5 text-[#0F4C5C] shrink-0" />
              <span>{em.location?.address || 'Rural Karnataka'}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => onDecline(em._id)}
              className="min-h-[46px] rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 text-slate-700 font-semibold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <XCircle className="w-4 h-4 text-slate-500" />
              Decline
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onAccept(em._id)}
              className="min-h-[46px] rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
            >
              <CheckCircle2 className="w-4 h-4" />
              {busy ? 'Claiming...' : 'Accept Case'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
