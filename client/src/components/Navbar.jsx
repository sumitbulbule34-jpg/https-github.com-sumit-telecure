import { Link, useNavigate } from 'react-router-dom';
import { PhoneCall, LogOut, ShieldCheck, Globe, HeartPulse } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const { lang, toggleLanguage, t } = useLanguage();
  const navigate = useNavigate();

  const roleLabels = {
    patient: t('rolePatient'),
    doctor: t('roleDoctor'),
    worker: t('roleWorker'),
    admin: t('roleAdmin')
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="no-print sticky top-0 z-40 shadow-sm">
      {/* Clinical Safety Bar */}
      <div className="bg-slate-900 text-slate-100 text-xs sm:text-sm py-2 px-4 flex flex-wrap items-center justify-center gap-3">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <PhoneCall className="w-4 h-4 text-red-400 shrink-0" />
          {t('safetyBar')}
        </span>
        <a
          href="tel:108"
          className="inline-flex items-center gap-1 bg-red-600 hover:bg-red-700 text-white font-semibold px-2.5 py-0.5 rounded-full text-xs transition"
        >
          108
        </a>
      </div>

      {/* Main Navigation Header */}
      <nav className="bg-[#0F4C5C] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center border border-white/20">
              <HeartPulse className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="text-lg sm:text-xl font-bold tracking-tight leading-tight">
                {t('appTitle')}
              </div>
              <div className="text-xs text-teal-100">{t('appSubtitle')}</div>
            </div>
          </Link>

          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            {/* Language Toggle EN | ಕನ್ನಡ */}
            <button
              type="button"
              onClick={() => toggleLanguage()}
              className="min-h-[42px] px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 border border-white/20 text-sm font-semibold flex items-center gap-1.5 transition"
              aria-label="Toggle Language English or Kannada"
            >
              <Globe className="w-4 h-4" />
              <span className={lang === 'en' ? 'underline decoration-2 underline-offset-4' : 'opacity-75'}>
                EN
              </span>
              <span className="opacity-50">|</span>
              <span className={lang === 'kn' ? 'underline decoration-2 underline-offset-4' : 'opacity-75'}>
                ಕನ್ನಡ
              </span>
            </button>

            {user ? (
              <>
                <div className="hidden md:flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-lg border border-white/15 text-sm">
                  <ShieldCheck className="w-4 h-4 text-teal-200" />
                  <span className="font-semibold">{user.name}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-white/20 text-white">
                    {roleLabels[user.role] || user.role}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="min-h-[42px] px-3.5 py-2 rounded-lg bg-slate-800/70 hover:bg-slate-900 text-sm font-semibold inline-flex items-center gap-1.5 transition"
                >
                  <LogOut className="w-4 h-4" />
                  <span>{t('navLogout')}</span>
                </button>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="min-h-[42px] px-4 py-2 rounded-lg bg-white/15 hover:bg-white/25 text-sm font-semibold inline-flex items-center transition"
                >
                  {t('navLogin')}
                </Link>
                <Link
                  to="/register"
                  className="min-h-[42px] px-4 py-2 rounded-lg bg-white text-[#0F4C5C] hover:bg-teal-50 text-sm font-bold inline-flex items-center transition"
                >
                  {t('navRegister')}
                </Link>
              </div>
            )}
          </div>
        </div>
      </nav>
    </header>
  );
}
