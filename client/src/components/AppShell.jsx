import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { HeartPulse, LogOut, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';
import AppSidebar, { getRoleNavItems } from './AppSidebar';
import AppHeader from './AppHeader';

export default function AppShell({ title, breadcrumb = [], children }) {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const navItems = user ? getRoleNavItems(user.role, t) : [];
  const currentFull = `${location.pathname}${location.search}`;

  const handleLogout = () => {
    setMobileDrawerOpen(false);
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-[#F5F8FA] text-[#334155]">
      {user && (
        <AppSidebar collapsed={collapsed} onToggleCollapse={() => setCollapsed((c) => !c)} />
      )}

      {/* Mobile Drawer */}
      {user && mobileDrawerOpen && (
        <div className="no-print fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full shadow-2xl flex flex-col z-10">
            <div className="h-16 px-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#0F4C5C] text-white flex items-center justify-center">
                  <HeartPulse className="w-4 h-4" />
                </div>
                <span className="font-bold text-slate-900">{t('appTitle')}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="p-2 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = currentFull === item.path;
                return (
                  <Link
                    key={item.id}
                    to={item.path}
                    onClick={() => setMobileDrawerOpen(false)}
                    className={`min-h-[46px] px-3.5 rounded-lg flex items-center gap-3 text-sm font-medium ${
                      active ? 'bg-[#0F4C5C] text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="p-3 border-t border-[#E2E8F0]">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full min-h-[46px] px-3.5 rounded-lg border border-[#E2E8F0] text-sm font-semibold text-[#DC2626] flex items-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>{t('navLogout')}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <AppHeader
          title={title}
          breadcrumb={breadcrumb}
          onOpenMobileMenu={() => setMobileDrawerOpen(true)}
        />

        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 md:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      {user && navItems.length > 0 && (
        <nav
          aria-label="Mobile bottom navigation"
          className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#E2E8F0] grid grid-cols-4 h-16"
        >
          {navItems.slice(0, 4).map((item) => {
            const Icon = item.icon;
            const active =
              currentFull === item.path ||
              (item.id === 'home' && location.pathname === item.path && !location.search);
            return (
              <Link
                key={item.id}
                to={item.path}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition ${
                  active ? 'text-[#0F4C5C]' : 'text-[#64748B]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-[76px]">{item.label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
