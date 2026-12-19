import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Ambulance, ChevronDown, ChevronUp, MapPin, MessageSquare, Stethoscope } from 'lucide-react';
import { motion } from 'framer-motion';
import { SourceBadge, StatusBadge, UrgencyBadge } from './StatusBadge';
import EmergencyTimeline from './EmergencyTimeline';
import { useLanguage } from '../i18n/LanguageContext';
import CancelEmergencyAction from './CancelEmergencyAction';
import AmbulanceProgress from './AmbulanceProgress';

function formatElapsedSince(dateStr, t) {
  if (!dateStr) return '';
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(dateStr).getTime()) / 60000));
  if (diffMin < 1) return t('justNow');
  if (diffMin < 60) return t('minutesAgo', { count: diffMin });
  const hrs = Math.floor(diffMin / 60);
  return t('hoursMinutesAgo', { hours: hrs, minutes: diffMin % 60 });
}

function formatAmbulanceStatus(status, t) {
  const statusKey = {
    requested: 'ambulanceStatusRequested',
    en_route: 'ambulanceStatusEnRoute',
    arrived: 'ambulanceStatusArrived'
  }[status];
  return statusKey ? t(statusKey) : status.replace('_', ' ');
}

export default function EmergencyCard({
  emergency,
  showProgressStepper = false,
  actionSlot = null,
  onSelectFallback = null,
  onEmergencyCancelled = null
}) {
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState(false);

  const patientName =
    emergency.patientId?.name || emergency.assistedPatientInfo?.name || t('telecurePatient');
  const isLive = !['resolved', 'cancelled'].includes(emergency.status);

  return (
    <div
      className={`bg-white rounded-xl border shadow-sm p-4 sm:p-5 space-y-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        emergency.status === 'fallback_108'
          ? 'border-red-300'
          : ['alerted', 'escalated'].includes(emergency.status)
          ? 'border-amber-300'
          : 'border-[#E2E8F0]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <UrgencyBadge urgency={emergency.urgency} />
          <StatusBadge status={emergency.status} />
          <SourceBadge source={emergency.source} />
          <span className="text-[11px] font-mono text-[#64748B] px-1.5 py-0.5 bg-slate-100 rounded">
            #{emergency._id?.slice(-6).toUpperCase()}
          </span>
        </div>
        <span className="text-xs text-[#64748B]" title={new Date(emergency.createdAt).toLocaleString()}>
          {isLive && (
            <motion.span
              aria-label={t('live')}
              className="mr-1.5 inline-block h-2 w-2 rounded-full bg-teal-500 align-middle"
              animate={{ opacity: [1, 0.55, 1] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
          {formatElapsedSince(emergency.createdAt, t)}
        </span>
      </div>

      {showProgressStepper && (
        <div className="pt-1 pb-2 border-b border-slate-100">
          <EmergencyTimeline status={emergency.status} showStepper timeline={[]} />
        </div>
      )}

      <div className="space-y-1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900">{patientName}</h3>
          {emergency.assistedPatientInfo?.phone && (
            <span className="text-xs text-[#64748B] font-medium">
              {emergency.assistedPatientInfo.phone}
            </span>
          )}
        </div>
        <p className="text-sm font-medium text-[#334155]">{emergency.symptoms}</p>
        {emergency.triageReason && (
          <p className="text-xs text-[#64748B]">{emergency.triageReason}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-4 text-xs text-[#64748B]">
        <span className="inline-flex items-center gap-1">
          <MapPin className="w-3.5 h-3.5 text-[#0F4C5C]" />
          {emergency.location?.address || t('ruralKarnataka')}
        </span>
        {emergency.assignedDoctorId && (
          <span className="inline-flex items-center gap-1 font-semibold text-[#0F4C5C]">
            <Stethoscope className="w-3.5 h-3.5" />
            Dr. {emergency.assignedDoctorId.name}
          </span>
        )}
      </div>

      {emergency.ambulance && (
        <div className="space-y-3 rounded-lg border border-teal-200 bg-teal-50/70 p-3 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F4C5C]">
              <Ambulance className="w-4 h-4" />
              {emergency.ambulance.vehicleNumber} ({emergency.ambulance.driverName})
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white border border-teal-300 font-bold uppercase text-[10px] text-[#0F4C5C]">
              {formatAmbulanceStatus(emergency.ambulance.status, t)}
            </span>
          </div>
          <AmbulanceProgress status={emergency.ambulance.status} />
        </div>
      )}

      {emergency.status === 'fallback_108' && onSelectFallback && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-red-900">
            {t('fallbackCardMessage')}
          </span>
          <button
            type="button"
            onClick={() => onSelectFallback(emergency)}
            className="px-3 py-1.5 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold"
          >
            {t('fallbackGuidance')}
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-2">
          {emergency.status !== 'cancelled' && (
            <Link
              to={`/consultation/${emergency._id}`}
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#0F4C5C] hover:bg-[#164E63] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              {t('openConsultation')}
            </Link>
          )}
          <CancelEmergencyAction emergency={emergency} onCancelled={onEmergencyCancelled} />
          {actionSlot}
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#E2E8F0] hover:bg-slate-50 text-xs font-medium text-[#64748B] inline-flex items-center gap-1"
        >
          <span>{t('auditTimeline')}</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="pt-3 border-t border-slate-100">
          <EmergencyTimeline timeline={emergency.auditTimeline} />
        </div>
      )}
    </div>
  );
}
