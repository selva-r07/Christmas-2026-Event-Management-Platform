import {
  Activity,
  Award,
  Calendar,
  Globe,
  LogOut,
  MonitorPlay,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import type { AdminTabId, UserRole } from '../types/christmas';
import { getCommonUiText, getLangButtonLabel, getNextLanguage } from '../utils/i18n';

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    session,
    activeRole,
    adminTab,
    setAdminTab,
    setProjectorMode,
    language,
    setLanguage,
    logout,
    systemControls,
    effectiveOnline,
    isSyncing,
    pendingSyncCount,
  } = usePlatform();

  const t = getCommonUiText(language);

  const adminNav: { id: AdminTabId; label: string; icon: typeof Activity }[] = [
    { id: 'monitoring', label: t.navMonitoring, icon: Activity },
    { id: 'events', label: t.navEvents, icon: Calendar },
    { id: 'registrations', label: t.navRegistrations, icon: Users },
    { id: 'judges', label: t.navJudges, icon: UserCheck },
    { id: 'results', label: t.navResults, icon: Award },
    { id: 'governance', label: t.navGovernance, icon: ShieldAlert },
  ];

  const roleLabel = (role: UserRole) => {
    if (role === 'admin') return t.roleAdmin;
    if (role === 'judge') return t.roleJudge;
    if (role === 'participant') return t.roleParticipant;
    return t.rolePublic;
  };

  return (
    <div className="relative z-10 min-h-screen">
      <header className="sticky top-0 z-40 border-b border-gold/18 bg-[#030908]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-gold/40 bg-gradient-to-br from-emerald-900/90 to-[#061812] text-gold shadow-[0_0_24px_rgba(226,190,90,0.2)] sm:h-10 sm:w-10">
              <Sparkles className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="festive-shimmer-text truncate font-display text-sm font-bold tracking-[0.1em] sm:text-base">
                {t.brandTitle}
              </div>
              <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-silver/70 sm:text-[11px]">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                <span>{roleLabel(activeRole)}</span>
                <span>·</span>
                <span className="truncate text-gold-soft/90">{session?.name}</span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Single button: switches whole page between English (default) & Tamil */}
            <button
              type="button"
              onClick={() => setLanguage(getNextLanguage(language))}
              title={t.langToggleTitle}
              className="flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-gold/40 bg-gold/15 px-3 py-1.5 text-xs font-bold text-gold-soft transition hover:bg-gold hover:text-[#04100c] active:scale-95"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{getLangButtonLabel(language)}</span>
            </button>

            <span
              className={`hidden items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold sm:inline-flex ${
                !effectiveOnline
                  ? 'border-amber-500/35 bg-amber-950/70 text-amber-300'
                  : isSyncing
                  ? 'border-sky-500/35 bg-sky-950/70 text-sky-300'
                  : pendingSyncCount > 0
                  ? 'border-gold/35 bg-gold/10 text-gold-soft'
                  : 'border-emerald-500/30 bg-emerald-950/70 text-emerald-300'
              }`}
            >
              {!effectiveOnline ? (
                <WifiOff className="h-3 w-3" />
              ) : isSyncing ? (
                <RefreshCw className="h-3 w-3 animate-spin" />
              ) : (
                <Wifi className="h-3 w-3" />
              )}
              {!effectiveOnline
                ? t.offline
                : isSyncing
                ? t.syncing
                : pendingSyncCount > 0
                ? `${pendingSyncCount} ${t.pendingSuffix}`
                : t.synced}
            </span>

            {activeRole !== 'judge' && (
              <button
                type="button"
                onClick={() => setProjectorMode(true)}
                className="flex min-h-[36px] items-center gap-1.5 rounded-xl border border-gold/30 bg-surface-secondary/80 px-3 py-1.5 text-xs font-medium text-gold-soft transition hover:border-gold/55 hover:bg-surface-elevated"
              >
                <MonitorPlay className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.projector}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void logout()}
              aria-label={t.signOut}
              className="flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-surface-secondary/80 px-3 py-1.5 text-xs font-semibold text-silver transition hover:border-rose-400/40 hover:text-white active:scale-95"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.signOut}</span>
            </button>
          </div>
        </div>

        {activeRole === 'admin' && (
          <nav className="mx-auto flex max-w-7xl gap-1.5 overflow-x-auto px-4 pb-3 sm:px-6">
            {adminNav.map((item) => {
              const Icon = item.icon;
              const active = adminTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAdminTab(item.id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-[0_0_20px_rgba(16,185,129,0.3)]'
                      : 'border border-transparent text-silver/75 hover:border-white/10 hover:bg-surface-secondary/80 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}
      </header>

      {systemControls.fullPlatformPause && (
        <div className="border-b border-rose-500/40 bg-rose-950/85 px-4 py-2 text-center text-xs font-semibold text-rose-200">
          {t.emergencyPause} ({systemControls.pauseReason || t.emergencyDefaultReason}) - {t.emergencyPauseNote}
        </div>
      )}

      <main className="festive-fade-up mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}