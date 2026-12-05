import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Eye,
  Home,
  Info,
  Upload,
  Camera,
  FileCheck2,
  BrainCircuit,
  Activity,
  Columns2,
  TrendingUp,
  History,
  FileText,
  User,
  Stethoscope,
  ClipboardCheck,
  Building2,
  Network,
  ShieldCheck,
  BarChart3,
  LayoutDashboard,
  Users,
  FolderKanban,
  ScrollText,
  MessageSquareHeart,
  Settings,
  LogOut,
  Menu,
  X,
  PlusCircle,
  Contrast,
  Type,
  Globe,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLangA11y } from '../context/LanguageAccessibilityContext';
import { LANGUAGES } from '../utils/translations';

export default function DashboardLayout() {
  const { profile, user, role, logout } = useAuth();
  const { language, setLanguage, fontSize, setFontSize, highContrast, setHighContrast, t } = useLangA11y();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const currentRole = role || 'patient';

  const navGroups = [
    {
      label: t('navGroups.main'),
      items: [
        { to: '/home', label: t('nav.home'), icon: Home, roles: ['patient', 'doctor', 'hospital', 'admin'] },
      ],
    },
    {
      label: t('navGroups.workflow'),
      items: [
        { to: '/upload', label: t('nav.upload'), icon: Upload, roles: ['patient', 'admin'] },
        { to: '/camera', label: t('nav.camera'), icon: Camera, roles: ['patient', 'admin'] },
        { to: '/quality', label: t('nav.quality'), icon: FileCheck2, roles: ['patient', 'doctor', 'admin'] },
        { to: '/prediction', label: t('nav.prediction'), icon: BrainCircuit, roles: ['patient', 'doctor', 'admin'] },
        { to: '/gradcam', label: t('nav.gradcam'), icon: Activity, roles: ['patient', 'doctor', 'admin'] },
        { to: '/bilateral', label: t('nav.bilateral'), icon: Columns2, roles: ['patient', 'doctor', 'admin'] },
        { to: '/progression', label: t('nav.progression'), icon: TrendingUp, roles: ['patient', 'admin'] },
        { to: '/history', label: t('nav.history'), icon: History, roles: ['patient', 'admin'] },
        { to: '/reports', label: t('nav.reports'), icon: FileText, roles: ['patient', 'doctor', 'admin'] },
      ],
    },
    {
      label: t('navGroups.dashboards'),
      items: [
        { to: '/patient', label: t('nav.patientDashboard'), icon: User, roles: ['patient', 'admin'] },
        { to: '/profile', label: t('nav.patientProfile'), icon: Settings, roles: ['patient', 'doctor', 'hospital', 'admin'] },
        { to: '/doctor', label: t('nav.doctorDashboard'), icon: Stethoscope, roles: ['doctor', 'admin'] },
        { to: '/doctor/review', label: t('nav.doctorReview'), icon: ClipboardCheck, roles: ['doctor', 'admin'] },
        { to: '/hospital', label: t('nav.hospitalDashboard'), icon: Building2, roles: ['hospital', 'admin'] },
        { to: '/admin', label: t('nav.adminDashboard'), icon: LayoutDashboard, roles: ['admin'] },
        { to: '/admin/users', label: t('nav.userManagement'), icon: Users, roles: ['admin'] },
        { to: '/admin/examinations', label: t('nav.examManagement'), icon: FolderKanban, roles: ['admin'] },
        { to: '/admin/audit-logs', label: t('nav.auditLogs'), icon: ScrollText, roles: ['admin'] },
      ],
    },
    {
      label: t('navGroups.privacyAi'),
      items: [
        { to: '/federated-learning', label: t('nav.federatedLearning'), icon: Network, roles: ['patient', 'doctor', 'hospital', 'admin'] },
        { to: '/differential-privacy', label: t('nav.differentialPrivacy'), icon: ShieldCheck, roles: ['patient', 'doctor', 'hospital', 'admin'] },
        { to: '/model-performance', label: t('nav.modelPerformance'), icon: BarChart3, roles: ['doctor', 'hospital', 'admin'] },
      ],
    },
    {
      label: t('navGroups.additional'),
      items: [
        { to: '/assistant', label: t('nav.assistant'), icon: MessageSquareHeart, roles: ['patient', 'doctor', 'hospital', 'admin'] },
        { to: '/settings', label: t('nav.settings'), icon: Settings, roles: ['patient', 'doctor', 'hospital', 'admin'] },
        { to: '/disclaimers', label: t('nav.aboutDisclaimers'), icon: Info, roles: ['patient', 'doctor', 'hospital', 'admin'] },
      ],
    },
  ];

  const handleSignOut = async () => {
    await logout();
    navigate('/login');
  };

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'User';
  const roleLabel = currentRole.charAt(0).toUpperCase() + currentRole.slice(1);

  return (
    <div className="min-h-screen flex flex-col bg-[#f1f5f9]">
      {/* Dark Navy Top Navigation Bar (matching DR-Guard reference screenshots) */}
      <header className="sticky top-0 z-40 h-14 bg-[#0b1229] text-white border-b border-slate-800/80 px-4 lg:px-6 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 lg:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <NavLink to="/home" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-violet-600/20 border border-violet-500/40 flex items-center justify-center text-violet-400">
              <Eye className="w-5 h-5" />
            </div>
            <span className="font-bold text-base tracking-tight text-white">{t('appName')}</span>
          </NavLink>

          <span className="hidden md:inline-flex items-center px-2.5 py-0.5 rounded-md bg-slate-800/90 border border-slate-700 text-[11px] font-medium text-slate-300">
            {t('tagline')}
          </span>
        </div>

        {/* Right Controls: Language, Accessibility, User & Sign out */}
        <div className="flex items-center gap-1.5 sm:gap-3">
          {/* Language selector */}
          <div className="flex items-center gap-1 bg-slate-800/80 border border-slate-700 rounded-lg px-1.5 sm:px-2 py-1">
            <Globe className="w-3.5 h-3.5 text-violet-400 shrink-0" />
            <select
              aria-label="Select interface language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="bg-transparent text-[11px] sm:text-xs text-slate-200 focus:outline-none cursor-pointer"
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} className="bg-[#0c132b] text-white">
                  {l.native}
                </option>
              ))}
            </select>
          </div>

          {/* Font size toggle */}
          <button
            onClick={() => setFontSize(fontSize === 'sm' ? 'md' : fontSize === 'md' ? 'lg' : 'sm')}
            className="hidden md:flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800/80 border border-slate-700 text-xs text-slate-200 hover:bg-slate-700"
            title={`Font size: ${fontSize.toUpperCase()}`}
            aria-label="Cycle text size"
          >
            <Type className="w-3.5 h-3.5 text-violet-400" />
            <span className="uppercase text-[11px]">{fontSize}</span>
          </button>

          {/* High contrast toggle */}
          <button
            onClick={() => setHighContrast(!highContrast)}
            className={`hidden md:flex items-center gap-1 px-2 py-1 rounded-lg border text-xs transition-colors ${
              highContrast
                ? 'bg-violet-600 border-violet-500 text-white'
                : 'bg-slate-800/80 border-slate-700 text-slate-200 hover:bg-slate-700'
            }`}
            title="Toggle High Contrast Mode"
            aria-label="Toggle High Contrast Mode"
          >
            <Contrast className="w-3.5 h-3.5" />
          </button>

          {currentRole === 'patient' && (
            <button
              onClick={() => navigate('/upload')}
              className="hidden lg:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>{t('actions.newScreening')}</span>
            </button>
          )}

          <div className="text-right hidden sm:block pl-2 border-l border-slate-800">
            <p className="text-xs font-semibold text-white leading-tight">{displayName}</p>
            <p className="text-[11px] text-slate-400 leading-tight">{roleLabel}</p>
          </div>

          <button
            onClick={handleSignOut}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('actions.signOut')}</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        {/* Mobile Backdrop */}
        {mobileOpen && (
          <div
            className="fixed inset-0 top-14 bg-slate-950/60 z-30 lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}

        {/* Dark Navy Left Sidebar */}
        <aside
          className={`fixed lg:sticky top-14 left-0 z-30 h-[calc(100vh-3.5rem)] w-64 bg-[#0c132b] text-slate-300 border-r border-slate-800/80 flex flex-col overflow-y-auto transition-transform duration-200 ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
          }`}
        >
          <nav className="flex-1 px-3 py-4 space-y-5" aria-label="Main Sidebar Navigation">
            {navGroups.map((group) => {
              const visibleItems = group.items.filter((item) => item.roles.includes(currentRole));
              if (visibleItems.length === 0) return null;
              return (
                <div key={group.label} className="space-y-1">
                  <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    {group.label}
                  </div>
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/home' || item.to === '/doctor' || item.to === '/admin'}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                            isActive
                              ? 'bg-violet-600/25 text-white border border-violet-500/40 shadow-sm'
                              : 'text-slate-300 hover:bg-slate-800/70 hover:text-white border border-transparent'
                          }`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-violet-400' : 'text-slate-400'}`} />
                            <span className="truncate">{item.label}</span>
                          </>
                        )}
                      </NavLink>
                    );
                  })}
                </div>
              );
            })}
          </nav>

          <div className="p-3 border-t border-slate-800/80 text-[10px] text-slate-500 leading-relaxed">
            {t('disclaimerShort')}
          </div>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 min-w-0 p-3 sm:p-6 lg:p-8 overflow-x-hidden">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
