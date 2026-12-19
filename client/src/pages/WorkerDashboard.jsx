import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Activity, CheckCircle2, FileText, Send, UserPlus } from 'lucide-react';
import api from '../services/api';
import { getSocket } from '../services/socket';
import { useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../context/ToastContext';
import { KARNATAKA_PRESETS } from '../utils/constants';
import AppShell from '../components/AppShell';
import StatCard from '../components/StatCard';
import SymptomCardGrid from '../components/SymptomCardGrid';
import LocationMap from '../components/LocationMap';
import SmsSimulatorWidget from '../components/SmsSimulatorWidget';
import EmergencyCard from '../components/EmergencyCard';
import Fallback108Modal from '../components/Fallback108Modal';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';

export default function WorkerDashboard() {
  const { t } = useLanguage();
  const { pushToast } = useToast();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'home';

  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientVillage, setPatientVillage] = useState('Devanahalli');
  const [selectedTags, setSelectedTags] = useState([]);
  const [symptomsText, setSymptomsText] = useState('');
  const [urgency, setUrgency] = useState('high');
  const [location, setLocation] = useState(KARNATAKA_PRESETS[1]);

  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [emergencies, setEmergencies] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [fallbackModalCase, setFallbackModalCase] = useState(null);
  const [caseFilter, setCaseFilter] = useState('active');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [emRes, rxRes] = await Promise.all([
        api.get('/emergencies'),
        api.get('/prescriptions/mine')
      ]);
      setEmergencies(emRes.data.emergencies || []);
      setPrescriptions(rxRes.data.prescriptions || []);
      setLoadError('');
    } catch (err) {
      setLoadError(err.response?.data?.message || 'Unable to load assisted cases. Please retry.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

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
      if (emergency) {
        handleUpdate({ emergency });
        setFallbackModalCase(emergency);
      }
    };

    socket.on('emergency:updated', handleUpdate);
    socket.on('emergency:fallback_108', handleFallback);
    return () => {
      socket.off('emergency:updated', handleUpdate);
      socket.off('emergency:fallback_108', handleFallback);
    };
  }, []);

  const toggleTag = (tagId) => {
    setSelectedTags((prev) =>
      prev.includes(tagId) ? prev.filter((x) => x !== tagId) : [...prev, tagId]
    );
  };

  const handleAssistedSubmit = async (e) => {
    e.preventDefault();
    const combined = [selectedTags.join(', '), symptomsText.trim()].filter(Boolean).join(' — ');
    if (!combined) {
      pushToast({
        title: 'Symptoms Required',
        message: 'Select at least one symptom card or enter patient observations.',
        type: 'warning',
        recordNotification: false
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/emergencies', {
        assistedPatientInfo: {
          name: patientName,
          phone: patientPhone,
          village: patientVillage
        },
        symptoms: combined,
        symptomTags: selectedTags,
        urgency,
        location: {
          lat: location.lat,
          lng: location.lng,
          address: patientVillage || location.address
        }
      });
      const created = res.data.emergency;
      setEmergencies((prev) => [created, ...prev.filter((x) => x._id !== created._id)]);
      setPatientName('');
      setPatientPhone('');
      setSelectedTags([]);
      setSymptomsText('');
      pushToast({
        title: 'Assisted SOS Dispatched',
        message: `Case #${created._id.slice(-6).toUpperCase()} routed to nearest verified doctor.`,
        type: 'success'
      });
      if (created.status === 'fallback_108') {
        setFallbackModalCase(created);
      }
    } catch (err) {
      pushToast({
        title: 'Submission Failed',
        message: err.response?.data?.message || 'Unable to submit assisted SOS.',
        type: 'error',
        recordNotification: false
      });
    } finally {
      setSubmitting(false);
    }
  };

  const activeCases = useMemo(
    () => emergencies.filter((e) => !['resolved', 'cancelled'].includes(e.status)),
    [emergencies]
  );
  const resolvedCases = useMemo(
    () => emergencies.filter((e) => e.status === 'resolved'),
    [emergencies]
  );
  const cancelledCases = useMemo(
    () => emergencies.filter((e) => e.status === 'cancelled'),
    [emergencies]
  );
  const displayedCases =
    caseFilter === 'resolved'
      ? resolvedCases
      : caseFilter === 'cancelled'
      ? cancelledCases
      : activeCases;

  return (
    <AppShell title={t('workerHeader')} breadcrumb={['TeleCure', t('roleWorker')]}>
      <div className="space-y-6">
        {loadError && (
          <div
            className="bg-red-50 border border-red-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3"
            role="alert"
          >
            <p className="text-sm text-red-800">{loadError}</p>
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="min-h-[40px] px-4 rounded-lg border border-red-300 bg-white text-red-800 text-xs font-semibold disabled:opacity-50"
            >
              {loading ? 'Retrying...' : 'Retry'}
            </button>
          </div>
        )}

        {/* Assisted Case Statistics */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Total Assisted"
            value={emergencies.length}
            subtext="All rural submissions"
            icon={UserPlus}
            tone="primary"
          />
          <StatCard
            label="Active Cases"
            value={activeCases.length}
            subtext="Awaiting / in care"
            icon={Activity}
            tone={activeCases.length > 0 ? 'warning' : 'default'}
          />
          <StatCard
            label="Resolved Cases"
            value={resolvedCases.length}
            subtext="Completed follow-ups"
            icon={CheckCircle2}
            tone="success"
          />
          <StatCard
            label="Printable Rx"
            value={prescriptions.length}
            subtext="Ready for villagers"
            icon={FileText}
            tone="default"
          />
        </section>

        {/* Register Emergency for Patient */}
        {(activeTab === 'home' || activeTab === 'assisted') && (
          <form
            onSubmit={handleAssistedSubmit}
            className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
              <div className="w-10 h-10 rounded-lg bg-teal-50 text-[#0F4C5C] flex items-center justify-center shrink-0">
                <UserPlus className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-slate-900">{t('assistedTitle')}</h2>
                <p className="text-xs text-[#64748B]">
                  Submit urgent medical requests on behalf of patients without smartphones.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('patientName')} *
                </label>
                <input
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="e.g. Kempegowda M."
                  className="w-full h-11 px-3 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('patientPhone')} *
                </label>
                <input
                  type="text"
                  required
                  value={patientPhone}
                  onChange={(e) => setPatientPhone(e.target.value)}
                  placeholder="+91-98450..."
                  className="w-full h-11 px-3 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {t('patientVillage')}
                </label>
                <input
                  type="text"
                  value={patientVillage}
                  onChange={(e) => setPatientVillage(e.target.value)}
                  placeholder="Village / Hamlet"
                  className="w-full h-11 px-3 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
            </div>

            <SymptomCardGrid selectedTags={selectedTags} onToggle={toggleTag} />

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t('describeSymptoms')}
                  </label>
                  <textarea
                    rows={3}
                    value={symptomsText}
                    onChange={(e) => setSymptomsText(e.target.value)}
                    placeholder="Vitals, fever duration, consciousness level..."
                    className="w-full p-3 rounded-lg border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t('selectUrgency')}
                  </label>
                  <select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value)}
                    className="w-full h-11 px-3 rounded-lg border border-[#E2E8F0] text-sm font-semibold bg-white"
                  >
                    <option value="critical">{t('urgencyCritical')}</option>
                    <option value="high">{t('urgencyHigh')}</option>
                    <option value="moderate">{t('urgencyModerate')}</option>
                  </select>
                </div>
              </div>

              <LocationMap location={location} onChange={setLocation} interactive heightClass="h-52" />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-xl bg-[#DC2626] hover:bg-red-700 text-white font-bold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              {submitting ? t('sendingSos') : 'Submit Assisted Patient SOS'}
            </button>
          </form>
        )}

        {/* SMS / Missed-Call Simulator */}
        {(activeTab === 'home' || activeTab === 'simulator') && (
          <SmsSimulatorWidget
            onCreated={(em) => {
              if (em) setEmergencies((prev) => [em, ...prev.filter((x) => x._id !== em._id)]);
            }}
          />
        )}

        {/* Assisted Cases & Printable Prescriptions */}
        {(activeTab === 'home' || activeTab === 'cases') && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-8 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-slate-900">Assisted Cases</h2>
                <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-0.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setCaseFilter('active')}
                    className={`px-3 py-1.5 rounded-md ${
                      caseFilter === 'active'
                        ? 'bg-[#0F4C5C] text-white'
                        : 'text-[#64748B] hover:text-slate-900'
                    }`}
                  >
                    Active ({activeCases.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCaseFilter('resolved')}
                    className={`px-3 py-1.5 rounded-md ${
                      caseFilter === 'resolved'
                        ? 'bg-[#0F4C5C] text-white'
                        : 'text-[#64748B] hover:text-slate-900'
                    }`}
                  >
                    Resolved ({resolvedCases.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setCaseFilter('cancelled')}
                    className={`px-3 py-1.5 rounded-md ${
                      caseFilter === 'cancelled'
                        ? 'bg-[#0F4C5C] text-white'
                        : 'text-[#64748B] hover:text-slate-900'
                    }`}
                  >
                    {t('cancelledCases')} ({cancelledCases.length})
                  </button>
                </div>
              </div>

              {loading ? (
                <LoadingState rows={2} />
              ) : displayedCases.length === 0 ? (
                <EmptyState
                  title={
                    caseFilter === 'cancelled'
                      ? t('noCancelledCases')
                      : `No ${caseFilter} assisted cases`
                  }
                  description={
                    caseFilter === 'cancelled'
                      ? t('noCancelledCasesDescription')
                      : 'Submitted assisted SOS and simulated SMS/missed-call cases appear here.'
                  }
                />
              ) : (
                <div className="space-y-3">
                  {displayedCases.map((em) => (
                    <EmergencyCard
                      key={em._id}
                      emergency={em}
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
            </div>

            <div className="lg:col-span-4 space-y-3">
              <h2 className="text-lg font-bold text-slate-900">Printable Patient Rx</h2>
              {prescriptions.length === 0 ? (
                <EmptyState
                  icon={FileText}
                  title="No prescriptions yet"
                  description="Prescriptions issued by doctors for assisted cases can be printed here."
                />
              ) : (
                <div className="space-y-3">
                  {prescriptions.map((rx) => (
                    <div
                      key={rx._id}
                      className="bg-white rounded-xl border border-[#E2E8F0] p-4 space-y-2 shadow-sm"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono font-bold text-[#0F4C5C]">
                          {rx.verificationCode}
                        </span>
                        <span className="text-[#64748B]">
                          {new Date(rx.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-slate-900">
                        {rx.patientDisplayName || 'Patient'} — {rx.diagnosis}
                      </div>
                      <Link
                        to={`/prescription/${rx._id}`}
                        className="min-h-[38px] px-3 rounded-lg bg-[#0F4C5C] hover:bg-[#164E63] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Print QR Rx
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <Fallback108Modal
        emergency={fallbackModalCase}
        onClose={() => setFallbackModalCase(null)}
      />
    </AppShell>
  );
}
