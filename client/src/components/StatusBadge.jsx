import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Globe,
  MessageSquare,
  PhoneCall,
  PhoneMissed,
  Radio,
  ShieldAlert,
  Stethoscope,
  XCircle
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';

export function UrgencyBadge({ urgency }) {
  const { t } = useLanguage();
  const config = {
    critical: {
      cls: 'bg-red-600 text-white border-red-700',
      icon: ShieldAlert,
      labelKey: 'urgencyCritical'
    },
    high: {
      cls: 'bg-amber-50 text-amber-900 border-amber-300',
      icon: AlertTriangle,
      labelKey: 'urgencyHigh'
    },
    moderate: {
      cls: 'bg-slate-100 text-slate-700 border-slate-300',
      icon: AlertCircle,
      labelKey: 'urgencyModerate'
    }
  };
  const item = config[urgency] || config.moderate;
  const Icon = item.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${item.cls}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{t(item.labelKey)}</span>
    </span>
  );
}

export function StatusBadge({ status }) {
  const { t } = useLanguage();
  const config = {
    pending: {
      cls: 'bg-slate-100 text-slate-700 border-slate-300',
      icon: Clock,
      labelKey: 'statusRequestReceived'
    },
    alerted: {
      cls: 'bg-amber-50 text-amber-900 border-amber-300',
      icon: Radio,
      labelKey: 'statusDoctorAlerted'
    },
    escalated: {
      cls: 'bg-amber-100 text-amber-950 border-amber-400',
      icon: AlertTriangle,
      labelKey: 'statusEscalated'
    },
    accepted: {
      cls: 'bg-teal-50 text-[#0F4C5C] border-teal-300',
      icon: CheckCircle2,
      labelKey: 'statusDoctorAccepted'
    },
    in_consultation: {
      cls: 'bg-sky-50 text-sky-900 border-sky-300',
      icon: Stethoscope,
      labelKey: 'statusConsultation'
    },
    resolved: {
      cls: 'bg-emerald-50 text-[#16A34A] border-emerald-300',
      icon: CheckCircle2,
      labelKey: 'statusResolved'
    },
    cancelled: {
      cls: 'bg-slate-100 text-slate-700 border-slate-300',
      icon: XCircle,
      labelKey: 'statusCancelled'
    },
    fallback_108: {
      cls: 'bg-red-600 text-white border-red-700',
      icon: PhoneCall,
      labelKey: 'statusFallback108'
    }
  };
  const item = config[status] || config.pending;
  const Icon = item.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${item.cls}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{t(item.labelKey)}</span>
    </span>
  );
}

export function SourceBadge({ source }) {
  const { t } = useLanguage();
  const config = {
    web: { labelKey: 'sourceWeb', icon: Globe, cls: 'bg-slate-50 text-slate-700 border-slate-200' },
    sms: {
      labelKey: 'sourceSms',
      icon: MessageSquare,
      cls: 'bg-indigo-50 text-indigo-800 border-indigo-200'
    },
    missed_call: {
      labelKey: 'sourceMissedCall',
      icon: PhoneMissed,
      cls: 'bg-amber-50 text-amber-900 border-amber-200'
    }
  };
  const item = config[source] || config.web;
  const Icon = item.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${item.cls}`}
    >
      <Icon className="w-3 h-3 shrink-0" />
      <span>{t(item.labelKey)}</span>
    </span>
  );
}

export default StatusBadge;
