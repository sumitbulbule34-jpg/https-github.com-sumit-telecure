import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { motion } from 'framer-motion';
import {
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  HeartPulse,
  KeyRound,
  LogIn,
  MapPin,
  PhoneCall,
  ShieldCheck,
  Users
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import { useToast } from '../context/ToastContext';
import LanguageSwitcher from '../components/LanguageSwitcher';
import ConnectivityIndicator from '../components/ConnectivityIndicator';
import Modal from '../components/Modal';

const DEMO_GROUPS = [
  {
    roleKey: 'rolePatient',
    accounts: [
      { label: 'Lakshmi Devi', email: 'patient@telecure.in', noteKey: 'demoLocationYelahanka' }
    ]
  },
  {
    roleKey: 'roleDoctor',
    accounts: [
      { label: 'Dr. Meera Nair', email: 'dr.meera@telecure.in', noteKey: 'demoVerifiedNearest' },
      { label: 'Dr. Arjun Gowda', email: 'dr.arjun@telecure.in', noteKey: 'demoVerifiedBackup' },
      { label: 'Dr. Kavya Rao', email: 'dr.kavya@telecure.in', noteKey: 'demoUnverified' }
    ]
  },
  {
    roleKey: 'roleWorker',
    accounts: [
      { label: 'Savitha (ASHA)', email: 'worker@telecure.in', noteKey: 'demoLocationDevanahalliPhc' }
    ]
  },
  {
    roleKey: 'roleAdmin',
    accounts: [
      { label: 'Dr. Ramesh Kulkarni', email: 'admin@telecure.in', noteKey: 'demoLocationDistrictHq' }
    ]
  }
];

export default function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const { lang, setLang, t } = useLanguage();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState(() => localStorage.getItem('telecure_remember_email') || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() =>
    Boolean(localStorage.getItem('telecure_remember_email'))
  );
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showDemo, setShowDemo] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);

  const isDemoMode = import.meta.env.DEV || import.meta.env.VITE_SHOW_DEMO === 'true';
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();

  const performLogin = async (loginEmail, loginPassword) => {
    setBusy(true);
    setError('');
    try {
      const user = await login(loginEmail, loginPassword);
      if (user.role === 'doctor') {
        setLang('en');
      }
      if (rememberMe) {
        localStorage.setItem('telecure_remember_email', loginEmail);
      } else {
        localStorage.removeItem('telecure_remember_email');
      }
      pushToast({
        title: t('signedInTitle'),
        message: `${t('welcomeBack')}, ${user.name}`,
        type: 'success',
        recordNotification: false
      });
      navigate(`/${user.role}`);
    } catch (err) {
      setError(err.response?.data?.message || t('signInError'));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    performLogin(email, password);
  };

  const handleDemoLogin = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('Password@123');
    performLogin(demoEmail, 'Password@123');
  };

  const handleGoogleSuccess = async ({ credential }) => {
    if (!credential) {
      setError(t('googleCredentialMissing'));
      return;
    }

    setGoogleBusy(true);
    setError('');
    try {
      const user = await loginWithGoogle(credential);
      pushToast({
        title: t('signedInTitle'),
        message: `${t('welcomeBack')}, ${user.name}`,
        type: 'success',
        recordNotification: false
      });
      navigate('/patient');
    } catch (err) {
      const message =
        err.response?.status === 403
          ? t('googlePatientOnly')
          : err.response?.status === 503
          ? t('googleSignInNotConfigured')
          : err.response?.status === 401
          ? t('googleInvalidCredential')
          : err.response?.data?.message || t('googleSignInFailed');
      setError(message);
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleGoogleError = () => {
    setGoogleBusy(false);
    setError(t('googlePopupError'));
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F8FA]">
      {/* Subtle Clinical 108 Safety Bar */}
      <div className="bg-[#0F4C5C] text-white text-xs py-2 px-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 mx-auto sm:mx-0">
          <PhoneCall className="w-3.5 h-3.5 text-red-300 shrink-0" />
          <span className="font-medium">{t('safetyBar')}</span>
          <a
            href="tel:108"
            className="px-2 py-0.5 rounded bg-[#DC2626] hover:bg-red-700 text-white font-bold text-[11px]"
          >
            108
          </a>
        </div>
        <div className="flex items-center gap-2 mx-auto sm:mx-0">
          <ConnectivityIndicator />
          <LanguageSwitcher variant="dark" />
        </div>
      </div>

      {/* Split Screen */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12">
        {/* Left Clinical Brand & Trust Panel */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}
          className="lg:col-span-6 bg-[#0F4C5C] text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between"
        >
          <div className="space-y-8 max-w-xl">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
                <HeartPulse className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="text-xl font-bold tracking-tight">{t('appTitle')}</div>
                <div className="text-xs text-teal-200">{t('appSubtitle')}</div>
              </div>
            </div>

            <div className="space-y-4">
              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                {t('loginHeroTitle')}
              </h1>
              <p className="text-sm sm:text-base text-teal-100 leading-relaxed">
                {t('loginHeroDescription')}
              </p>
            </div>

            {/* Clean SaaS Dispatch Flow Preview Card */}
            <div className="bg-white/10 border border-white/15 rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between text-xs font-semibold text-teal-200 uppercase tracking-wider">
                <span>{t('liveDispatchPipeline')}</span>
                <span>{t('escalationSla')}</span>
              </div>
              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div className="bg-white/10 rounded-lg p-3">
                  <div className="font-bold text-white">{t('redFlagTriage')}</div>
                  <div className="text-teal-100 mt-1">{t('detectCriticalSymptoms')}</div>
                </div>
                <div className="bg-white/10 rounded-lg p-3">
                  <div className="font-bold text-white">{t('nearestDoctor')}</div>
                  <div className="text-teal-100 mt-1">{t('atomicDoctorClaim')}</div>
                </div>
                <div className="bg-white/10 rounded-lg p-3">
                  <div className="font-bold text-white">{t('ambulanceAndPrescription')}</div>
                  <div className="text-teal-100 mt-1">{t('verifiedAmbulancePrescription')}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Trust Section */}
          <div className="pt-10 mt-10 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-xl">
            <div className="flex items-start gap-2.5">
              <Users className="w-4 h-4 text-teal-200 shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="font-semibold text-white">{t('communityFocused')}</div>
                <div className="text-teal-200">{t('ruralAshaCare')}</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-teal-200 shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="font-semibold text-white">{t('verifiedNetwork')}</div>
                <div className="text-teal-200">{t('kmcApprovedClinicians')}</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-teal-200 shrink-0 mt-0.5" />
              <div className="text-xs">
                <div className="font-semibold text-white">{t('locationAware')}</div>
                <div className="text-teal-200">{t('nearestResponseRouting')}</div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Right Sign-In Column */}
        <div className="lg:col-span-6 p-6 sm:p-10 lg:p-16 flex items-center justify-center">
          <div className="w-full max-w-md space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.32, delay: 0.06, ease: 'easeOut' }}
              className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-6 sm:p-8 space-y-5"
              whileHover={{ y: -1 }}
            >
              <div>
                <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                  {t('loginHeading')}
                </h2>
                <p className="text-sm text-[#64748B] mt-1">
                  {t('loginDescription')}
                </p>
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-800 text-xs font-medium">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="login-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t('emailAddress')}
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@telecure.in"
                    className="w-full h-11 px-3.5 rounded-lg border border-[#E2E8F0] text-sm text-slate-900 bg-white focus:border-[#0F4C5C]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700">
                      {t('password')}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotOpen(true);
                      }}
                      className="text-xs font-medium text-[#0F4C5C] hover:underline"
                    >
                      {t('forgotPassword')}
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={t('enterPassword')}
                      className="w-full h-11 pl-3.5 pr-11 rounded-lg border border-[#E2E8F0] text-sm text-slate-900 bg-white focus:border-[#0F4C5C]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[#64748B] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-[#0F4C5C]"
                  />
                  <span>{t('rememberEmail')}</span>
                </label>

                <motion.button
                  type="submit"
                  disabled={busy}
                  whileTap={{ scale: 0.97 }}
                  className="w-full h-11 rounded-lg bg-[#0F4C5C] hover:bg-[#164E63] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition disabled:opacity-60"
                >
                  <LogIn className="w-4 h-4" />
                  <span>{busy ? t('signingIn') : t('navLogin')}</span>
                </motion.button>
              </form>

              {googleClientId ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3 text-xs text-[#64748B]">
                    <span className="h-px flex-1 bg-slate-200" />
                    <span>{t('or')}</span>
                    <span className="h-px flex-1 bg-slate-200" />
                  </div>
                  <div className="flex justify-center">
                    {googleBusy ? (
                      <span className="text-sm text-[#64748B]">{t('signingIn')}</span>
                    ) : (
                      <GoogleLogin
                        onSuccess={handleGoogleSuccess}
                        onError={handleGoogleError}
                        theme="outline"
                        size="large"
                        shape="rectangular"
                        text="continue_with"
                        locale={lang === 'kn' ? 'kn' : 'en'}
                      />
                    )}
                  </div>
                </div>
              ) : (
                <p className="text-center text-xs text-[#64748B]">
                  {t('googleSignInNotConfigured')}
                </p>
              )}

              <div className="pt-2 border-t border-slate-100 text-center text-xs text-[#64748B]">
                {t('needTeleCureAccount')}{' '}
                <Link to="/register" className="font-semibold text-[#0F4C5C] hover:underline">
                  {t('navRegister')}
                </Link>
              </div>
            </motion.div>

            {/* Collapsible Demo Account Selector (Dev/Demo Mode Only) */}
            {isDemoMode && (
              <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-sm overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowDemo((v) => !v)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left bg-slate-50 hover:bg-slate-100 transition"
                >
                  <span className="inline-flex items-center gap-2 text-xs font-bold text-slate-800">
                    <KeyRound className="w-4 h-4 text-[#0F4C5C]" />
                    {t('demoAccountsHeading')}
                  </span>
                  {showDemo ? (
                    <ChevronUp className="w-4 h-4 text-slate-500" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-500" />
                  )}
                </button>

                {showDemo && (
                  <div className="p-4 space-y-3 border-t border-[#E2E8F0]">
                    <p className="text-[11px] text-[#64748B]">
                      {t('seededPassword')} <code className="font-mono font-semibold">Password@123</code>
                    </p>
                    <div className="space-y-3">
                      {DEMO_GROUPS.map((group) => (
                        <div key={group.roleKey} className="space-y-1.5">
                          <div className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                            {t(group.roleKey)}
                          </div>
                          <div className="space-y-1.5">
                            {group.accounts.map((acc) => (
                              <div
                                key={acc.email}
                                className="flex items-center justify-between gap-2 p-2 rounded-lg border border-[#E2E8F0] bg-[#F5F8FA]"
                              >
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-slate-900 truncate">
                                    {acc.label}
                                  </div>
                                  <div className="text-[11px] text-[#64748B] truncate">
                                    {acc.email} • {t(acc.noteKey)}
                                  </div>
                                </div>
                                <motion.button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleDemoLogin(acc.email)}
                                  whileTap={{ scale: 0.97 }}
                                  className="px-2.5 py-1.5 rounded-md bg-[#0F4C5C] hover:bg-[#164E63] text-white text-[11px] font-semibold shrink-0"
                                >
                                  {t('signIn')}
                                </motion.button>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title={t('resetAccountPassword')}
        subtitle={t('accountRecoverySubtitle')}
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#334155]">
            {t('passwordResetUnavailable')}
          </p>
          <button
            type="button"
            onClick={() => setForgotOpen(false)}
            className="w-full h-10 rounded-lg bg-[#0F4C5C] text-white text-sm font-semibold"
          >
            {t('returnToSignIn')}
          </button>
        </div>
      </Modal>
    </div>
  );
}
