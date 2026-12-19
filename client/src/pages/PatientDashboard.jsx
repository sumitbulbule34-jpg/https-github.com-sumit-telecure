import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  Ambulance,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileText,
  MapPin,
  MessageSquare,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  Stethoscope,
  WifiOff
} from 'lucide-react';
import api from '../services/api';
import { getSocket } from '../services/socket';
import { useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../context/ToastContext';
import { FIRST_AID_CARDS, KARNATAKA_PRESETS, SYMPTOM_CARDS } from '../utils/constants';
import {
  enqueueOfflineSos,
  getOfflineQueue,
  isNetworkError,
  removeOfflineSos
} from '../utils/offlineQueue';
import AppShell from '../components/AppShell';
import SOSButton from '../components/SOSButton';
import SymptomCardGrid from '../components/SymptomCardGrid';
import LocationMap from '../components/LocationMap';
import EmergencyCard from '../components/EmergencyCard';
import CancelEmergencyAction from '../components/CancelEmergencyAction';
import EmergencyTimeline from '../components/EmergencyTimeline';
import { StatusBadge, UrgencyBadge } from '../components/StatusBadge';
import Fallback108Modal from '../components/Fallback108Modal';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import AmbulanceProgress from '../components/AmbulanceProgress';

function haversineKmClient(lat1, lng1, lat2, lng2) {
  if (
    typeof lat1 !== 'number' ||
    typeof lng1 !== 'number' ||
    typeof lat2 !== 'number' ||
    typeof lng2 !== 'number'
  ) {
    return null;
  }
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function formatAmbulanceStatus(status, t) {
  const statusKey = {
    requested: 'ambulanceStatusRequested',
    en_route: 'ambulanceStatusEnRoute',
    arrived: 'ambulanceStatusArrived'
  }[status];
  return statusKey ? t(statusKey) : status.replace('_', ' ');
}

export default function PatientDashboard() {
  const { t } = useLanguage();
  const { pushToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'home';

  // Guided 3-step SOS flow state (0 = Hero SOS landing, 1 = Symptoms, 2 = Location, 3 = Confirm)
  const [wizardStep, setWizardStep] = useState(0);
  const [selectedTags, setSelectedTags] = useState([]);
  const [symptomsText, setSymptomsText] = useState('');
  const [urgency, setUrgency] = useState('high');
  const [location, setLocation] = useState(KARNATAKA_PRESETS[0]);
  const [submitting, setSubmitting] = useState(false);
  const [sosJustConfirmed, setSosJustConfirmed] = useState(false);
  const [quickSosMode, setQuickSosMode] = useState(false);

  const [emergencies, setEmergencies] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [offlineQueue, setOfflineQueue] = useState(() => getOfflineQueue());
  const [flushing, setFlushing] = useState(false);
  const [fallbackModalCase, setFallbackModalCase] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [emRes, rxRes] = await Promise.all([
        api.get('/emergencies'),
        api.get('/prescriptions/mine')
      ]);
      setEmergencies(emRes.data.emergencies || []);
      setPrescriptions(rxRes.data.prescriptions || []);
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err.response?.data?.message
          ? { message: err.response.data.message }
          : { key: navigator.onLine ? 'patientLoadError' : 'patientOfflineLoadError' }
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const flushOfflineQueue = useCallback(async () => {
    const queue = getOfflineQueue();
    if (queue.length === 0 || !navigator.onLine) return;
    setFlushing(true);
    let sentCount = 0;
    for (const item of queue) {
      try {
        await api.post('/emergencies', item.payload);
        removeOfflineSos(item.localId);
        sentCount += 1;
      } catch (err) {
        if (isNetworkError(err)) break;
      }
    }
    setOfflineQueue(getOfflineQueue());
    if (sentCount > 0) {
      pushToast({
        title: t('offlineSosSyncedTitle'),
        message: t('queuedSosRequestsSent', { count: sentCount }),
        type: 'success'
      });
      loadData();
    }
    setFlushing(false);
  }, [loadData, pushToast, t]);

  useEffect(() => {
    loadData();
    flushOfflineQueue();
    const onOnline = () => flushOfflineQueue();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [loadData, flushOfflineQueue]);

  useEffect(() => {
    if (activeTab === 'sos' && wizardStep === 0) {
      setWizardStep(1);
    }
  }, [activeTab, wizardStep]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleUpdate = ({ emergency }) => {
      if (!emergency) return;
      setEmergencies((prev) => {
        const idx = prev.findIndex((e) => e._id === emergency._id);
        if (idx === -1) return [emergency, ...prev];
        const copy = [...prev];
        copy[idx] = { ...copy[idx], ...emergency };
        return copy;
      });
    };

    const handleFallback = ({ emergency }) => {
      if (!emergency) return;
      handleUpdate({ emergency });
      setFallbackModalCase(emergency);
      pushToast({
        title: t('fallbackActivatedTitle'),
        message: t('fallbackActivatedMessage'),
        type: 'error'
      });
    };

    const handleAmbulance = ({ ambulance }) => {
      if (!ambulance?.emergencyId) return;
      setEmergencies((prev) =>
        prev.map((e) => (e._id === ambulance.emergencyId ? { ...e, ambulance } : e))
      );
      pushToast({
        title: t('ambulanceUpdateTitle'),
        message: `${ambulance.vehicleNumber} is now ${ambulance.status.replace('_', ' ')}`,
        type: 'info'
      });
    };

    const handlePrescription = ({ prescription }) => {
      if (!prescription) return;
      setPrescriptions((prev) => [prescription, ...prev.filter((p) => p._id !== prescription._id)]);
      pushToast({
        title: t('newPrescriptionTitle'),
        message: `${t('verificationCodePrefix')}: ${prescription.verificationCode}`,
        type: 'success'
      });
    };

    socket.on('emergency:updated', handleUpdate);
    socket.on('emergency:fallback_108', handleFallback);
    socket.on('ambulance:updated', handleAmbulance);
    socket.on('prescription:created', handlePrescription);

    return () => {
      socket.off('emergency:updated', handleUpdate);
      socket.off('emergency:fallback_108', handleFallback);
      socket.off('ambulance:updated', handleAmbulance);
      socket.off('prescription:created', handlePrescription);
    };
  }, [pushToast, t]);

  const toggleTag = (tagId) => {
    setQuickSosMode(false);
    setSelectedTags((prev) =>
      prev.includes(tagId) ? prev.filter((item) => item !== tagId) : [...prev, tagId]
    );
  };

  const startQuickSos = () => {
    setSelectedTags([]);
    setSymptomsText(t('quickSosDetails'));
    setUrgency('high');
    setQuickSosMode(true);
    setWizardStep(2);
  };

  const combinedSymptoms = useMemo(
    () => [selectedTags.join(', '), symptomsText.trim()].filter(Boolean).join(' — '),
    [selectedTags, symptomsText]
  );
  const displaySymptoms = useMemo(
    () =>
      [
        selectedTags
          .map((tag) => {
            const card = SYMPTOM_CARDS.find((item) => item.id === tag);
            return card ? t(card.labelKey) : tag;
          })
          .join(', '),
        symptomsText.trim()
      ]
        .filter(Boolean)
        .join(' — '),
    [selectedTags, symptomsText, t]
  );
  const hasRedFlag = useMemo(
    () => selectedTags.some((tag) => SYMPTOM_CARDS.some((card) => card.id === tag && card.redFlag)),
    [selectedTags]
  );

  const handleSubmitSos = async () => {
    if (!combinedSymptoms) {
      pushToast({
        title: t('requiredSymptomsTitle'),
        message: t('requiredSymptomsMessage'),
        type: 'warning',
        recordNotification: false
      });
      setWizardStep(1);
      return;
    }

    const payload = {
      symptoms: combinedSymptoms,
      symptomTags: selectedTags,
      urgency,
      location: {
        lat: location.lat,
        lng: location.lng,
        address: location.address
      }
    };

    setSubmitting(true);
    try {
      const res = await api.post('/emergencies', payload);
      const created = res.data.emergency;
      setEmergencies((prev) => [created, ...prev.filter((x) => x._id !== created._id)]);
      setSelectedTags([]);
      setSymptomsText('');
      setWizardStep(0);
      setSosJustConfirmed(true);
      setSearchParams({});
      setTimeout(() => setSosJustConfirmed(false), 3000);
      pushToast({
        title: t('sosDispatchedTitle'),
        message: t('sosDispatchedMessage'),
        type: 'success'
      });
      if (created.status === 'fallback_108') {
        setFallbackModalCase(created);
      }
    } catch (err) {
      if (isNetworkError(err)) {
        const nextQueue = enqueueOfflineSos(payload);
        setOfflineQueue(nextQueue);
        setSelectedTags([]);
        setSymptomsText('');
        setWizardStep(0);
        setSearchParams({});
        pushToast({
          title: t('queuedOfflineTitle'),
          message: t('offlineBanner'),
          type: 'warning'
        });
      } else {
        pushToast({
          title: t('sosFailedTitle'),
          message: err.response?.data?.message || t('sosFailedMessage'),
          type: 'error',
          recordNotification: false
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activeEmergency = useMemo(
    () => emergencies.find((e) => !['resolved', 'cancelled'].includes(e.status)) || null,
    [emergencies]
  );

  const trackingMarkers = useMemo(() => {
    if (!activeEmergency) return [];
    const list = [
      {
        id: 'patient',
        lat: activeEmergency.location?.lat,
        lng: activeEmergency.location?.lng,
        type: 'patient',
        label: t('patientLocation'),
        sublabel: activeEmergency.location?.address
      }
    ];
    if (activeEmergency.assignedDoctorId?.location?.lat) {
      list.push({
        id: 'doctor',
        lat: activeEmergency.assignedDoctorId.location.lat,
        lng: activeEmergency.assignedDoctorId.location.lng,
        type: 'doctor',
        label: `Dr. ${activeEmergency.assignedDoctorId.name}`,
        sublabel: activeEmergency.assignedDoctorId.location.address
      });
    }
    if (activeEmergency.ambulance?.currentLocation?.lat) {
      list.push({
        id: 'ambulance',
        lat: activeEmergency.ambulance.currentLocation.lat,
        lng: activeEmergency.ambulance.currentLocation.lng,
        type: 'ambulance',
        label: `Ambulance ${activeEmergency.ambulance.vehicleNumber}`,
        sublabel: formatAmbulanceStatus(activeEmergency.ambulance.status, t)
      });
    }
    return list;
  }, [activeEmergency, t]);

  const estimatedDistanceKm = useMemo(() => {
    if (!activeEmergency?.assignedDoctorId?.location) return null;
    return haversineKmClient(
      activeEmergency.location?.lat,
      activeEmergency.location?.lng,
      activeEmergency.assignedDoctorId.location.lat,
      activeEmergency.assignedDoctorId.location.lng
    );
  }, [activeEmergency]);

  return (
    <AppShell title={t('navDashboard')} breadcrumb={['TeleCure', t('rolePatient')]}>
      <div className="space-y-6">
        {loadError && (
          <div
            className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
            role="alert"
          >
            <p className="text-sm text-red-800">{loadError.message || t(loadError.key)}</p>
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="min-h-[40px] px-4 rounded-lg border border-red-300 bg-white text-red-800 text-xs font-semibold disabled:opacity-50"
            >
              {loading ? t('retrying') : t('retry')}
            </button>
          </div>
        )}

        {/* Offline Queue Amber Banner */}
        {offlineQueue.length > 0 && (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                <WifiOff className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-bold text-amber-950">{t('offlineBanner')}</div>
                <div className="text-xs text-amber-800">
                  {t('queuedCount')}: {offlineQueue.length}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={flushing}
              onClick={flushOfflineQueue}
              className="min-h-[40px] px-4 rounded-lg bg-[#F59E0B] hover:bg-amber-600 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${flushing ? 'animate-spin' : ''}`} />
              {t('retryOffline')}
            </button>
          </div>
        )}

        {/* Confirmation Banner */}
        {sosJustConfirmed && (
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" />
            <div className="text-sm font-semibold text-emerald-900">
              {t('sosConfirmedBanner')}
            </div>
          </div>
        )}

        {/* PRIMARY SCREEN / GUIDED SOS WIZARD */}
        {(activeTab === 'home' || activeTab === 'sos') && (
          <>
            {wizardStep === 0 ? (
              <section className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-6 sm:p-10 text-center space-y-6">
                <div className="max-w-xl mx-auto space-y-2">
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                    {t('howCanWeHelp')}
                  </h2>
                  <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
                    {t('patientHeroSub')}
                  </p>
                </div>

                <div className="py-2 flex justify-center">
                  <SOSButton onClick={startQuickSos} />
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-center gap-4 text-xs text-[#64748B]">
                  <a
                    href="tel:108"
                    className="inline-flex items-center gap-1.5 font-semibold text-[#DC2626] hover:underline"
                  >
                    <PhoneCall className="w-3.5 h-3.5" />
                    {t('direct108Helpline')}
                  </a>
                  <span>•</span>
                  <button
                    type="button"
                    onClick={() => setSearchParams({ tab: 'cases' })}
                    className="font-semibold text-[#0F4C5C] hover:underline"
                  >
                    {t('viewEmergencyRecords', { count: emergencies.length })}
                  </button>
                </div>
              </section>
            ) : (
              /* 3-STEP GUIDED SOS WIZARD */
              <section className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-hidden">
                {/* Wizard Progress Bar */}
                <div className="px-5 py-4 bg-[#F5F8FA] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                  <div className="grid w-full grid-cols-3 gap-2 sm:w-auto sm:min-w-[460px]">
                    {[1, 2, 3].map((stepNum) => (
                      <div key={stepNum} className="flex items-center gap-2">
                        <span
                          className={`w-7 h-7 rounded-full text-xs font-bold flex items-center justify-center ${
                            wizardStep === stepNum
                              ? 'bg-[#0F4C5C] text-white'
                              : wizardStep > stepNum
                              ? 'bg-[#16A34A] text-white'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {stepNum}
                        </span>
                        <span
                          className={`text-[11px] leading-tight sm:text-xs ${
                            wizardStep === stepNum
                              ? 'font-bold text-[#0F4C5C]'
                              : wizardStep > stepNum
                              ? 'font-semibold text-slate-800'
                              : 'text-[#64748B]'
                          }`}
                        >
                          {t(
                            ['sosStepWhat', 'sosStepLocation', 'sosStepSend'][stepNum - 1]
                          )}
                        </span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setWizardStep(0);
                      setSearchParams({});
                    }}
                    className="text-xs font-semibold text-[#64748B] hover:text-slate-900"
                  >
                    {t('cancel')}
                  </button>
                </div>

                <div className="p-5 sm:p-6 space-y-6">
                  {wizardStep === 1 && (
                    <div className="space-y-5">
                      <div>
                        <h2 className="text-xl font-bold text-slate-900">{t('step1Title')}</h2>
                        <p className="text-sm text-[#64748B] mt-0.5">{t('step1Sub')}</p>
                      </div>

                      <SymptomCardGrid selectedTags={selectedTags} onToggle={toggleTag} />
                      <AnimatePresence initial={false}>
                        {hasRedFlag && (
                          <motion.div
                            key="critical-triage"
                            initial={{ opacity: 0, y: -6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            transition={{ duration: 0.18, ease: 'easeOut' }}
                            role="status"
                            className="inline-flex items-center gap-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm font-bold text-red-900"
                          >
                            <ShieldAlert className="h-4 w-4 text-[#DC2626]" />
                            {t('autoTriagedCritical')}
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            {t('describeSymptoms')}
                          </label>
                          <textarea
                            rows={3}
                            value={symptomsText}
                            onChange={(e) => {
                              setQuickSosMode(false);
                              setSymptomsText(e.target.value);
                            }}
                            placeholder={t('describePlaceholder')}
                            className="w-full p-3 rounded-lg border border-[#E2E8F0] text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                            {t('selectUrgency')}
                          </label>
                          <div className="space-y-2">
                            {[
                              { id: 'critical', label: t('urgencyCritical'), tone: 'border-[#DC2626] bg-red-50 text-red-900' },
                              { id: 'high', label: t('urgencyHigh'), tone: 'border-[#F59E0B] bg-amber-50 text-amber-900' },
                              { id: 'moderate', label: t('urgencyModerate'), tone: 'border-[#0F4C5C] bg-teal-50 text-[#0F4C5C]' }
                            ].map((opt) => (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => setUrgency(opt.id)}
                                className={`w-full min-h-[42px] px-3 rounded-lg border text-left text-xs sm:text-sm font-semibold transition ${
                                  urgency === opt.id
                                    ? opt.tone
                                    : 'border-[#E2E8F0] bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="flex justify-end gap-3 pt-2">
                        <motion.button
                          type="button"
                          onClick={() => {
                            if (!combinedSymptoms) {
                              pushToast({
                                title: t('selectSymptomToastTitle'),
                                message: t('selectSymptomToastMessage'),
                                type: 'warning',
                                recordNotification: false
                              });
                              return;
                            }
                            setWizardStep(2);
                          }}
                          whileTap={{ scale: 0.97 }}
                          className="min-h-[46px] px-6 rounded-lg bg-[#0F4C5C] hover:bg-[#164E63] text-white text-sm font-semibold inline-flex items-center gap-2"
                        >
                          <span>{t('nextStep')}</span>
                          <ArrowRight className="w-4 h-4" />
                        </motion.button>
                      </div>
                    </div>
                  )}

                  {wizardStep === 2 && (
                    <div className="space-y-5">
                      <div>
                        <h2 className="text-xl font-bold text-slate-900">{t('step2Title')}</h2>
                        <p className="text-sm text-[#64748B] mt-0.5">{t('step2Sub')}</p>
                      </div>

                      <LocationMap
                        location={location}
                        onChange={setLocation}
                        interactive
                        heightClass="h-64"
                      />

                      <div className="rounded-xl border border-[#E2E8F0] bg-[#F5F8FA] p-4">
                        <div className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                          {t('emergencySummary')}
                        </div>
                        <div className="mt-1 text-sm font-semibold text-slate-900">
                          {displaySymptoms}
                        </div>
                        <div className="mt-1 text-xs text-[#64748B]">{location.address}</div>
                        {quickSosMode && (
                          <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
                            {t('quickSosDetailsWarning')}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => setWizardStep(1)}
                          className="min-h-[46px] px-5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 inline-flex items-center gap-2"
                        >
                          <ArrowLeft className="w-4 h-4" />
                          {t('backStep')}
                        </button>
                        <motion.button
                          type="button"
                          disabled={submitting}
                          onClick={handleSubmitSos}
                          whileTap={{ scale: 0.97 }}
                          className="min-h-[52px] px-6 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-sm font-bold inline-flex items-center gap-2 shadow-sm disabled:opacity-60"
                        >
                          <ShieldAlert className="h-4 w-4" />
                          {submitting ? t('sendingSos') : t('sendSos')}
                        </motion.button>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* LIVE EMERGENCY TRACKING SCREEN (Shown whenever an active case exists) */}
            {activeEmergency && (
              <section className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                      {t('trackingTitle')}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900 mt-0.5">
                      {t('referenceId')}: #{activeEmergency._id?.slice(-6).toUpperCase()}
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <UrgencyBadge urgency={activeEmergency.urgency} />
                    <StatusBadge status={activeEmergency.status} />
                  </div>
                </div>

                {/* 6-Stage Status Stepper */}
                <EmergencyTimeline status={activeEmergency.status} showStepper timeline={[]} />

                {/* 108 Fallback Prominent Panel */}
                {activeEmergency.status === 'fallback_108' && (
                  <div className="rounded-xl border-2 border-[#DC2626] bg-red-50 p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <ShieldAlert className="w-6 h-6 text-[#DC2626] shrink-0 mt-0.5" />
                        <div>
                          <h4 className="text-base font-bold text-red-950">
                            {t('fallback108Title')}
                          </h4>
                          <p className="text-xs text-red-900 mt-1">{t('fallback108Desc')}</p>
                        </div>
                      </div>
                      <a
                        href="tel:108"
                        className="min-h-[46px] px-5 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white font-bold text-sm inline-flex items-center gap-2"
                      >
                        <PhoneCall className="w-4 h-4" />
                        {t('call108Now')}
                      </a>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {FIRST_AID_CARDS.slice(0, 2).map((card) => (
                        <div
                          key={card.id}
                          className="bg-white rounded-lg border border-red-200 p-3 text-xs text-slate-800 whitespace-pre-line"
                        >
                          <div className="font-bold text-red-900 mb-1">
                            {t(`firstAidTitle_${card.id}`)}
                          </div>
                          {card.steps}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-6 space-y-4">
                    {/* Doctor & Distance Summary */}
                    <div className="bg-[#F5F8FA] border border-[#E2E8F0] rounded-xl p-4 space-y-2.5">
                      <div className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                        {t('assignedDoctor')}
                      </div>
                      {activeEmergency.assignedDoctorId ? (
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-lg bg-[#0F4C5C] text-white flex items-center justify-center shrink-0">
                              <Stethoscope className="w-5 h-5" />
                            </div>
                            <div>
                              <div className="text-sm font-bold text-slate-900">
                                Dr. {activeEmergency.assignedDoctorId.name}
                              </div>
                              <div className="text-xs text-[#64748B]">
                                {activeEmergency.assignedDoctorId.specialization || t('physician')} •{' '}
                                {activeEmergency.assignedDoctorId.registrationNo}
                              </div>
                            </div>
                          </div>
                          {estimatedDistanceKm !== null && (
                            <span className="px-2.5 py-1 rounded-full bg-white border border-[#E2E8F0] text-xs font-bold text-[#0F4C5C]">
                              {estimatedDistanceKm} km
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="text-sm font-medium text-slate-700">
                          {activeEmergency.status === 'fallback_108'
                            ? t('noDoctorAccepted')
                            : t('searchingNearestDoctor')}
                        </div>
                      )}
                    </div>

                    {activeEmergency.ambulance && (
                      <div className="space-y-3 rounded-xl border border-teal-200 bg-teal-50/70 p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <Ambulance className="w-5 h-5 text-[#0F4C5C]" />
                            <div>
                              <div className="text-sm font-bold text-[#0F4C5C]">
                                {activeEmergency.ambulance.vehicleNumber}
                              </div>
                              <div className="text-xs text-slate-700">
                                {activeEmergency.ambulance.driverName} •{' '}
                                {activeEmergency.ambulance.driverPhone}
                              </div>
                            </div>
                          </div>
                          <span className="rounded-full border border-teal-300 bg-white px-2.5 py-1 text-xs font-bold uppercase text-[#0F4C5C]">
                            {formatAmbulanceStatus(activeEmergency.ambulance.status, t)}
                          </span>
                        </div>
                        <AmbulanceProgress status={activeEmergency.ambulance.status} />
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2.5">
                      <Link
                        to={`/consultation/${activeEmergency._id}`}
                        className="min-h-[44px] px-4 rounded-lg bg-[#0F4C5C] hover:bg-[#164E63] text-white text-sm font-semibold inline-flex items-center gap-2"
                      >
                        <MessageSquare className="w-4 h-4" />
                        {t('openConsultation')}
                      </Link>
                      <CancelEmergencyAction
                        emergency={activeEmergency}
                        onCancelled={(updated) =>
                          setEmergencies((prev) =>
                            prev.map((item) => (item._id === updated._id ? updated : item))
                          )
                        }
                      />
                    </div>

                    <div className="pt-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-3">
                        {t('auditTimeline')}
                      </h4>
                      <EmergencyTimeline timeline={activeEmergency.auditTimeline} />
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <LocationMap
                      location={activeEmergency.location}
                      interactive={false}
                      heightClass="h-72"
                      markers={trackingMarkers}
                    />
                  </div>
                </div>
              </section>
            )}
          </>
        )}

        {/* CASES LIST */}
        {(activeTab === 'home' || activeTab === 'cases') && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">{t('myCases')}</h2>
            {loading ? (
              <LoadingState rows={2} />
            ) : emergencies.length === 0 ? (
              <EmptyState
                title={t('noEmergencyCases')}
                description={t('noEmergencyCasesDescription')}
              />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {emergencies.map((em) => (
                  <EmergencyCard
                    key={em._id}
                    emergency={em}
                    showProgressStepper
                    onSelectFallback={(item) => setFallbackModalCase(item)}
                    onEmergencyCancelled={(updated) =>
                      setEmergencies((prev) =>
                        prev.map((item) => (item._id === updated._id ? updated : item))
                      )
                    }
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* PRESCRIPTIONS LIST */}
        {(activeTab === 'home' || activeTab === 'rx') && (
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">{t('myPrescriptions')}</h2>
            {prescriptions.length === 0 ? (
              <EmptyState
                icon={FileText}
                title={t('noDigitalPrescriptions')}
                description={t('noDigitalPrescriptionsDescription')}
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {prescriptions.map((rx) => (
                  <div
                    key={rx._id}
                    className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold bg-teal-50 text-[#0F4C5C] px-2.5 py-0.5 rounded border border-teal-200">
                        {rx.verificationCode}
                      </span>
                      <span className="text-xs text-[#64748B]">
                        {new Date(rx.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div>
                      <div className="text-sm font-bold text-slate-900">{rx.diagnosis}</div>
                      <div className="text-xs text-[#64748B] mt-0.5">
                        Dr. {rx.doctorId?.name || t('physician')} • {rx.medicines?.length || 0}{' '}
                        {t('medicines')}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Link
                        to={`/prescription/${rx._id}`}
                        className="min-h-[38px] px-3 rounded-lg bg-[#0F4C5C] hover:bg-[#164E63] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {t('viewPrescription')}
                      </Link>
                      <Link
                        to={`/verify-rx/${rx._id}`}
                        className="min-h-[38px] px-3 rounded-lg border border-[#E2E8F0] hover:bg-slate-50 text-slate-700 text-xs font-semibold inline-flex items-center"
                      >
                        Verify Rx
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      <Fallback108Modal
        emergency={fallbackModalCase}
        onClose={() => setFallbackModalCase(null)}
      />
    </AppShell>
  );
}
