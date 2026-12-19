import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, HeartPulse, PhoneCall, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { KARNATAKA_PRESETS } from '../utils/constants';
import LanguageSwitcher from '../components/LanguageSwitcher';
import { useLanguage } from '../i18n/LanguageContext';

export default function RegisterPage() {
  const { register } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'patient',
    phone: '',
    specialization: '',
    registrationNo: '',
    presetIndex: 0
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const preset = KARNATAKA_PRESETS[Number(form.presetIndex)] || KARNATAKA_PRESETS[0];
      const user = await register({
        name: form.name,
        email: form.email,
        password: form.password,
        role: form.role,
        phone: form.phone,
        specialization: form.specialization,
        registrationNo: form.registrationNo,
        location: { lat: preset.lat, lng: preset.lng, address: preset.address }
      });
      navigate(`/${user.role}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F8FA]">
      <div className="bg-[#0F4C5C] text-white text-xs py-2 px-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PhoneCall className="w-3.5 h-3.5 text-red-300" />
          <span>{t('safetyBar')}</span>
        </div>
        <LanguageSwitcher variant="dark" />
      </div>

      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="w-full max-w-lg bg-white rounded-xl border border-[#E2E8F0] shadow-sm p-6 sm:p-8 space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#0F4C5C] text-white flex items-center justify-center">
                <HeartPulse className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">Create TeleCure Account</h1>
                <p className="text-xs text-[#64748B]">
                  Doctor accounts require Admin verification before receiving SOS alerts.
                </p>
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full h-11 px-3 rounded-lg border border-[#E2E8F0] text-sm bg-white"
              >
                <option value="patient">Patient</option>
                <option value="doctor">Doctor (Requires Admin Verification)</option>
                <option value="worker">ASHA / Health Worker</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full h-11 px-3 rounded-lg border border-[#E2E8F0] text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full h-11 px-3 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
                <input
                  type="text"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="+91-98450..."
                  className="w-full h-11 px-3 rounded-lg border border-[#E2E8F0] text-sm"
                />
              </div>
            </div>

            {form.role === 'doctor' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-teal-50/70 border border-teal-200 rounded-lg">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Specialization
                  </label>
                  <input
                    type="text"
                    value={form.specialization}
                    onChange={(e) => setForm({ ...form, specialization: e.target.value })}
                    placeholder="Emergency Medicine"
                    className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-xs bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Medical Reg. No.
                  </label>
                  <input
                    type="text"
                    value={form.registrationNo}
                    onChange={(e) => setForm({ ...form, registrationNo: e.target.value })}
                    placeholder="KMC-12345"
                    className="w-full h-10 px-3 rounded-lg border border-[#E2E8F0] text-xs bg-white"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Primary Taluk / Region
              </label>
              <select
                value={form.presetIndex}
                onChange={(e) => setForm({ ...form, presetIndex: e.target.value })}
                className="w-full h-11 px-3 rounded-lg border border-[#E2E8F0] text-sm bg-white"
              >
                {KARNATAKA_PRESETS.map((p, idx) => (
                  <option key={p.name} value={idx}>
                    {p.address}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full h-11 px-3 rounded-lg border border-[#E2E8F0] text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full h-11 rounded-lg bg-[#0F4C5C] hover:bg-[#164E63] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <UserPlus className="w-4 h-4" />
              {busy ? 'Creating Account...' : t('navRegister')}
            </button>
          </form>

          <div className="pt-2 border-t border-slate-100 text-center text-xs text-[#64748B]">
            <Link to="/login" className="inline-flex items-center gap-1 font-semibold text-[#0F4C5C] hover:underline">
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
