import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Loader2,
  MessageSquare,
  PhoneMissed,
  Radio,
  Send,
  Smartphone
} from 'lucide-react';
import api from '../services/api';
import { useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../context/ToastContext';
import { StatusBadge, UrgencyBadge } from './StatusBadge';

export default function SmsSimulatorWidget({ onCreated }) {
  const { t } = useLanguage();
  const { pushToast } = useToast();
  const getUrgencyLabel = (urgency) => {
    const keyByUrgency = {
      critical: 'urgencyCritical',
      high: 'urgencyHigh',
      moderate: 'urgencyModerate'
    };
    return t(keyByUrgency[String(urgency).toLowerCase()] || 'urgent');
  };

  const [smsPhone, setSmsPhone] = useState('+91-9845001122');
  const [smsPatientName, setSmsPatientName] = useState('Ramaiah K.');
  const [smsText, setSmsText] = useState('SOS 13.112 77.601 CHEST PAIN');

  const [missedPhone, setMissedPhone] = useState('+91-9740556677');
  const [missedName, setMissedName] = useState('Gowramma V.');
  const [missedVillage, setMissedVillage] = useState('Devanahalli');
  const [missedNotes, setMissedNotes] = useState('Missed call SOS alert — breathing difficulty');

  const [processingMode, setProcessingMode] = useState(null);
  const [lastResult, setLastResult] = useState(null);

  const handleSmsSubmit = async (e) => {
    e.preventDefault();
    setProcessingMode('sms');
    try {
      const res = await api.post('/simulate/sms', {
        phone: smsPhone,
        patientName: smsPatientName,
        message: smsText
      });
      setLastResult(res.data.emergency);
      onCreated?.(res.data.emergency);
      pushToast({
        title: t('smsDispatchedTitle'),
        message: t('smsDispatchedMessage', {
          caseId: res.data.emergency._id.slice(-6).toUpperCase(),
          urgency: getUrgencyLabel(res.data.emergency.urgency)
        }),
        type: 'success'
      });
    } catch (err) {
      pushToast({
        title: t('smsSimulationError'),
        message: err.response?.data?.message || t('smsUnable'),
        type: 'error',
        recordNotification: false
      });
    } finally {
      setProcessingMode(null);
    }
  };

  const handleMissedCallSubmit = async (e) => {
    e.preventDefault();
    setProcessingMode('missed_call');
    try {
      const res = await api.post('/simulate/missed-call', {
        phone: missedPhone,
        patientName: missedName,
        village: missedVillage,
        notes: missedNotes
      });
      setLastResult(res.data.emergency);
      onCreated?.(res.data.emergency);
      pushToast({
        title: t('missedCallLogged'),
        message: t('smsDispatchedMessage', {
          caseId: res.data.emergency._id.slice(-6).toUpperCase(),
          urgency: getUrgencyLabel(res.data.emergency.urgency)
        }),
        type: 'success'
      });
    } catch (err) {
      pushToast({
        title: t('missedCallError'),
        message: err.response?.data?.message || t('missedCallUnable'),
        type: 'error',
        recordNotification: false
      });
    } finally {
      setProcessingMode(null);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-teal-50 text-[#0F4C5C] flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">{t('smsSimulatorTitle')}</h3>
            <p className="text-xs text-[#64748B] mt-0.5">
              {t('smsDescription')}
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-300 text-[11px] font-bold text-amber-900">
          {t('simulationDemoLabel')}
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Realistic Mobile-Phone-Style SMS Interface */}
        <div className="lg:col-span-6 bg-slate-900 rounded-2xl p-4 text-white border-4 border-slate-800 shadow-md space-y-3">
          <div className="flex items-center justify-between text-[11px] text-slate-400 border-b border-slate-800 pb-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-teal-300">
              <Radio className="w-3.5 h-3.5" />
              {t('smsRelayLabel')}
            </span>
            <span>{t('tollFreeLabel')}</span>
          </div>

          <form onSubmit={handleSmsSubmit} className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={smsPatientName}
                onChange={(e) => setSmsPatientName(e.target.value)}
                placeholder={t('callerName')}
                className="h-9 px-2.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white placeholder:text-slate-400"
              />
              <input
                type="text"
                value={smsPhone}
                onChange={(e) => setSmsPhone(e.target.value)}
                placeholder={t('phone')}
                className="h-9 px-2.5 rounded-lg bg-slate-800 border border-slate-700 text-xs text-white placeholder:text-slate-400"
              />
            </div>

            <div>
              <label className="block text-[11px] text-slate-300 mb-1">
                {t('smsTextLabel')} (<code className="text-teal-300">SOS &lt;lat&gt; &lt;lng&gt; &lt;SYMPTOMS&gt;</code>)
              </label>
              <textarea
                rows={2}
                value={smsText}
                onChange={(e) => setSmsText(e.target.value)}
                className="w-full p-2.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-mono text-emerald-300"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                'SOS 13.112 77.601 CHEST PAIN',
                'SOS 13.247 77.713 SNAKEBITE',
                'SOS 13.292 77.539 HIGH FEVER'
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setSmsText(sample)}
                  className="text-[11px] px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
                >
                  {sample}
                </button>
              ))}
            </div>

            <button
              type="submit"
              disabled={processingMode !== null}
              className="w-full h-10 rounded-lg bg-[#0F4C5C] hover:bg-[#164E63] text-white text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {processingMode === 'sms' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t('processingSms')}
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  {t('sendSimulatedSmsSos')}
                </>
              )}
            </button>
          </form>
        </div>

        {/* Missed-Call Beacon + Live Case Status Result */}
        <div className="lg:col-span-6 space-y-4">
          <form
            onSubmit={handleMissedCallSubmit}
            className="bg-[#F5F8FA] border border-[#E2E8F0] rounded-xl p-4 space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-2 text-sm font-bold text-slate-900">
                <PhoneMissed className="w-4 h-4 text-[#F59E0B]" />
                {t('missedCallBeaconLabel')}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={missedName}
                onChange={(e) => setMissedName(e.target.value)}
                placeholder={t('callerName')}
                className="h-9 px-2.5 rounded-lg border border-[#E2E8F0] text-xs bg-white"
              />
              <input
                type="text"
                value={missedPhone}
                onChange={(e) => setMissedPhone(e.target.value)}
                placeholder={t('callerPhone')}
                className="h-9 px-2.5 rounded-lg border border-[#E2E8F0] text-xs bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <select
                value={missedVillage}
                onChange={(e) => setMissedVillage(e.target.value)}
                className="h-9 px-2.5 rounded-lg border border-[#E2E8F0] text-xs bg-white"
              >
                <option value="Yelahanka">Yelahanka</option>
                <option value="Devanahalli">Devanahalli</option>
                <option value="Doddaballapura">Doddaballapura</option>
              </select>
              <input
                type="text"
                value={missedNotes}
                onChange={(e) => setMissedNotes(e.target.value)}
                placeholder={t('ivrCallbackNote')}
                className="h-9 px-2.5 rounded-lg border border-[#E2E8F0] text-xs bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={processingMode !== null}
              className="w-full h-10 rounded-lg bg-[#F59E0B] hover:bg-amber-600 text-white text-xs font-bold inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {processingMode === 'missed_call' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t('triggeringBeacon')}
                </>
              ) : (
                <>
                  <PhoneMissed className="w-4 h-4" />
                  {t('triggerMissedCallSos')}
                </>
              )}
            </button>
          </form>

          {lastResult && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
                  {t('createdReference')} #{lastResult._id?.slice(-6).toUpperCase()}
                </span>
                <div className="flex items-center gap-1.5">
                  <UrgencyBadge urgency={lastResult.urgency} />
                  <StatusBadge status={lastResult.status} />
                </div>
              </div>
              <p className="text-xs text-slate-700">{lastResult.symptoms}</p>
              <Link
                to={`/consultation/${lastResult._id}`}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F4C5C] hover:underline"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                {t('openLiveCaseRoom')}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
