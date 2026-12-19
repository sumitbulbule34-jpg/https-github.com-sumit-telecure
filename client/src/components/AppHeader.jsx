import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronRight, HeartPulse, LogOut, Menu, PhoneCall, User as UserIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import LanguageSwitcher from './LanguageSwitcher';
import ConnectivityIndicator from './ConnectivityIndicator';
import NotificationPanel from './NotificationPanel';
import { getOfflineQueue } from '../utils/offlineQueue';

export default function AppHeader({
  title,
  breadcrumb = [],
  onOpenMobileMenu,
  showSafetyBar = true
}) {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [queuedCount, setQueuedCount] = useState(() => getOfflineQueue().length);
  const menuRef = useRef(null);

  useEffect(() => {
    const syncQueueCount = () => setQueuedCount(getOfflineQueue().length);
    const id = setInterval(syncQueueCount, 2000);
    window.addEventListener('storage', syncQueueCount);
    return () => {
      clearInterval(id);
      window.removeEventListener('storage', syncQueueCount);
    };
  }, []);

  useEffect(() => {
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleLogout = () => {
    setMenuOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <header className="no-print sticky top-0 z-30 bg-white border-b border-[#E2E8F0]">
      {showSafetyBar && (
        <div className="bg-[#0F4C5C] text-white text-xs py-1.5 px-4 flex flex-wrap items-center justify-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <PhoneCall className="w-3.5 h-3.5 text-red-300 shrink-0" />
            {t('safetyBar')}
          </span>
          <a
            href="tel:108"
            className="inline-flex items-center px-2 py-0.5 rounded bg-[#DC2626] hover:bg-red-700 text-white font-bold text-[11px] transition"
          >
            108
          </a>
        </div>
      )}

      <div className="h-16 px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {user && onOpenMobileMenu && (
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Open menu"
              className="md:hidden w-10 h-10 rounded-lg border border-[#E2E8F0] flex items-center justify-center text-slate-700 hover:bg-slate-50"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          {!user && (
            <Link to="/" className="flex items-center gap-2 shrink-0">
              <div className="w-8 h-8 rounded-lg bg-[#0F4C5C] text-white flex items-center justify-center">
                <HeartPulse className="w-4 h-4" />
              </div>
              <span className="font-bold text-slate-900">{t('appTitle')}</span>
            </Link>
          )}

          <div className="min-w-0">
            {breadcrumb.length > 0 && (
              <div className="hidden sm:flex items-center gap-1 text-[11px] text-[#64748B]">
                {breadcrumb.map((b, i) => (
                  <span key={i} className="inline-flex items-center gap-1">
                    {i > 0 && <ChevronRight className="w-3 h-3" />}
                    <span>{b}</span>
                  </span>
                ))}
              </div>
            )}
            <h1 className="text-sm sm:text-base font-bold text-slate-900 truncate">
              {title || t('appTitle')}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <ConnectivityIndicator queuedCount={queuedCount} />
          <LanguageSwitcher variant="light" />
          {user && <NotificationPanel />}

          {user ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="User menu"
                className="h-10 px-2.5 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 flex items-center gap-2 transition"
              >
                <div className="w-7 h-7 rounded-md bg-[#0F4C5C] text-white text-xs font-bold flex items-center justify-center">
                  {(user.name || 'U').charAt(0).toUpperCase()}
                </div>
                <span className="hidden lg:inline text-xs font-semibold text-slate-800 max-w-[130px] truncate">
                  {user.name}
                </span>
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl border border-[#E2E8F0] shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-[#E2E8F0] bg-slate-50">
                    <div className="text-xs font-bold text-slate-900 truncate">{user.name}</div>
                    <div className="text-[11px] text-[#64748B] truncate">{user.email}</div>
                  </div>
                  <div className="p-1.5 space-y-1">
                    <Link
                      to={`/${user.role}`}
                      onClick={() => setMenuOpen(false)}
                      className="w-full px-3 py-2 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-100 flex items-center gap-2"
                    >
                      <UserIcon className="w-4 h-4 text-[#0F4C5C]" />
                      <span>{t('navDashboard')}</span>
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-[#DC2626] hover:bg-red-50 flex items-center gap-2"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>{t('navLogout')}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              to="/login"
              className="min-h-[38px] px-3.5 rounded-lg bg-[#0F4C5C] hover:bg-[#164E63] text-white text-xs font-semibold inline-flex items-center"
            >
              {t('navLogin')}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
