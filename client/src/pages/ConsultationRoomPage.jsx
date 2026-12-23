import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Ambulance,
  ArrowLeft,
  CheckCircle2,
  FileText,
  Mic,
  MicOff,
  PhoneCall,
  PhoneOff,
  Plus,
  Send,
  ShieldAlert,
  Signal,
  Trash2,
  UserRound,
  Video,
  VideoOff
} from 'lucide-react';
import api from '../services/api';
import { getSocket } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import { FIRST_AID_CARDS } from '../utils/constants';
import { SourceBadge, StatusBadge, UrgencyBadge } from '../components/UrgencyBadge';
import LocationPickerMap from '../components/LocationPickerMap';
import AuditTimeline from '../components/AuditTimeline';
import AmbulanceProgress from '../components/AmbulanceProgress';
import { useLanguage } from '../i18n/LanguageContext';

function formatElapsed(sec) {
  const mins = String(Math.floor(sec / 60)).padStart(2, '0');
  const secs = String(sec % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

export default function ConsultationRoomPage() {
  const { emergencyId } = useParams();
  const { user } = useAuth();
  const { t } = useLanguage();

  const [emergency, setEmergency] = useState(null);
  const [messages, setMessages] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [ambulance, setAmbulance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [notice, setNotice] = useState('');

  // Audio-first call state
  const [callActive, setCallActive] = useState(false);
  const [muted, setMuted] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [signalLevel, setSignalLevel] = useState(3); // 1-4 bars simulated low-bandwidth
  const [peerAudioState, setPeerAudioState] = useState(null);
  const [cameraEnabled, setCameraEnabled] = useState(false);

  // Chat input
  const [chatText, setChatText] = useState('');
  const [sendingChat, setSendingChat] = useState(false);
  const chatEndRef = useRef(null);

  // Prescription builder state
  const [diagnosis, setDiagnosis] = useState('');
  const [advice, setAdvice] = useState('');
  const [medicines, setMedicines] = useState([
    { name: '', dosage: '', frequency: 'Twice daily', duration: '5 days' }
  ]);
  const [savingRx, setSavingRx] = useState(false);

  const loadRoom = useCallback(async () => {
    try {
      const res = await api.get(`/emergencies/${emergencyId}`);
      setEmergency(res.data.emergency);
      setMessages(res.data.messages || []);
      setPrescriptions(res.data.prescriptions || []);
      setAmbulance(res.data.ambulance || null);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || t('consultLoadError'));
    } finally {
      setLoading(false);
    }
  }, [emergencyId, t]);

  useEffect(() => {
    loadRoom();
  }, [loadRoom]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Call timer + subtle signal fluctuation
  useEffect(() => {
    if (!callActive) return;
    const timer = setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    const sigTimer = setInterval(() => {
      setSignalLevel(Math.random() > 0.25 ? 3 : 2);
    }, 5000);
    return () => {
      clearInterval(timer);
      clearInterval(sigTimer);
    };
  }, [callActive]);

  
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !emergencyId) return;

    socket.emit('consultation:join', emergencyId);

    const onMessage = ({ message }) => {
      if (!message) return;
      setMessages((prev) =>
        prev.some((m) => m._id === message._id) ? prev : [...prev, message]
      );
    };

    const onEmergencyUpdate = ({ emergency: updated }) => {
      if (updated && updated._id === emergencyId) {
        setEmergency(updated);
      }
    };

    const onAmbulanceUpdate = ({ ambulance: updatedAmb }) => {
      if (updatedAmb && updatedAmb.emergencyId === emergencyId) {
        setAmbulance(updatedAmb);
      }
    };

    const onRxCreated = ({ prescription }) => {
      if (prescription && prescription.emergencyId === emergencyId) {
        setPrescriptions((prev) =>
          prev.some((r) => r._id === prescription._id) ? prev : [prescription, ...prev]
        );
      }
    };

    const onAudioState = (state) => {
      setPeerAudioState(state);
    };

    socket.on('consultation:message', onMessage);
    socket.on('emergency:updated', onEmergencyUpdate);
    socket.on('ambulance:updated', onAmbulanceUpdate);
    socket.on('prescription:created', onRxCreated);
    socket.on('audio:state', onAudioState);

    return () => {
      socket.emit('consultation:leave', emergencyId);
      socket.off('consultation:message', onMessage);
      socket.off('emergency:updated', onEmergencyUpdate);
      socket.off('ambulance:updated', onAmbulanceUpdate);
      socket.off('prescription:created', onRxCreated);
      socket.off('audio:state', onAudioState);
    };
  }, [emergencyId]);

  const toggleCall = async () => {
    const nextActive = !callActive;
    setCallActive(nextActive);
    if (!nextActive) setCameraEnabled(false);
    if (nextActive) {
      setElapsedSec(0);
      if (user?.role === 'doctor' && emergency?.status === 'accepted') {
        api.post(`/emergencies/${emergencyId}/start-consultation`).catch(() => {});
      }
    }
    const socket = getSocket();
    socket?.emit('audio:state', { emergencyId, active: nextActive, muted });
  };

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    const socket = getSocket();
    socket?.emit('audio:state', { emergencyId, active: callActive, muted: nextMuted });
  };

  const toggleCamera = () => {
    if (callActive) setCameraEnabled((enabled) => !enabled);
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!chatText.trim()) return;
    setSendingChat(true);
    try {
      const res = await api.post(`/emergencies/${emergencyId}/messages`, {
        text: chatText.trim()
      });
      setMessages((prev) =>
        prev.some((m) => m._id === res.data.message._id) ? prev : [...prev, res.data.message]
      );
      setChatText('');
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to send message');
    } finally {
      setSendingChat(false);
    }
  };

  const handleSendFirstAid = async (card) => {
    try {
      const res = await api.post(`/emergencies/${emergencyId}/messages`, {
        text: card.steps,
        isFirstAidCard: true,
        firstAidTitle: card.title
      });
      setMessages((prev) =>
        prev.some((m) => m._id === res.data.message._id) ? prev : [...prev, res.data.message]
      );
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to send First-Aid card');
    }
  };

  const handleDispatchAmbulance = async () => {
    setErrorMsg('');
    try {
      const res = await api.post(`/emergencies/${emergencyId}/ambulance`);
      setAmbulance(res.data.ambulance);
      setEmergency(res.data.emergency);
      setNotice(`Ambulance ${res.data.ambulance.vehicleNumber} dispatched.`);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to dispatch ambulance');
    }
  };

  const handleProgressAmbulance = async (nextStatus) => {
    try {
      const res = await api.patch(`/emergencies/${emergencyId}/ambulance/status`, {
        status: nextStatus
      });
      setAmbulance(res.data.ambulance);
      setEmergency(res.data.emergency);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to update ambulance status');
    }
  };

  const handleResolveCase = async () => {
    try {
      const res = await api.post(`/emergencies/${emergencyId}/resolve`, {
        note: 'Audio consultation & clinical guidance completed.'
      });
      setEmergency(res.data.emergency);
      setNotice('Emergency case marked as RESOLVED.');
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to resolve case');
    }
  };

  const handleAddMedicine = () => {
    setMedicines((prev) => [
      ...prev,
      { name: '', dosage: '', frequency: 'Once daily', duration: '3 days' }
    ]);
  };

  const handleRemoveMedicine = (idx) => {
    setMedicines((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleMedicineChange = (idx, field, val) => {
    setMedicines((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m)));
  };

  const handleCreatePrescription = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSavingRx(true);
    try {
      const res = await api.post('/prescriptions', {
        emergencyId,
        diagnosis,
        medicines,
        advice
      });
      setPrescriptions((prev) => [res.data.prescription, ...prev]);
      setDiagnosis('');
      setAdvice('');
      setMedicines([{ name: '', dosage: '', frequency: 'Twice daily', duration: '5 days' }]);
      setNotice(`QR Prescription ${res.data.prescription.verificationCode} issued!`);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to issue prescription');
    } finally {
      setSavingRx(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto p-6 text-slate-600 font-medium">
        Loading consultation room...
      </div>
    );
  }

  if (!emergency) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-red-800 font-semibold">
          {errorMsg || 'Emergency not found'}
        </div>
      </div>
    );
  }

  const isDoctorOrAdmin = user?.role === 'doctor' || user?.role === 'admin';
  const isAssignedDoctor =
    user?.role === 'doctor' &&
    user?.isVerified &&
    (emergency.assignedDoctorId?._id || emergency.assignedDoctorId) === user?._id;
  const patientName =
    emergency.patientId?.name || emergency.assistedPatientInfo?.name || 'TeleCure Patient';
  const doctorName =
    typeof emergency.assignedDoctorId === 'object' ? emergency.assignedDoctorId?.name : null;
  const otherParticipantName =
    peerAudioState?.name ||
    (user?.role === 'doctor'
      ? patientName
      : doctorName
        ? `Dr. ${doctorName}`
        : t('consultVideoPeerWaiting'));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to={`/${user?.role || 'patient'}`}
          className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 inline-flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          {t('consultBackDashboard')}
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <UrgencyBadge urgency={emergency.urgency} />
          <StatusBadge status={emergency.status} />
          <SourceBadge source={emergency.source} />
          {isDoctorOrAdmin && !['resolved', 'cancelled'].includes(emergency.status) && (
            <button
              type="button"
              onClick={handleResolveCase}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold inline-flex items-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              {t('consultResolveCase')}
            </button>
          )}
        </div>
      </div>

      {emergency.status === 'fallback_108' && (
        <div className="bg-red-600 text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <ShieldAlert className="w-6 h-6 shrink-0" />
            <div>
              <div className="font-extrabold">{t('consultFallback')}</div>
              <div className="text-xs text-red-100">
                {t('consultNoDoctorAccepted')}
              </div>
            </div>
          </div>
          <a
            href="tel:108"
            className="px-4 py-2 rounded-xl bg-white text-red-700 font-extrabold text-sm"
          >
            {t('call108Now')}
          </a>
        </div>
      )}

      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm font-medium">
          {errorMsg}
        </div>
      )}

      {/* Case Summary + Audio-First Control Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">
                {t('consultTitle')}: {patientName}
              </h1>
              <p className="text-sm font-semibold text-red-700 mt-1">{emergency.symptoms}</p>
              {emergency.triageReason && (
                <p className="text-xs text-slate-600 mt-1">{emergency.triageReason}</p>
              )}
            </div>
            <div className="text-right text-xs text-slate-600">
              <div>
                {t('rxDoctor')}:{' '}
                <span className="font-bold text-slate-900">
                  {emergency.assignedDoctorId
                    ? `Dr. ${emergency.assignedDoctorId.name}`
                    : t('consultAwaitingDoctor')}
                </span>
              </div>
              <div>{emergency.location?.address}</div>
            </div>
          </div>

          {/* Audio-First Call Panel */}
          <div className="bg-slate-900 text-white rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-teal-300 uppercase tracking-wider">
                <Signal className="w-4 h-4" />
                <span>
                  {t('consultSimulatedNetwork')} • {signalLevel >= 3 ? t('consultGoodNetwork') : t('consultWeakNetwork')} (
                  {signalLevel}/4)
                </span>
              </div>
              <p className="text-xs text-amber-200">
                {t('consultSimulatedAudio')}
              </p>
              <div className="text-2xl font-mono font-extrabold">
                {callActive ? formatElapsed(elapsedSec) : '00:00'}
              </div>
              {peerAudioState && (
                <div className="text-xs text-slate-300">
                  {peerAudioState.name} ({peerAudioState.role}):{' '}
                  {peerAudioState.active
                    ? peerAudioState.muted
                      ? t('consultAudioMuted')
                      : t('consultAudioActive')
                    : t('consultAudioIdle')}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5">
              {callActive && (
                <button
                  type="button"
                  onClick={toggleMute}
                  className={`min-h-[46px] px-4 py-2 rounded-xl font-bold text-sm inline-flex items-center gap-2 ${
                    muted ? 'bg-amber-500 text-slate-950' : 'bg-slate-700 hover:bg-slate-600 text-white'
                  }`}
                >
                  {muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  {muted ? t('consultUnmute') : t('consultMute')}
                </button>
              )}
              <button
                type="button"
                onClick={toggleCall}
                className={`min-h-[46px] px-5 py-2 rounded-xl font-bold text-sm inline-flex items-center gap-2 ${
                  callActive
                    ? 'bg-red-600 hover:bg-red-700 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                }`}
              >
                {callActive ? <PhoneOff className="w-4 h-4" /> : <PhoneCall className="w-4 h-4" />}
                {callActive ? t('consultEndCall') : t('consultStartCall')}
              </button>
            </div>
          </div>

          {/* Simulated Video Call */}
          <section aria-labelledby="simulated-video-title" className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 id="simulated-video-title" className="text-sm font-extrabold text-slate-900">
                  {t('consultVideoTitle')}
                </h2>
                <p className="mt-1 text-xs text-slate-500">{t('consultSimulatedAudio')}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-800">
                <Video className="h-3.5 w-3.5" />
                {t('simulationDemoLabel')}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div
                className={`relative aspect-video min-h-44 overflow-hidden rounded-2xl border ${
                  cameraEnabled && callActive
                    ? 'border-teal-400 bg-gradient-to-br from-teal-800 via-slate-800 to-slate-950'
                    : 'border-slate-700 bg-gradient-to-br from-slate-800 via-slate-900 to-[#0F4C5C]'
                }`}
              >
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white shadow-xl">
                    <UserRound className="h-10 w-10" aria-hidden="true" />
                  </div>
                  <span className="text-xs font-semibold text-white/80">
                    {cameraEnabled && callActive
                      ? t('consultVideoPreviewOn')
                      : t('consultVideoPreviewOff')}
                  </span>
                </div>
                <div className="absolute left-3 top-3 rounded-full bg-black/40 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
                  {t('consultVideoYou')}
                </div>
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 bg-gradient-to-t from-black/80 to-transparent px-3 pb-3 pt-8 text-white">
                  <span className="truncate text-xs font-bold">{user?.name || t('consultVideoYou')}</span>
                  {muted && callActive && <MicOff className="h-4 w-4 shrink-0" aria-label={t('consultMute')} />}
                </div>
              </div>

              <div className="relative aspect-video min-h-44 overflow-hidden rounded-2xl border border-slate-700 bg-gradient-to-br from-[#0F4C5C] via-slate-800 to-slate-950">
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
                  <div className="flex h-20 w-20 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white shadow-xl">
                    <UserRound className="h-10 w-10" aria-hidden="true" />
                  </div>
                  <span className="text-xs font-semibold text-white/80">
                    {peerAudioState?.active
                      ? t('consultVideoPeerActive')
                      : t('consultVideoPeerWaiting')}
                  </span>
                </div>
                <div className="absolute left-3 top-3 rounded-full bg-black/40 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
                  {t('consultVideoParticipant')}
                </div>
                <div className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 to-transparent px-3 pb-3 pt-8 text-xs font-bold text-white">
                  {otherParticipantName}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                {cameraEnabled ? t('consultVideoPreviewOn') : t('consultVideoPreviewOff')}
              </p>
              <button
                type="button"
                onClick={toggleCamera}
                disabled={!callActive}
                aria-pressed={cameraEnabled}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                  cameraEnabled
                    ? 'bg-teal-700 text-white hover:bg-teal-800'
                    : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {cameraEnabled ? (
                  <Video className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <VideoOff className="h-4 w-4" aria-hidden="true" />
                )}
                {cameraEnabled ? t('consultVideoTurnOff') : t('consultVideoTurnOn')}
              </button>
            </div>
          </section>

          {/* 1-Click First-Aid Quick Cards */}
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
              {t('consultFirstAid')}
            </div>
            <div className="flex flex-wrap gap-2">
              {FIRST_AID_CARDS.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleSendFirstAid(card)}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 text-xs font-bold transition"
                >
                  + {t(`firstAidTitle_${card.id}`)}
                </button>
              ))}
            </div>
          </div>

          {/* Real-Time Chat */}
          <div className="border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
            <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 text-xs font-bold text-slate-700 uppercase">
              {t('consultChat')}
            </div>
            <div className="h-72 overflow-y-auto p-4 space-y-3 bg-white">
              {messages.length === 0 && (
                <div className="text-sm text-slate-400 text-center py-8">
                  {t('consultNoMessages')}
                </div>
              )}
              {messages.map((m) => (
                <div
                  key={m._id}
                  className={`rounded-xl p-3 text-sm max-w-[90%] ${
                    m.isFirstAidCard
                      ? 'bg-amber-50 border-2 border-amber-300 text-slate-900'
                      : m.senderRole === user?.role
                      ? 'bg-[#0F4C5C] text-white ml-auto'
                      : 'bg-slate-100 text-slate-900'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 text-[11px] opacity-80 mb-1">
                    <span className="font-bold">
                      {m.senderName} ({m.senderRole})
                    </span>
                    <span>{new Date(m.timestamp).toLocaleTimeString()}</span>
                  </div>
                  {m.isFirstAidCard && (
                    <div className="font-extrabold text-amber-950 mb-1">
                      {t('consultFirstAid')}: {m.firstAidTitle}
                    </div>
                  )}
                  <div className="whitespace-pre-line">{m.text}</div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            <form
              onSubmit={handleSendMessage}
              className="p-3 bg-slate-50 border-t border-slate-200 flex gap-2"
            >
              <input
                type="text"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder={t('consultChatPlaceholder')}
                className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-300 text-sm bg-white"
              />
              <button
                type="submit"
                disabled={sendingChat}
                className="min-h-[44px] px-4 rounded-xl bg-[#0F4C5C] hover:bg-[#0A3642] text-white font-bold text-sm inline-flex items-center gap-1.5"
              >
                <Send className="w-4 h-4" />
                {t('consultSend')}
              </button>
            </form>
          </div>
        </div>

        {/* Right Column: Location Map + Ambulance Dispatch + Audit Timeline */}
        <div className="space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
              {t('consultLocationAmbulance')}
            </h2>
            <LocationPickerMap
              location={emergency.location}
              interactive={false}
              heightClass="h-48"
              secondaryMarker={
                ambulance?.currentLocation
                  ? {
                      lat: ambulance.currentLocation.lat,
                      lng: ambulance.currentLocation.lng,
                      label: `Ambulance ${ambulance.vehicleNumber} (${ambulance.status})`
                    }
                  : null
              }
            />

            {ambulance ? (
              <div className="p-3.5 rounded-xl bg-teal-50 border border-teal-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#0F4C5C] inline-flex items-center gap-1.5 text-sm">
                    <Ambulance className="w-4 h-4" />
                    {ambulance.vehicleNumber}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-white border border-teal-300 text-xs font-bold uppercase text-teal-900">
                    {ambulance.status.replace('_', ' ')}
                  </span>
                </div>
                <div className="text-xs text-slate-700">
                  Driver: {ambulance.driverName} ({ambulance.driverPhone})
                </div>
                <AmbulanceProgress status={ambulance.status} />
                {isDoctorOrAdmin && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {['requested', 'en_route', 'arrived'].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => handleProgressAmbulance(st)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${
                          ambulance.status === st
                            ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        {st.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              isDoctorOrAdmin && (
                <button
                  type="button"
                  onClick={handleDispatchAmbulance}
                  className="w-full min-h-[46px] rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2"
                >
                  <Ambulance className="w-4 h-4" />
                  Dispatch Nearest 108 Ambulance
                </button>
              )
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-700">
              {t('consultCaseTimeline')}
            </h2>
            <AuditTimeline timeline={emergency.auditTimeline} />
          </div>
        </div>
      </div>

      {/* Digital Prescription Builder (Verified Assigned Doctor) + Issued Prescriptions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {isAssignedDoctor && (
          <form
            onSubmit={handleCreatePrescription}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4"
          >
            <h2 className="text-lg font-bold text-slate-900">
              {t('consultPrescriptionBuilder')}
            </h2>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('consultClinicalDiagnosis')} *
              </label>
              <input
                type="text"
                required
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                placeholder="e.g. Acute Bronchospasm / Angina Stabilization"
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700">{t('rxMedicines')} *</label>
                <button
                  type="button"
                  onClick={handleAddMedicine}
                  className="text-xs font-bold text-[#0F4C5C] inline-flex items-center gap-1 hover:underline"
                >
                  <Plus className="w-3.5 h-3.5" /> {t('consultAddMedicine')}
                </button>
              </div>
              {medicines.map((med, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200"
                >
                  <input
                    type="text"
                    required
                    value={med.name}
                    onChange={(e) => handleMedicineChange(idx, 'name', e.target.value)}
                    placeholder="Medicine Name"
                    className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                  <input
                    type="text"
                    required
                    value={med.dosage}
                    onChange={(e) => handleMedicineChange(idx, 'dosage', e.target.value)}
                    placeholder="Dosage (500 mg)"
                    className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                  <input
                    type="text"
                    value={med.frequency}
                    onChange={(e) => handleMedicineChange(idx, 'frequency', e.target.value)}
                    placeholder="Frequency"
                    className="px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                  />
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={med.duration}
                      onChange={(e) => handleMedicineChange(idx, 'duration', e.target.value)}
                      placeholder="Duration"
                      className="w-full px-2.5 py-2 rounded-lg border border-slate-300 text-xs bg-white"
                    />
                    {medicines.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveMedicine(idx)}
                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                {t('consultAdvice')}
              </label>
              <textarea
                rows={2}
                value={advice}
                onChange={(e) => setAdvice(e.target.value)}
                placeholder="Rest, hydration, proceed to Taluk Hospital if symptoms worsen..."
                className="w-full p-3 rounded-xl border border-slate-300 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={savingRx}
              className="w-full min-h-[48px] rounded-xl bg-[#0F4C5C] hover:bg-[#0A3642] text-white font-bold text-sm"
            >
              {savingRx ? t('consultIssuingPrescription') : t('consultIssuePrescription')}
            </button>
          </form>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-3">
          <h2 className="text-lg font-bold text-slate-900">{t('consultIssuedPrescriptions')}</h2>
          {prescriptions.length === 0 ? (
            <p className="text-sm text-slate-500">{t('consultNoPrescriptions')}</p>
          ) : (
            prescriptions.map((rx) => (
              <div
                key={rx._id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-[#0F4C5C]">
                    {rx.verificationCode}
                  </span>
                  <span className="text-xs text-slate-500">
                    {new Date(rx.createdAt).toLocaleString()}
                  </span>
                </div>
                <div className="font-bold text-slate-900 text-sm">{rx.diagnosis}</div>
                <ul className="text-xs text-slate-700 list-disc ms-4 space-y-0.5">
                  {rx.medicines.map((m, i) => (
                    <li key={i}>
                      <span className="font-semibold">{m.name}</span> — {m.dosage}, {m.frequency} (
                      {m.duration})
                    </li>
                  ))}
                </ul>
                <div className="flex gap-2 pt-1">
                  <Link
                    to={`/prescription/${rx._id}`}
                    className="px-3 py-1.5 rounded-lg bg-[#0F4C5C] text-white text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Print / QR View
                  </Link>
                  <Link
                    to={`/verify-rx/${rx._id}`}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold"
                  >
                    Public Verify Link
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
