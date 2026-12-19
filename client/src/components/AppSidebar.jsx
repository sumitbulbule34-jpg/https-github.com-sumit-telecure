import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  Ambulance,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  FileText,
  HeartPulse,
  LayoutDashboard,
  LogOut,
  MessageSquareWarning,
  ShieldCheck,
  Siren,
  Stethoscope,
  UserPlus,
  Users
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../i18n/LanguageContext';

export function getRoleNavItems(role, t) {
  switch (role) {
    case 'patient':
      return [
        { id: 'home', label: t('navDashboard'), path: '/patient', icon: LayoutDashboard },
        { id: 'sos', label: 'SOS Request', path: '/patient?tab=sos', icon: Siren },
        { id: 'cases', label: t('navCases'), path: '/patient?tab=cases', icon: Activity },
        { id: 'rx', label: t('navPrescriptions'), path: '/patient?tab=rx', icon: FileText }
      ];
    case 'doctor':
      return [
        { id: 'home', label: t('navDashboard'), path: '/doctor', icon: Stethoscope },
        { id: 'cases', label: 'Active Cases', path: '/doctor?tab=cases', icon: Activity },
        { id: 'firstaid', label: 'First-Aid Cards', path: '/doctor?tab=firstaid', icon: HeartPulse },
        { id: 'rx', label: 'Prescription Builder', path: '/doctor?tab=rx', icon: FileText }
      ];
    case 'worker':
      return [
        { id: 'home', label: t('navDashboard'), path: '/worker', icon: LayoutDashboard },
        { id: 'assisted', label: t('navAssistedSos'), path: '/worker?tab=assisted', icon: UserPlus },
        { id: 'sim', label: t('navSimulator'), path: '/worker?tab=simulator', icon: MessageSquareWarning },
        { id: 'cases', label: 'Assisted Cases', path: '/worker?tab=cases', icon: Activity }
      ];
    case 'admin':
      return [
        { id: 'home', label: t('navOperations'), path: '/admin', icon: LayoutDashboard },
        { id: 'analytics', label: t('navAnalytics'), path: '/admin?tab=analytics', icon: BarChart3 },
        { id: 'doctors', label: t('navDoctors'), path: '/admin?tab=doctors', icon: Users },
        { id: 'ambulances', label: t('navAmbulances'), path: '/admin?tab=ambulances', icon: Ambulance }
      ];
    default:
      return [];
  }
}

export default function AppSidebar({ collapsed, onToggleCollapse }) {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  if (!user) return null;

  const navItems = getRoleNavItems(user.role, t);
  const currentFull = `${location.pathname}${location.search}`;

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
    <aside
      className={`no-print hidden md:flex flex-col bg-white border-r border-[#E2E8F0] transition-all duration-200 shrink-0 ${
        collapsed ? 'w-[74px]' : 'w-64'
      }`}
    >
      {/* Brand Header */}
      <div className="h-16 px-4 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
        <Link to={`/${user.role}`} className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#0F4C5C] text-white flex items-center justify-center shrink-0">
            <HeartPulse className="w-5 h-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-base font-bold tracking-tight text-slate-900 truncate">
                {t('appTitle')}
              </div>
              <div className="text-[11px] text-[#64748B] truncate">Emergency Link</div>
            </div>
          )}
        </Link>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      {/* Role Nav */}
      <nav aria-label="Sidebar navigation" className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isExact =
            currentFull === item.path ||
            (item.id === 'home' && location.pathname === item.path && !location.search);
          return (
            <Link
              key={item.id}
              to={item.path}
              title={collapsed ? item.label : undefined}
              className={`min-h-[42px] px-3 py-2 rounded-lg flex items-center gap-3 text-sm font-medium transition ${
                isExact
                  ? 'bg-[#0F4C5C] text-white shadow-sm'
                  : 'text-[#334155] hover:bg-slate-100'
              } ${collapsed ? 'justify-center px-0' : ''}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Bottom Profile & Logout */}
      <div className="p-3 border-t border-[#E2E8F0] space-y-2">
        <div
          className={`flex items-center gap-2.5 p-2 rounded-lg bg-[#F5F8FA] border border-[#E2E8F0] ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <div className="w-8 h-8 rounded-lg bg-[#164E63] text-white flex items-center justify-center text-xs font-bold shrink-0">
            {(user.name || 'U').charAt(0).toUpperCase()}
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-slate-900 truncate">{user.name}</div>
              <div className="text-[11px] text-[#64748B] flex items-center gap-1 truncate">
                <ShieldCheck className="w-3 h-3 text-[#0F4C5C] shrink-0" />
                <span>{roleLabels[user.role] || user.role}</span>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleLogout}
          title={collapsed ? t('navLogout') : undefined}
          className={`w-full min-h-[40px] px-3 rounded-lg border border-[#E2E8F0] bg-white hover:bg-slate-50 text-xs font-semibold text-[#334155] flex items-center gap-2 transition ${
            collapsed ? 'justify-center px-0' : ''
          }`}
        >
          <LogOut className="w-4 h-4 text-slate-500 shrink-0" />
          {!collapsed && <span>{t('navLogout')}</span>}
        </button>
      </div>
    </aside>
  );
}
