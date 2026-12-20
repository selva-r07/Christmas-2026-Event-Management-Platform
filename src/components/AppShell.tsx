import {
  Activity,
  Award,
  Calendar,
  LogOut,
  MonitorPlay,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import type { AdminTabId } from '../types/christmas';

const ADMIN_NAV: { id: AdminTabId; label: string; icon: typeof Activity }[] = [
  { id: 'monitoring', label: 'Live Monitoring', icon: Activity },
  { id: 'events', label: '23 Events', icon: Calendar },
  { id: 'registrations', label: 'Registrations', icon: Users },
  { id: 'judges', label: 'Judges', icon: UserCheck },
  { id: 'results', label: 'Results & Publish', icon: Award },
  { id: 'governance', label: 'Audit & Emergency', icon: ShieldAlert },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    session,
    activeRole,
    adminTab,
    setAdminTab,
    setProjectorMode,
    logout,
    systemControls,
    effectiveOnline,
  } = usePlatform();

  return (
    <div className="relative z-10 min-h-screen">
      <header className="sticky top-0 z-30 border-b border-gold/20 bg-background/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-gold/40 bg-emerald-950 text-gold shadow-[0_0_15px_rgba(212,175,55,0.2)]">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="festive-shimmer-text font-display text-sm font-bold tracking-wider">
                CHRISTMAS 2026
              </div>
              <div className="text-[11px] uppercase tracking-wider text-silver/75">
                {activeRole} Workspace · {session?.name}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`hidden items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold sm:inline-flex ${
                effectiveOnline
                  ? 'border-emerald-500/30 bg-emerald-950/70 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-950/70 text-amber-300'
              }`}
            >
              {effectiveOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
              {effectiveOnline ? 'Online' : 'Offline'}
            </span>

            <button
              onClick={() => setProjectorMode(true)}
              className="flex items-center gap-1.5 rounded-lg border border-gold/30 bg-surface-secondary px-3 py-1.5 text-xs text-gold-soft hover:bg-surface-elevated"
            >
              <MonitorPlay className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Projector</span>
            </button>
            <button
              onClick={() => void logout()}
              className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-surface-secondary px-3 py-1.5 text-xs text-silver hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>

        {activeRole === 'admin' && (
          <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2.5 sm:px-6">
            {ADMIN_NAV.map((item) => {
              const Icon = item.icon;
              const active = adminTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setAdminTab(item.id)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-emerald-600 text-white shadow'
                      : 'text-silver/80 hover:bg-surface-secondary hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {systemControls.fullPlatformPause && (
        <div className="border-b border-red-500/40 bg-red-950/80 px-4 py-2 text-center text-xs font-semibold text-red-200">
          EMERGENCY PAUSE ACTIVE ({systemControls.pauseReason || 'Admin Pause'}) — Pending local judging data is preserved.
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">{children}</main>
    </div>
  );
}