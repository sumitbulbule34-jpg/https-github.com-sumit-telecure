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
  Stethoscope
} from 'lucide-react';

export function UrgencyBadge({ urgency }) {
  const config = {
    critical: {
      cls: 'bg-red-600 text-white border-red-700',
      icon: ShieldAlert,
      label: 'Critical'
    },
    high: {
      cls: 'bg-amber-50 text-amber-900 border-amber-300',
      icon: AlertTriangle,
      label: 'High'
    },
    moderate: {
      cls: 'bg-slate-100 text-slate-700 border-slate-300',
      icon: AlertCircle,
      label: 'Moderate'
    }
  };
  const item = config[urgency] || config.moderate;
  const Icon = item.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${item.cls}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{item.label}</span>
    </span>
  );
}

export function StatusBadge({ status }) {
  const config = {
    pending: {
      cls: 'bg-slate-100 text-slate-700 border-slate-300',
      icon: Clock,
      label: 'Request Received'
    },
    alerted: {
      cls: 'bg-amber-50 text-amber-900 border-amber-300',
      icon: Radio,
      label: 'Doctor Alerted'
    },
    escalated: {
      cls: 'bg-amber-100 text-amber-950 border-amber-400',
      icon: AlertTriangle,
      label: 'Escalated'
    },
    accepted: {
      cls: 'bg-teal-50 text-[#0F4C5C] border-teal-300',
      icon: CheckCircle2,
      label: 'Doctor Accepted'
    },
    in_consultation: {
      cls: 'bg-sky-50 text-sky-900 border-sky-300',
      icon: Stethoscope,
      label: 'In Consultation'
    },
    resolved: {
      cls: 'bg-emerald-50 text-[#16A34A] border-emerald-300',
      icon: CheckCircle2,
      label: 'Resolved'
    },
    fallback_108: {
      cls: 'bg-red-600 text-white border-red-700',
      icon: PhoneCall,
      label: '108 Fallback'
    }
  };
  const item = config[status] || config.pending;
  const Icon = item.icon;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${item.cls}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{item.label}</span>
    </span>
  );
}

export function SourceBadge({ source }) {
  const config = {
    web: { label: 'Web', icon: Globe, cls: 'bg-slate-50 text-slate-700 border-slate-200' },
    sms: {
      label: 'SMS',
      icon: MessageSquare,
      cls: 'bg-indigo-50 text-indigo-800 border-indigo-200'
    },
    missed_call: {
      label: 'Missed Call',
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
      <span>{item.label}</span>
    </span>
  );
}

export default StatusBadge;
