import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Activity,
  BellRing,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  HeartPulse,
  Plus,
  Power,
  ShieldAlert,
  Stethoscope,
  Trash2,
  Volume2
} from 'lucide-react';
import { motion } from 'framer-motion';
import api from '../services/api';
import { getSocket } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../context/ToastContext';
import { FIRST_AID_CARDS } from '../utils/constants';
import { playEmergencyChime, unlockAlertAudio } from '../utils/alertSound';
import AppShell from '../components/AppShell';
import StatCard from '../components/StatCard';
import DoctorAlertModal from '../components/DoctorAlertModal';
import EmergencyCard from '../components/EmergencyCard';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';

export default function DoctorDashboard() {
  const { user, setUser, refreshUser } = useAuth();
  const { t } = useLanguage();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'home';

  const [alerts, setAlerts] = useState([]);
  const [assignedCases, setAssignedCases] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeModalAlert, setActiveModalAlert] = useState(null);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copiedCardId, setCopiedCardId] = useState(null);

  // Prescription Builder State
  const [rxEmergencyId, setRxEmergencyId] = useState('');
  const [diagnosis, setDiagnosis] = useState('');
  const [advice, setAdvice] = useState('');
  const [medicines, setMedicines] = useState([
    { name: '', dosage: '', frequency: 'Twice daily', duration: '5 days' }
  ]);
  const [savingRx, setSavingRx] = useState(false);

  const loadDoctorData = useCallback(async () => {
    setLoading(true);
    try {
      const [rxRes, alertsRes] = await Promise.all([
        api.get('/prescriptions/mine'),
        user?.isVerified
          ? api.get('/doctors/alerts')
          : Promise.resolve({ data: { alerts: [], assignedCases: [] } })
      ]);
      const incoming = alertsRes.data.alerts || [];
      const cases = alertsRes.data.assignedCases || [];
      setAlerts(incoming);
      setAssignedCases(cases);
      setPrescriptions(rxRes.data.prescriptions || []);
      if (incoming.length > 0) {
        setActiveModalAlert((prev) =>
          prev || { emergency: incoming[0], distanceKm: incoming[0].distanceKm }
        );
      }
      if (cases.length > 0) {
        setRxEmergencyId((prev) => prev || cases[0]._id);
      }
      setLoadError('');
    } catch (err) {
      setLoadError(err.response?.data?.message || 'Unable to load clinical data. Please retry.');
    } finally {
      setLoading(false);
    }
  }, [user?.isVerified]);

  useEffect(() => {
    refreshUser();
  }, []);

  useEffect(() => {
    loadDoctorData();
  }, [loadDoctorData]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleVerified = ({ isVerified, isOnline }) => {
      setUser((prev) => (prev ? { ...prev, isVerified, isOnline } : prev));
      if (isVerified) {
        pushToast({
          title: 'Account Verified',
          message: 'Admin approved your credentials. You can now go online.',
          type: 'success'
        });
        loadDoctorData();
      } else {
        pushToast({
          title: 'Verification Revoked',
          message: 'Your doctor verification was revoked by Admin.',
          type: 'error'
        });
      }
    };

    const handleIncomingAlert = (payload) => {
      if (!payload?.emergency) return;
      playEmergencyChime();
      setAlerts((prev) => [
        { ...payload.emergency, distanceKm: payload.distanceKm },
        ...prev.filter((a) => a._id !== payload.emergency._id)
      ]);
      setActiveModalAlert(payload);
      pushToast({
        title: `Incoming ${payload.emergency.urgency?.toUpperCase()} SOS`,
        message: `${payload.emergency.symptoms} (${payload.distanceKm ?? '?'} km)`,
        type: 'warning'
      });
    };

    const handleEmergencyUpdate = ({ emergency }) => {
      if (!emergency) return;
      setActiveModalAlert((cur) => {
        if (!cur) return null;
        const curId = cur.emergency?._id || cur._id;
        if (curId !== emergency._id) return cur;
        if (
          emergency.assignedDoctorId ||
          !['alerted', 'escalated'].includes(emergency.status) ||
          (emergency.currentAlertedDoctorId &&
            (emergency.currentAlertedDoctorId._id || emergency.currentAlertedDoctorId) !== user?._id)
        ) {
          return null;
        }
        return { ...cur, emergency };
      });

      setAlerts((prev) =>
        prev.filter(
          (a) =>
            a._id !== emergency._id ||
            (!emergency.assignedDoctorId &&
              ['alerted', 'escalated'].includes(emergency.status) &&
              (emergency.currentAlertedDoctorId?._id || emergency.currentAlertedDoctorId) ===
                user?._id)
        )
      );

      if ((emergency.assignedDoctorId?._id || emergency.assignedDoctorId) === user?._id) {
        setAssignedCases((prev) => {
          const idx = prev.findIndex((c) => c._id === emergency._id);
          if (idx === -1) return [emergency, ...prev];
          const copy = [...prev];
          copy[idx] = emergency;
          return copy;
        });
      }
    };

    socket.on('doctor:verified', handleVerified);
    socket.on('emergency:alert', handleIncomingAlert);
    socket.on('emergency:updated', handleEmergencyUpdate);

    const heartbeatId = setInterval(() => {
      if (user?.isOnline && user?.isVerified) {
        socket.emit('doctor:heartbeat');
      }
    }, 15000);

    return () => {
      socket.off('doctor:verified', handleVerified);
      socket.off('emergency:alert', handleIncomingAlert);
      socket.off('emergency:updated', handleEmergencyUpdate);
      clearInterval(heartbeatId);
    };
  }, [loadDoctorData, pushToast, setUser, user?._id, user?.isOnline, user?.isVerified]);

  const handleToggleOnline = async () => {
    const nextOnline = !user?.isOnline;
    if (nextOnline) {
      setAudioUnlocked(unlockAlertAudio());
    }
    setBusy(true);
    try {
      const res = await api.post('/doctors/status', { isOnline: nextOnline });
      setUser(res.data.user);
      localStorage.setItem('telecure_user', JSON.stringify(res.data.user));
      const socket = getSocket();
      if (socket) {
        socket.emit(nextOnline ? 'doctor:online' : 'doctor:offline', {
          location: res.data.user.location
        });
      }
      pushToast({
        title: nextOnline ? 'You are Online' : 'You are Offline',
        message: nextOnline
          ? 'Live SOS alerts and Web Audio chimes are active.'
          : 'You will not receive new SOS alerts while offline.',
        type: nextOnline ? 'success' : 'info',
        recordNotification: false
      });
      if (nextOnline) loadDoctorData();
    } catch (err) {
      pushToast({
        title: 'Status Error',
        message: err.response?.data?.message || 'Unable to update availability.',
        type: 'error',
        recordNotification: false
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAccept = async (emergencyId) => {
    setBusy(true);
    try {
      const res = await api.post(`/emergencies/${emergencyId}/accept`);
      setActiveModalAlert(null);
      setAlerts((prev) => prev.filter((a) => a._id !== emergencyId));
      setAssignedCases((prev) => [
        res.data.emergency,
        ...prev.filter((c) => c._id !== emergencyId)
      ]);
      pushToast({
        title: 'Case Accepted',
        message: 'Opening consultation room...',
        type: 'success'
      });
      navigate(`/consultation/${emergencyId}`);
    } catch (err) {
      setActiveModalAlert(null);
      setAlerts((prev) => prev.filter((a) => a._id !== emergencyId));
      pushToast({
        title: err.response?.status === 409 ? 'Case Already Claimed' : 'Accept Failed',
        message:
          err.response?.data?.message ||
          'Another doctor claimed this emergency or the response window expired.',
        type: 'error'
      });
    } finally {
      setBusy(false);
    }
  };

  const handleDecline = async (emergencyId) => {
    setBusy(true);
    try {
      await api.post(`/emergencies/${emergencyId}/decline`);
      setActiveModalAlert(null);
      setAlerts((prev) => prev.filter((a) => a._id !== emergencyId));
      pushToast({
        title: 'Alert Declined',
        message: 'Emergency routed immediately to the next nearest verified doctor.',
        type: 'info'
      });
    } catch (err) {
      pushToast({
        title: 'Decline Failed',
        message: err.response?.data?.message || 'Unable to decline alert.',
        type: 'error',
        recordNotification: false
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCopyFirstAid = (card) => {
    navigator.clipboard?.writeText(`${card.title}\n${card.steps}`).catch(() => {});
    setCopiedCardId(card.id);
    setTimeout(() => setCopiedCardId(null), 1800);
  };

  const handleCreatePrescription = async (e) => {
    e.preventDefault();
    if (!rxEmergencyId) {
      pushToast({
        title: 'Select a case',
        message: 'Select an assigned emergency case before saving a prescription.',
        type: 'warning',
        recordNotification: false
      });
      return;
    }
    setSavingRx(true);
    try {
      const res = await api.post('/prescriptions', {
        emergencyId: rxEmergencyId,
        diagnosis,
        medicines,
        advice
      });
      setPrescriptions((prev) => [res.data.prescription, ...prev]);
      setDiagnosis('');
      setAdvice('');
      setMedicines([{ name: '', dosage: '', frequency: 'Twice daily', duration: '5 days' }]);
      pushToast({
        title: 'Prescription Saved',
        message: `QR Code ${res.data.prescription.verificationCode} generated.`,
        type: 'success'
      });
    } catch (err) {
      pushToast({
        title: 'Prescription Error',
        message: err.response?.data?.message || 'Failed to save prescription.',
        type: 'error',
        recordNotification: false
      });
    } finally {
      setSavingRx(false);
    }
  };

  const activeList = useMemo(
    () => assignedCases.filter((c) => c.status !== 'resolved'),
    [assignedCases]
  );
  const resolvedList = useMemo(
    () => assignedCases.filter((c) => c.status === 'resolved'),
    [assignedCases]
  );

  return (
    <AppShell title="Clinical Dashboard" breadcrumb={['TeleCure', t('roleDoctor')]}>
      <div className="space-y-6">
        {loadError && (
          <div
            className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
            role="alert"
          >
            <p className="text-sm text-red-800">{loadError}</p>
            <button
              type="button"
              onClick={loadDoctorData}
              disabled={loading}
              className="min-h-[40px] px-4 rounded-lg border border-red-300 bg-white text-red-800 text-xs font-semibold disabled:opacity-50"
            >
              {loading ? 'Retrying...' : 'Retry'}
            </button>
          </div>
        )}

        {/* Pending Verification Banner */}
        {!user?.isVerified && (
          <div className="bg-amber-50 border border-amber-300 rounded-xl p-5 flex items-start gap-3.5">
            <ShieldAlert className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-amber-950">{t('pendingVerification')}</h2>
              <p className="text-xs sm:text-sm text-amber-900 mt-1 leading-relaxed">
                Registration ({user?.registrationNo || 'KMC'}) is awaiting Admin approval. You
                cannot go online, receive SOS alerts, accept emergencies, or issue prescriptions
                until verified.
              </p>
            </div>
          </div>
        )}

        {/* Top Header Card: Welcome + Verification + Prominent Go Online Control */}
        <section
          className={`rounded-xl border p-5 sm:p-6 shadow-sm flex flex-wrap items-center justify-between gap-4 transition ${
            user?.isOnline
              ? 'bg-white border-emerald-300'
              : 'bg-slate-100/90 border-[#E2E8F0]'
          }`}
        >
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="text-xl font-bold text-slate-900">
                {t('welcome')}, Dr. {user?.name}
              </h2>
              {user?.isVerified ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-[#16A34A] border border-emerald-200">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Verified ({user.registrationNo})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-100 text-amber-900 border border-amber-300">
                  Unverified
                </span>
              )}
            </div>

            <p className="text-xs sm:text-sm text-[#64748B]">
              {user?.specialization || 'Emergency Medicine'} • {user?.location?.address}
            </p>

            <div className="flex items-center gap-2 pt-1 text-xs font-semibold">
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  user?.isOnline ? 'bg-[#16A34A] animate-pulse' : 'bg-slate-400'
                }`}
              />
              <span className={user?.isOnline ? 'text-[#16A34A]' : 'text-[#64748B]'}>
                {user?.isOnline ? t('onlineStatus') : t('offlineStatus')}
              </span>
              {audioUnlocked && user?.isOnline && (
                <span className="inline-flex items-center gap-1 text-[#0F4C5C] ml-2">
                  <Volume2 className="w-3.5 h-3.5" /> Chime ready
                </span>
              )}
            </div>
          </div>

          <motion.button
            type="button"
            disabled={!user?.isVerified || busy}
            onClick={handleToggleOnline}
            whileTap={{ scale: 0.97 }}
            className={`min-h-[48px] px-6 rounded-xl font-bold text-sm inline-flex items-center gap-2.5 shadow-sm transition disabled:opacity-50 ${
              user?.isOnline
                ? 'bg-slate-800 hover:bg-slate-900 text-white'
                : 'bg-[#16A34A] hover:bg-emerald-700 text-white'
            }`}
          >
            <Power className="w-4 h-4" />
            <span>{user?.isOnline ? t('goOffline') : t('goOnline')}</span>
          </motion.button>
        </section>

        {/* Today's Clinical Stats */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Incoming Alerts"
            value={alerts.length}
            subtext="Awaiting your response"
            icon={BellRing}
            tone={alerts.length > 0 ? 'critical' : 'default'}
          />
          <StatCard
            label="Active Cases"
            value={activeList.length}
            subtext="In progress / accepted"
            icon={Activity}
            tone="primary"
          />
          <StatCard
            label="Resolved Cases"
            value={resolvedList.length}
            subtext="Completed consultations"
            icon={CheckCircle2}
            tone="success"
          />
          <StatCard
            label="Prescriptions"
            value={prescriptions.length}
            subtext="QR-verified Rx issued"
            icon={FileText}
            tone="default"
          />
        </section>

        {/* Incoming Alert Banner if any */}
        {alerts.length > 0 && (
          <div className="bg-red-50 border border-[#DC2626] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <BellRing className="w-5 h-5 text-[#DC2626]" />
              <div>
                <div className="text-sm font-bold text-red-950">
                  {alerts.length} Active Emergency Alert(s) Assigned
                </div>
                <div className="text-xs text-red-800">
                  Respond before the 20-second escalation timer expires.
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setActiveModalAlert({ emergency: alerts[0], distanceKm: alerts[0].distanceKm })
              }
              className="min-h-[40px] px-4 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold"
            >
              Open Alert Modal
            </button>
          </div>
        )}

        {/* Active & Assigned Cases */}
        {(activeTab === 'home' || activeTab === 'cases') && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">{t('doctorActiveCases')}</h3>
              <span className="text-xs text-[#64748B]">{assignedCases.length} total</span>
            </div>

            {loading ? (
              <LoadingState rows={2} />
            ) : assignedCases.length === 0 ? (
              <EmptyState
                icon={Stethoscope}
                title={t('doctorNoCases')}
                description={
                  user?.isVerified
                    ? t('doctorGoOnlineHint')
                    : t('pendingVerification')
                }
              />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {assignedCases.map((em) => (
                  <EmergencyCard key={em._id} emergency={em} />
                ))}
              </div>
            )}
          </section>
        )}

        {/* First-Aid Quick Actions */}
        {(activeTab === 'home' || activeTab === 'firstaid') && (
          <section className="space-y-3">
            <div className="flex items-center gap-2">
              <HeartPulse className="w-5 h-5 text-[#0F4C5C]" />
              <h3 className="text-lg font-bold text-slate-900">First-Aid Quick Reference Cards</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {FIRST_AID_CARDS.map((card) => (
                <div
                  key={card.id}
                  className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900">{card.title}</div>
                      <div className="text-[11px] font-medium text-[#0F4C5C]">{card.subtitle}</div>
                    </div>
                    <p className="text-xs text-[#334155] whitespace-pre-line leading-relaxed">
                      {card.steps}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyFirstAid(card)}
                    className="min-h-[36px] w-full rounded-lg border border-[#E2E8F0] bg-[#F5F8FA] hover:bg-slate-100 text-xs font-semibold text-slate-700 inline-flex items-center justify-center gap-1.5"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5 text-[#0F4C5C]" />
                    {copiedCardId === card.id ? 'Copied Steps' : 'Copy Protocol'}
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Prescription Builder */}
        {(activeTab === 'home' || activeTab === 'rx') && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleCreatePrescription}
              className="lg:col-span-7 bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Digital Prescription Builder
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Generates a QR-verified prescription linked to the selected emergency case.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Patient Case *
                  </label>
                  <select
                    value={rxEmergencyId}
                    onChange={(e) => setRxEmergencyId(e.target.value)}
                    disabled={!user?.isVerified || assignedCases.length === 0}
                    className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-xs bg-white"
                  >
                    {assignedCases.length === 0 ? (
                      <option value="">No assigned cases available</option>
                    ) : (
                      assignedCases.map((c) => (
                        <option key={c._id} value={c._id}>
                          #{c._id.slice(-6).toUpperCase()} —{' '}
                          {c.patientId?.name || c.assistedPatientInfo?.name || 'Patient'} (
                          {c.symptoms.slice(0, 28)})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Clinical Diagnosis *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!user?.isVerified}
                    value={diagnosis}
                    onChange={(e) => setDiagnosis(e.target.value)}
                    placeholder={t('rxDiagnosisPlaceholder')}
                    className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">{t('rxMedicines')} *</label>
                  <button
                    type="button"
                    disabled={!user?.isVerified}
                    onClick={() =>
                      setMedicines((prev) => [
                        ...prev,
                        { name: '', dosage: '', frequency: 'Once daily', duration: '3 days' }
                      ])
                    }
                    className="text-xs font-semibold text-[#0F4C5C] inline-flex items-center gap-1 hover:underline disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" /> {t('consultAddMedicine')}
                  </button>
                </div>

                {medicines.map((med, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-lg bg-[#F5F8FA] border border-[#E2E8F0]"
                  >
                    <input
                      type="text"
                      required
                      disabled={!user?.isVerified}
                      value={med.name}
                      onChange={(e) =>
                        setMedicines((prev) =>
                          prev.map((m, i) => (i === idx ? { ...m, name: e.target.value } : m))
                        )
                      }
                      placeholder={t('rxMedicineNamePlaceholder')}
                      className="h-9 px-2.5 rounded-md border border-[#E2E8F0] text-xs bg-white"
                    />
                    <input
                      type="text"
                      required
                      disabled={!user?.isVerified}
                      value={med.dosage}
                      onChange={(e) =>
                        setMedicines((prev) =>
                          prev.map((m, i) => (i === idx ? { ...m, dosage: e.target.value } : m))
                        )
                      }
                      placeholder={t('rxDosagePlaceholder')}
                      className="h-9 px-2.5 rounded-md border border-[#E2E8F0] text-xs bg-white"
                    />
                    <input
                      type="text"
                      disabled={!user?.isVerified}
                      value={med.frequency}
                      onChange={(e) =>
                        setMedicines((prev) =>
                          prev.map((m, i) => (i === idx ? { ...m, frequency: e.target.value } : m))
                        )
                      }
                      placeholder={t('rxFrequencyPlaceholder')}
                      className="h-9 px-2.5 rounded-md border border-[#E2E8F0] text-xs bg-white"
                    />
                    <div className="flex gap-1">
                      <input
                        type="text"
                        disabled={!user?.isVerified}
                        value={med.duration}
                        onChange={(e) =>
                          setMedicines((prev) =>
                            prev.map((m, i) => (i === idx ? { ...m, duration: e.target.value } : m))
                          )
                        }
                        placeholder={t('rxDurationPlaceholder')}
                        className="w-full h-9 px-2.5 rounded-md border border-[#E2E8F0] text-xs bg-white"
                      />
                      {medicines.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setMedicines((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label="Remove medicine"
                          className="p-1.5 text-[#DC2626] hover:bg-red-50 rounded-md"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('rxDoctorAdvice')}
                </label>
                <textarea
                  rows={2}
                  disabled={!user?.isVerified}
                  value={advice}
                  onChange={(e) => setAdvice(e.target.value)}
                  placeholder={t('rxAdvicePlaceholder')}
                  className="w-full p-2.5 rounded-lg border border-[#E2E8F0] text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={!user?.isVerified || savingRx || assignedCases.length === 0}
                className="w-full min-h-[44px] rounded-lg bg-[#0F4C5C] hover:bg-[#164E63] text-white text-sm font-semibold disabled:opacity-50"
              >
                {savingRx ? t('consultIssuingPrescription') : t('consultIssuePrescription')}
              </button>
            </form>

            {/* Recent Issued Prescriptions */}
            <div className="lg:col-span-5 bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-5 space-y-3">
              <h3 className="text-base font-bold text-slate-900">{t('consultIssuedPrescriptions')}</h3>
              {prescriptions.length === 0 ? (
                <p className="text-xs text-[#64748B]">{t('noDigitalPrescriptions')}</p>
              ) : (
                <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                  {prescriptions.map((rx) => (
                    <div
                      key={rx._id}
                      className="p-3 rounded-lg border border-[#E2E8F0] bg-[#F5F8FA] space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-[#0F4C5C]">
                          {rx.verificationCode}
                        </span>
                        <span className="text-[#64748B]">
                          {new Date(rx.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="text-xs font-bold text-slate-900">
                        {rx.patientDisplayName || 'Patient'} — {rx.diagnosis}
                      </div>
                      <div className="flex gap-2 pt-1">
                        <Link
                          to={`/prescription/${rx._id}`}
                          className="px-2.5 py-1 rounded bg-[#0F4C5C] text-white text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <FileText className="w-3 h-3" />
                          Print Rx
                        </Link>
                        <Link
                          to={`/verify-rx/${rx._id}`}
                          className="px-2.5 py-1 rounded border border-[#E2E8F0] bg-white text-slate-700 text-[11px] font-semibold"
                        >
                          Verify Page
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      <DoctorAlertModal
        alertData={activeModalAlert}
        onAccept={handleAccept}
        onDecline={handleDecline}
        busy={busy}
      />
    </AppShell>
  );
}
