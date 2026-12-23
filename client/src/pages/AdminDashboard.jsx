import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  Ambulance,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FastForward,
  Radio,
  ShieldAlert,
  UserCheck,
  UserX,
  Wrench
} from 'lucide-react';
import { motion } from 'framer-motion';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';
import api from '../services/api';
import { getSocket } from '../services/socket';
import { useToast } from '../context/ToastContext';
import AppShell from '../components/AppShell';
import StatCard from '../components/StatCard';
import LocationMap from '../components/LocationMap';
import EmergencyCard from '../components/EmergencyCard';
import Fallback108Modal from '../components/Fallback108Modal';
import SmsSimulatorWidget from '../components/SmsSimulatorWidget';
import ConfirmationDialog from '../components/ConfirmationDialog';
import EmptyState from '../components/EmptyState';
import LoadingState from '../components/LoadingState';
import AmbulanceProgress from '../components/AmbulanceProgress';
import { useLanguage } from '../i18n/LanguageContext';

const SOURCE_COLORS = ['#0F4C5C', '#4F46E5', '#F59E0B'];
const URGENCY_COLORS = {
  Critical: '#DC2626',
  High: '#F59E0B',
  Moderate: '#64748B'
};

export default function AdminDashboard() {
  const { t } = useLanguage();
  const { pushToast } = useToast();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'home';

  const [analytics, setAnalytics] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [emergencies, setEmergencies] = useState([]);
  const [ambulances, setAmbulances] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showDemoControls, setShowDemoControls] = useState(false);
  const [showSimWidget, setShowSimWidget] = useState(false);
  const [fallbackModalCase, setFallbackModalCase] = useState(null);
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [busy, setBusy] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [anRes, docRes, emRes, ambRes] = await Promise.all([
        api.get('/admin/analytics'),
        api.get('/admin/doctors'),
        api.get('/emergencies'),
        api.get('/admin/ambulances')
      ]);
      setAnalytics(anRes.data.analytics);
      setDoctors(docRes.data.doctors || []);
      setEmergencies(emRes.data.emergencies || []);
      setAmbulances(ambRes.data.ambulances || []);
    } catch (err) {
      pushToast({
        title: 'Load Error',
        message: err.response?.data?.message || 'Unable to load operations data.',
        type: 'error',
        recordNotification: false
      });
    } finally {
      setLoading(false);
    }
  }, [pushToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const refresh = () => loadAll();
    const onFallback = ({ emergency }) => {
      refresh();
      if (emergency) {
        pushToast({
          title: '108 Fallback Triggered',
          message: `Case #${emergency._id.slice(-6).toUpperCase()} escalated to 108.`,
          type: 'error'
        });
      }
    };

    socket.on('emergency:updated', refresh);
    socket.on('emergency:fallback_108', onFallback);
    socket.on('doctor:presence', refresh);
    socket.on('ambulance:updated', refresh);

    return () => {
      socket.off('emergency:updated', refresh);
      socket.off('emergency:fallback_108', onFallback);
      socket.off('doctor:presence', refresh);
      socket.off('ambulance:updated', refresh);
    };
  }, [loadAll, pushToast]);

  const handleVerifyDoctor = async (doctorId, isVerified) => {
    setBusy(true);
    try {
      await api.patch(`/admin/doctors/${doctorId}/verify`, { isVerified });
      setRevokeTarget(null);
      pushToast({
        title: isVerified ? 'Doctor Verified' : 'Verification Revoked',
        message: isVerified
          ? 'Doctor can now go online and accept SOS cases.'
          : 'Doctor privileges revoked and set offline.',
        type: isVerified ? 'success' : 'warning'
      });
      loadAll();
    } catch (err) {
      pushToast({
        title: 'Verification Failed',
        message: err.response?.data?.message || 'Unable to update doctor status.',
        type: 'error',
        recordNotification: false
      });
    } finally {
      setBusy(false);
    }
  };

  const handleAmbulanceStatus = async (ambId, status) => {
    try {
      await api.patch(`/admin/ambulances/${ambId}/status`, { status });
      pushToast({
        title: 'Ambulance Updated',
        message: `Unit status set to ${status.replace('_', ' ')}.`,
        type: 'info'
      });
      loadAll();
    } catch (err) {
      pushToast({
        title: 'Dispatch Error',
        message: err.response?.data?.message || 'Failed to update ambulance.',
        type: 'error',
        recordNotification: false
      });
    }
  };

  const handleExportCsv = async () => {
    try {
      const res = await api.get('/admin/analytics/export', { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'telecure-pilot-summary.csv';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      pushToast({
        title: 'CSV Exported',
        message: 'Downloaded telecure-pilot-summary.csv',
        type: 'success',
        recordNotification: false
      });
    } catch {
      pushToast({
        title: 'Export Failed',
        message: 'Unable to export pilot summary CSV.',
        type: 'error',
        recordNotification: false
      });
    }
  };

  const handleFastForward = async () => {
    setBusy(true);
    try {
      const res = await api.post('/admin/demo/fast-forward');
      pushToast({
        title: 'Demo Escalation Triggered',
        message: `Case moved to ${res.data.emergency?.status?.toUpperCase()}.`,
        type: 'info'
      });
      if (res.data.emergency?.status === 'fallback_108') {
        setFallbackModalCase(res.data.emergency);
      }
      loadAll();
    } catch (err) {
      pushToast({
        title: 'Fast-Forward Skipped',
        message: err.response?.data?.message || 'No alerted case awaiting response.',
        type: 'warning',
        recordNotification: false
      });
    } finally {
      setBusy(false);
    }
  };

  const handleTrigger108 = async () => {
    setBusy(true);
    try {
      const res = await api.post('/admin/demo/trigger-fallback');
      setFallbackModalCase(res.data.emergency);
      pushToast({
        title: 'Demo 108 Fallback Activated',
        message: 'Showing fallback emergency view.',
        type: 'warning'
      });
      loadAll();
    } catch (err) {
      const existingFallback = emergencies.find((e) => e.status === 'fallback_108');
      if (existingFallback) {
        setFallbackModalCase(existingFallback);
      } else {
        pushToast({
          title: 'Trigger Skipped',
          message: err.response?.data?.message || 'No active emergency available.',
          type: 'warning',
          recordNotification: false
        });
      }
    } finally {
      setBusy(false);
    }
  };

  // Map Markers (Active emergencies + Verified online doctors + Ambulances)
  const operationsMarkers = useMemo(() => {
    const list = [];
    emergencies.slice(0, 12).forEach((em) => {
      if (typeof em.location?.lat === 'number' && typeof em.location?.lng === 'number') {
        list.push({
          id: `em-${em._id}`,
          lat: em.location.lat,
          lng: em.location.lng,
          type: 'patient',
          label: `#${em._id.slice(-6).toUpperCase()} (${em.urgency.toUpperCase()})`,
          sublabel: `${em.symptoms} — ${em.status.replace('_', ' ')}`
        });
      }
    });
    doctors.forEach((doc) => {
      if (doc.isVerified && typeof doc.location?.lat === 'number') {
        list.push({
          id: `doc-${doc._id}`,
          lat: doc.location.lat,
          lng: doc.location.lng,
          type: 'doctor',
          label: `Dr. ${doc.name} (${doc.isOnline ? 'Online' : 'Offline'})`,
          sublabel: doc.location.address
        });
      }
    });
    ambulances.forEach((amb) => {
      if (typeof amb.currentLocation?.lat === 'number') {
        list.push({
          id: `amb-${amb._id}`,
          lat: amb.currentLocation.lat,
          lng: amb.currentLocation.lng,
          type: 'ambulance',
          label: `Ambulance ${amb.vehicleNumber}`,
          sublabel: `Status: ${amb.status.replace('_', ' ')}`
        });
      }
    });
    return list;
  }, [emergencies, doctors, ambulances]);

  // Derived Real Analytics Datasets for Recharts
  const urgencyChartData = useMemo(
    () => [
      { name: 'Critical', label: t('urgencyCritical'), count: analytics?.byUrgency?.critical ?? 0 },
      { name: 'High', label: t('urgencyHigh'), count: analytics?.byUrgency?.high ?? 0 },
      { name: 'Moderate', label: t('urgencyModerate'), count: analytics?.byUrgency?.moderate ?? 0 }
    ],
    [analytics, t]
  );

  const sourceChartData = useMemo(
    () => [
      { name: 'Web App', label: t('sourceWeb'), value: analytics?.bySource?.web ?? 0 },
      { name: 'SMS', label: t('sourceSms'), value: analytics?.bySource?.sms ?? 0 },
      { name: 'Missed Call', label: t('sourceMissedCall'), value: analytics?.bySource?.missed_call ?? 0 }
    ],
    [analytics, t]
  );

  const timelineChartData = useMemo(() => {
    const buckets = new Map();
    emergencies.forEach((em) => {
      if (!em.createdAt) return;
      const d = new Date(em.createdAt);
      const label = `${String(d.getHours()).padStart(2, '0')}:00`;
      buckets.set(label, (buckets.get(label) || 0) + 1);
    });
    return Array.from(buckets.entries())
      .map(([hour, cases]) => ({ hour, cases }))
      .slice(-8);
  }, [emergencies]);

  const responseTimeData = useMemo(() => {
    return emergencies
      .filter((e) => e.acceptedAt && e.createdAt)
      .slice(0, 8)
      .reverse()
      .map((e) => ({
        caseId: `#${e._id.slice(-4).toUpperCase()}`,
        seconds: Math.max(
          1,
          Math.round(((new Date(e.acceptedAt) - new Date(e.createdAt)) / 1000) * 10) / 10
        )
      }));
  }, [emergencies]);

  return (
    <AppShell title={t('adminEmergencyCenter')} breadcrumb={['TeleCure', t('roleAdmin')]}>
      <div className="space-y-6">
        {/* Executive Header Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              {t('adminEmergencyCenter')}
            </h2>
            <p className="text-xs sm:text-sm text-[#64748B]">
              {t('adminMonitoringDescription')}
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="min-h-[42px] px-4 rounded-lg bg-[#0F4C5C] hover:bg-[#164E63] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-sm"
          >
            <Download className="w-4 h-4" />
            {t('adminExportSummary')}
          </button>
        </div>

        {/* Top 5 KPI Cards */}
        <section className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4">
          <StatCard
            label={t('adminTotalEmergencies')}
            value={analytics?.totalEmergencies ?? 0}
            icon={Activity}
            tone="primary"
          />
          <StatCard
            label={t('adminActiveEmergencies')}
            value={analytics?.activeEmergencies ?? 0}
            icon={Radio}
            tone={(analytics?.activeEmergencies ?? 0) > 0 ? 'warning' : 'default'}
          />
          <StatCard
            label={t('adminAverageResponse')}
            value={`${analytics?.avgResponseTimeSec ?? 0}s`}
            icon={Clock}
            tone="default"
          />
          <StatCard
            label={t('adminAlertDelivery')}
            value={`${analytics?.alertDeliveryRatePct ?? 0}%`}
            icon={CheckCircle2}
            tone="success"
          />
          <StatCard
            label={t('adminResolutionRate')}
            value={`${analytics?.resolutionRatePct ?? 0}%`}
            subtext={`${analytics?.fallback108Count ?? 0} ${t('admin108Fallbacks')}`}
            icon={BarChart3}
            tone="default"
          />
        </section>

        {/* E. Collapsible Review Demo Controls (Clearly Distinguished as Simulated) */}
        <section className="bg-white rounded-xl border border-amber-300 shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => setShowDemoControls((v) => !v)}
            className="w-full px-5 py-3 bg-amber-50 hover:bg-amber-100/70 flex items-center justify-between text-left transition"
          >
            <div className="flex items-center gap-2.5">
              <Wrench className="w-4 h-4 text-amber-800" />
              <span className="text-xs sm:text-sm font-bold text-amber-950">
                {t('adminReviewDemo')}
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-200/80 text-amber-950 text-[10px] font-bold uppercase">
                {t('adminSimulationOnly')}
              </span>
            </div>
            {showDemoControls ? (
              <ChevronUp className="w-4 h-4 text-amber-900" />
            ) : (
              <ChevronDown className="w-4 h-4 text-amber-900" />
            )}
          </button>

          {showDemoControls && (
            <div className="p-4 border-t border-amber-200 bg-white space-y-3">
              <p className="text-xs text-[#64748B]">
                These controls are strictly for academic demonstration and project review—separate
                from live clinical operations.
              </p>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleFastForward}
                  className="min-h-[40px] px-4 rounded-lg bg-[#F59E0B] hover:bg-amber-600 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <FastForward className="w-4 h-4" />
                  Fast-Forward Escalation Timer
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleTrigger108}
                  className="min-h-[40px] px-4 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                >
                  <ShieldAlert className="w-4 h-4" />
                  Trigger 108 Fallback View
                </button>
                <button
                  type="button"
                  onClick={() => setShowSimWidget((v) => !v)}
                  className="min-h-[40px] px-4 rounded-lg border border-[#E2E8F0] bg-[#F5F8FA] hover:bg-slate-100 text-slate-800 text-xs font-semibold"
                >
                  {showSimWidget ? 'Hide SMS/Missed-Call Simulator' : 'Open SMS/Missed-Call Simulator'}
                </button>
              </div>
            </div>
          )}
        </section>

        {showSimWidget && <SmsSimulatorWidget onCreated={loadAll} />}

        {/* Main Operations Split: LEFT Live Map, RIGHT Active Emergency Feed */}
        {activeTab === 'home' && (
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">{t('adminLiveMap')}</h3>
                <span className="text-xs text-[#64748B]">
                  {operationsMarkers.length} {t('adminTrackedUnits')}
                </span>
              </div>
              <LocationMap
                interactive={false}
                heightClass="h-[380px]"
                markers={operationsMarkers}
              />
            </div>

            <div className="lg:col-span-5 bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-4 sm:p-5 space-y-3 flex flex-col">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">{t('adminLiveFeed')}</h3>
                <span className="text-xs font-semibold text-[#0F4C5C]">
                  {emergencies.length} cases
                </span>
              </div>

              <div className="flex-1 max-h-[410px] overflow-y-auto space-y-3 pr-1">
                {loading ? (
                  <LoadingState rows={3} />
                ) : emergencies.length === 0 ? (
                  <EmptyState title={t('adminNoEmergencies')} />
                ) : (
                  emergencies.map((em) => (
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
                  ))
                )}
              </div>
            </div>
          </section>
        )}

        {/* A. Emergency Analytics (Recharts) & D. Pilot Evaluation Summary */}
        {(activeTab === 'home' || activeTab === 'analytics') && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {t('adminEmergencyAnalytics')}
              </h3>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Emergencies Over Time */}
              <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-4 sm:p-5">
                <h4 className="text-sm font-bold text-slate-800 mb-3">
                  {t('adminHourlyEmergencies')}
                </h4>
                <div className="h-56">
                  {timelineChartData.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-[#64748B]">
                      {t('adminNoTimeSeries')}
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={timelineChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="hour" tick={{ fontSize: 11, fill: '#64748B' }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                        <Tooltip />
                        <Bar dataKey="cases" fill="#0F4C5C" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              {/* Response-Time Analytics */}
              <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-4 sm:p-5">
                <h4 className="text-sm font-bold text-slate-800 mb-3">
                  {t('adminResponseTime')}
                </h4>
                <div className="h-56">
                  {responseTimeData.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-[#64748B]">
                      {t('adminNoResponseTimes')}
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={responseTimeData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                        <XAxis dataKey="caseId" tick={{ fontSize: 11, fill: '#64748B' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                        <Tooltip />
                        <Bar dataKey="seconds" fill="#16A34A" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              {/* Urgency Distribution */}
              <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-4 sm:p-5">
                <h4 className="text-sm font-bold text-slate-800 mb-3">{t('adminUrgencyDistribution')}</h4>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={urgencyChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip />
                      <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                        {urgencyChartData.map((entry) => (
                          <Cell
                            key={entry.name}
                            fill={URGENCY_COLORS[entry.name] || '#0F4C5C'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Source Distribution: Web vs SMS vs Missed Call */}
              <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-4 sm:p-5">
                <h4 className="text-sm font-bold text-slate-800 mb-3">
                  {t('adminSourceChannel')}
                </h4>
                <div className="h-56 flex items-center">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={sourceChartData}
                        dataKey="value"
                        nameKey="label"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={78}
                        paddingAngle={3}
                      >
                        {sourceChartData.map((entry, idx) => (
                          <Cell
                            key={entry.name}
                            fill={SOURCE_COLORS[idx % SOURCE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-2 pr-4 shrink-0 text-xs">
                    {sourceChartData.map((s, idx) => (
                      <div key={s.name} className="flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-sm"
                          style={{ backgroundColor: SOURCE_COLORS[idx % SOURCE_COLORS.length] }}
                        />
                        <span className="font-medium text-slate-700">
                          {s.label}: <strong>{s.value}</strong>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Pilot Evaluation Summary Panel */}
            {analytics && (
              <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 flex-1">
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-[#64748B]">
                      Avg Response
                    </div>
                    <div className="text-lg font-bold text-[#0F4C5C]">
                      {analytics.avgResponseTimeSec}s
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-[#64748B]">
                      Alert Delivery
                    </div>
                    <div className="text-lg font-bold text-[#16A34A]">
                      {analytics.alertDeliveryRatePct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-[#64748B]">
                      Resolution Rate
                    </div>
                    <div className="text-lg font-bold text-slate-900">
                      {analytics.resolutionRatePct}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-[#64748B]">
                      Critical Cases
                    </div>
                    <div className="text-lg font-bold text-[#DC2626]">
                      {analytics.byUrgency?.critical ?? 0}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-[#64748B]">
                      Channels (W / S / M)
                    </div>
                    <div className="text-sm font-bold text-slate-800">
                      {analytics.bySource?.web ?? 0} / {analytics.bySource?.sms ?? 0} /{' '}
                      {analytics.bySource?.missed_call ?? 0}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="min-h-[40px] px-4 rounded-lg border border-[#E2E8F0] bg-[#F5F8FA] hover:bg-slate-100 text-xs font-semibold text-[#0F4C5C] inline-flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  Download CSV
                </button>
              </div>
            )}
          </section>
        )}

        {/* B. Doctor Management & C. Ambulance Monitoring */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {(activeTab === 'home' || activeTab === 'doctors') && (
            <div
              className={`${
                activeTab === 'doctors' ? 'lg:col-span-12' : 'lg:col-span-7'
              } bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-5 space-y-4`}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-slate-900">
                  Doctor Network &amp; Verification
                </h3>
                <span className="text-xs text-[#64748B]">{doctors.length} registered</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-[#64748B] uppercase">
                      <th className="py-2.5 pr-3 font-semibold">Doctor</th>
                      <th className="py-2.5 pr-3 font-semibold">Reg. No.</th>
                      <th className="py-2.5 pr-3 font-semibold">Status</th>
                      <th className="py-2.5 pr-3 font-semibold">Presence</th>
                      <th className="py-2.5 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {doctors.map((doc) => (
                      <tr key={doc._id}>
                        <td className="py-3 pr-3">
                          <div className="font-semibold text-slate-900">Dr. {doc.name}</div>
                          <div className="text-[11px] text-[#64748B]">{doc.specialization}</div>
                        </td>
                        <td className="py-3 pr-3 font-mono text-slate-700">{doc.registrationNo}</td>
                        <td className="py-3 pr-3">
                          {doc.isVerified ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-50 text-[#16A34A] border border-emerald-200 font-semibold">
                              Verified
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 text-amber-900 border border-amber-200 font-semibold">
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-3">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <span
                              className={`w-2 h-2 rounded-full ${
                                doc.isOnline ? 'bg-[#16A34A]' : 'bg-slate-400'
                              }`}
                            />
                            {doc.isOnline ? 'Online' : 'Offline'}
                          </span>
                        </td>
                        <td className="py-3 text-right">
                          {doc.isVerified ? (
                            <button
                              type="button"
                              onClick={() => setRevokeTarget(doc)}
                              className="px-2.5 py-1.5 rounded-lg border border-red-200 text-[#DC2626] hover:bg-red-50 font-semibold inline-flex items-center gap-1"
                            >
                              <UserX className="w-3.5 h-3.5" />
                              Revoke
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleVerifyDoctor(doc._id, true)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#16A34A] hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                              Verify
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {(activeTab === 'home' || activeTab === 'ambulances') && (
            <div
              className={`${
                activeTab === 'ambulances' ? 'lg:col-span-12' : 'lg:col-span-5'
              } bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-5 space-y-4`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Ambulance className="w-5 h-5 text-[#0F4C5C]" />
                  <h3 className="text-base font-bold text-slate-900">108 Ambulance Fleet</h3>
                </div>
                <span className="text-xs text-[#64748B]">{ambulances.length} units</span>
              </div>

              <div className="space-y-3">
                {ambulances.map((amb) => (
                  <div
                    key={amb._id}
                    className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F5F8FA] space-y-3 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-slate-900">{amb.vehicleNumber}</div>
                        <div className="text-xs text-[#64748B]">
                          {amb.driverName} • {amb.driverPhone}
                        </div>
                        <div className="text-[11px] text-[#64748B] mt-0.5">
                          {amb.baseLocationName} (
                          {amb.currentLocation?.lat?.toFixed(3)},{' '}
                          {amb.currentLocation?.lng?.toFixed(3)})
                        </div>
                        {amb.emergencyId && (
                          <div className="text-[11px] font-semibold text-[#0F4C5C] mt-1">
                            Assigned Case: #{amb.emergencyId._id?.slice(-6).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[11px] font-bold uppercase text-slate-800">
                        {amb.status.replace('_', ' ')}
                      </span>
                    </div>

                    <AmbulanceProgress status={amb.status} />

                    <div className="flex flex-wrap gap-1.5">
                      {['requested', 'en_route', 'arrived', 'available'].map((st) => (
                        <motion.button
                          key={st}
                          type="button"
                          onClick={() => handleAmbulanceStatus(amb._id, st)}
                          whileTap={{ scale: 0.97 }}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition ${
                            amb.status === st
                              ? 'bg-[#0F4C5C] text-white border-[#0F4C5C]'
                              : 'bg-white text-slate-700 border-[#E2E8F0] hover:bg-slate-50'
                          }`}
                        >
                          {st.replace('_', ' ')}
                        </motion.button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      <Fallback108Modal
        emergency={fallbackModalCase}
        onClose={() => setFallbackModalCase(null)}
      />

      <ConfirmationDialog
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        onConfirm={() => revokeTarget && handleVerifyDoctor(revokeTarget._id, false)}
        title="Revoke Doctor Verification"
        message={
          revokeTarget
            ? `Revoking verification for Dr. ${revokeTarget.name} will immediately mark them offline and block SOS alerts and prescriptions.`
            : ''
        }
        confirmLabel="Revoke Access"
        tone="critical"
        busy={busy}
      />
    </AppShell>
  );
}
