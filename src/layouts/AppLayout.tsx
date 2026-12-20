import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bookmark,
  FileText,
  Film,
  Flower2,
  Globe,
  GraduationCap,
  HelpCircle,
  Home,
  Landmark,
  Menu,
  MessageSquareText,
  RefreshCw,
  User,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { useAppContext } from '../contexts/AppContext';
import { LANGUAGE_OPTIONS } from '../locales';
import type { LanguageCode } from '../types/app';
import { HelpSupportModal } from '../components/app/HelpSupportModal';
import { ProfileModal } from '../components/app/ProfileModal';

export function AppLayout() {
  const { t, language, setLanguage, user, health, isOfflineMode, refreshHealth } =
    useAppContext();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const isPosterRoute = location.pathname.startsWith('/app/poster');

  const navItems = [
    { to: '/', label: t.nav.home, icon: Home, end: true },
    { to: '/app', label: t.nav.garden, icon: Flower2, end: true },
    { to: '/app/assistant', label: t.nav.assistant, icon: MessageSquareText, end: false },
    { to: '/app/schemes', label: t.nav.schemes, icon: Landmark, end: false },
    { to: '/app/scholarships', label: t.nav.scholarships, icon: GraduationCap, end: false },
    { to: '/app/documents', label: t.nav.documents, icon: FileText, end: false },
    { to: '/app/saved', label: t.nav.saved, icon: Bookmark, end: false },
    { to: '/app/poster', label: t.nav.poster, icon: Film, end: false },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between border-r border-[#262624] bg-[#161615] px-4 py-6 text-[#F4EFE6]">
      <div>
        <div className="flex items-center justify-between px-2">
          <button
            type="button"
            onClick={() => {
              setDrawerOpen(false);
              navigate('/');
            }}
            className="flex cursor-pointer items-center gap-2.5 text-left"
          >
            <span className="grid h-8 w-8 place-items-center rounded-lg border border-[#D9603A]/50 bg-[#D9603A]/18 font-serif text-sm font-semibold text-[#FFD0B8]">
              S
            </span>
            <div>
              <div
                style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
                className="text-base font-semibold tracking-wide text-[#F4EFE6]"
              >
                sahayak
              </div>
              <div className="font-mono text-[10px] tracking-wider text-[#A8A08A]">
                {t.tagline}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen(false)}
            aria-label={t.common.close}
            className="rounded-lg p-1.5 text-[#A8A08A] hover:bg-white/8 hover:text-[#F4EFE6] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav aria-label="Application navigation" className="mt-7 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setDrawerOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'border border-[#D9603A]/45 bg-[#D9603A]/16 text-[#FFD0B8]'
                      : 'border border-transparent text-[#F4EFE6]/72 hover:bg-white/6 hover:text-[#F4EFE6]'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom controls */}
      <div className="space-y-2 border-t border-[#262624] pt-4">
        <div className="px-2 pb-1">
          <button
            type="button"
            onClick={() => void refreshHealth()}
            title="Check backend & AI connection"
            className={`flex w-full cursor-pointer items-center justify-between rounded-lg border px-2.5 py-1.5 font-mono text-[11px] transition-colors ${
              isOfflineMode
                ? 'border-[#D9603A]/45 bg-[#D9603A]/12 text-[#FFD0B8] hover:bg-[#D9603A]/20'
                : 'border-emerald-400/30 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/18'
            }`}
          >
            <span className="flex items-center gap-1.5 truncate">
              {isOfflineMode ? (
                <WifiOff className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <Wifi className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="truncate">
                {isOfflineMode
                  ? 'Offline · Local DB'
                  : health?.gemini?.configured
                    ? `Online · ${health.gemini.key_count ?? 1} Key${(health.gemini.key_count ?? 1) > 1 ? 's' : ''}`
                    : 'Online · Local Server'}
              </span>
            </span>
            <RefreshCw className="h-3 w-3 shrink-0 opacity-70" />
          </button>
        </div>

        <div className="px-2">
          <label
            htmlFor="sidebar-lang"
            className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-wider text-[#A8A08A]"
          >
            <Globe className="h-3.5 w-3.5" />
            {t.nav.language}
          </label>
          <select
            id="sidebar-lang"
            value={language}
            onChange={(e) => setLanguage(e.target.value as LanguageCode)}
            className="mt-1.5 w-full rounded-lg border border-white/14 bg-[#111110] px-2.5 py-2 font-mono text-xs text-[#F4EFE6] focus:border-[#D9603A] focus:outline-none"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.nativeLabel} ({opt.label})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            setHelpOpen(true);
          }}
          className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2 text-left text-sm text-[#F4EFE6]/75 transition-colors hover:bg-white/6 hover:text-[#F4EFE6]"
        >
          <HelpCircle className="h-4 w-4 shrink-0" />
          <span>{t.nav.help}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setDrawerOpen(false);
            setProfileOpen(true);
          }}
          className="flex w-full cursor-pointer items-center gap-3 rounded-xl px-3.5 py-2 text-left text-sm text-[#F4EFE6]/75 transition-colors hover:bg-white/6 hover:text-[#F4EFE6]"
        >
          <User className="h-4 w-4 shrink-0" />
          <span className="truncate">{user ? user.name : t.nav.profile}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[#1C1C1B] text-[#F4EFE6]">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{sidebarContent}</aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/65"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-72 max-w-[85vw]">{sidebarContent}</aside>
        </div>
      )}

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#1C1C1B]">
        {/* Mobile top bar */}
        <header className="flex items-center justify-between border-b border-[#262624] bg-[#161615] px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/14 bg-[#1C1C1B] text-[#F4EFE6]"
          >
            <Menu className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            style={{ fontFamily: '"Playfair Display", Georgia, serif' }}
            className="text-base font-semibold tracking-wide text-[#F4EFE6]"
          >
            sahayak
          </button>
          <select
            aria-label={t.nav.language}
            value={language}
            onChange={(e) => setLanguage(e.target.value as LanguageCode)}
            className="rounded-lg border border-white/14 bg-[#1C1C1B] px-2 py-1.5 font-mono text-xs font-medium text-[#F4EFE6]"
          >
            {LANGUAGE_OPTIONS.map((opt) => (
              <option key={opt.code} value={opt.code}>
                {opt.nativeLabel}
              </option>
            ))}
          </select>
        </header>

        {isPosterRoute ? (
          <main className="flex-1 overflow-y-auto bg-[#111110]">
            <Outlet />
          </main>
        ) : (
          <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 lg:px-10 lg:py-8">
            <div className="mx-auto w-full max-w-5xl">
              {isOfflineMode && (
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#D9603A]/35 bg-[#D9603A]/10 px-4 py-2.5 text-xs text-[#FFD0B8]">
                  <span className="flex items-center gap-2">
                    <WifiOff className="h-4 w-4 shrink-0" />
                    <span>
                      <strong>Offline / Local Cache Mode:</strong> Schemes, Scholarships, Saved Items, and Poster Studio work offline. Connect internet or start the backend for live Gemini AI.
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void refreshHealth()}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#FFD0B8]/30 px-2.5 py-1 font-mono text-[11px] hover:bg-white/10"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Retry
                  </button>
                </div>
              )}
              <Outlet />
            </div>
          </main>
        )}
      </div>

      <HelpSupportModal open={helpOpen} onClose={() => setHelpOpen(false)} />
      <ProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
    </div>
  );
}
