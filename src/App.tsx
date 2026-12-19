import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SnowfallCanvas } from './components/SnowfallCanvas';
import { ToastBar } from './components/ToastBar';
import { PlatformProvider, usePlatform } from './context/PlatformContext';
import { AdminDashboardView } from './views/AdminDashboardView';
import { AdminGovernanceView } from './views/AdminGovernanceView';
import { EventsManagerView } from './views/EventsManagerView';
import { JudgeEvaluateView } from './views/JudgeEvaluateView';
import { JudgesManagerView } from './views/JudgesManagerView';
import { ParticipantDashboardView } from './views/ParticipantDashboardView';
import { ProjectorDisplayView } from './views/ProjectorDisplayView';
import { PublicLandingView } from './views/PublicLandingView';
import { RegistrationsView } from './views/RegistrationsView';
import { ResultsApprovalView } from './views/ResultsApprovalView';

const LIGHT_COLORS = ['#f3d98b', '#10b981', '#ef4444', '#fde68a', '#34d399'];

function FestiveFairyLights() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-around overflow-hidden px-2"
    >
      {Array.from({ length: 18 }).map((_, idx) => {
        const color = LIGHT_COLORS[idx % LIGHT_COLORS.length];
        return (
          <div key={idx} className="flex flex-col items-center">
            <div className="h-1.5 w-px bg-gold/30" />
            <span
              className="festive-bulb h-2 w-2 rounded-full"
              style={{
                backgroundColor: color,
                boxShadow: `0 0 10px 2px ${color}`,
                animationDelay: `${(idx % 5) * 0.45}s`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

function ChristmasIntroSplash() {
  const { projectorMode } = usePlatform();
  const [visible, setVisible] = useState<boolean>(() => {
    try {
      if (window.location.pathname === '/projector' || window.location.search.includes('projector=1')) {
        return false;
      }
      return sessionStorage.getItem('christmas_2026_intro_seen') !== '1';
    } catch {
      return false;
    }
  });
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!visible || projectorMode) {
      setVisible(false);
      return;
    }

    const fadeTimer = setTimeout(() => setFading(true), 1700);
    const hideTimer = setTimeout(() => {
      setVisible(false);
      try {
        sessionStorage.setItem('christmas_2026_intro_seen', '1');
      } catch {
        // ignore storage errors
      }
    }, 2250);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [visible, projectorMode]);

  if (!visible || projectorMode) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#030b08] px-6 text-center transition-opacity duration-500 ${
        fading ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div className="festive-intro-glow pointer-events-none absolute h-72 w-72 rounded-full bg-emerald-500/20 blur-3xl" />
      <div className="festive-intro-glow pointer-events-none absolute h-48 w-48 rounded-full bg-gold/15 blur-2xl" />

      <div className="festive-float relative flex h-16 w-16 items-center justify-center rounded-2xl border border-gold/50 bg-emerald-950/90 text-gold shadow-[0_0_35px_rgba(212,175,55,0.35)]">
        <Sparkles className="h-8 w-8" />
      </div>

      <h1 className="festive-shimmer-text festive-fade-up mt-6 font-display text-4xl font-bold tracking-[0.2em] sm:text-6xl">
        CHRISTMAS 2026
      </h1>
      <p className="festive-fade-up mt-3 text-xs uppercase tracking-[0.35em] text-gold-soft/85 sm:text-sm">
        Event Management &amp; Judging Portal
      </p>

      <div className="mt-6 h-0.5 w-40 overflow-hidden rounded-full bg-white/10">
        <div className="festive-progress h-full bg-gradient-to-r from-emerald-400 via-gold to-emerald-400" />
      </div>

      <button
        type="button"
        onClick={() => {
          setVisible(false);
          try {
            sessionStorage.setItem('christmas_2026_intro_seen', '1');
          } catch {
            // ignore
          }
        }}
        className="mt-8 text-[11px] uppercase tracking-widest text-silver/50 hover:text-gold"
      >
        Skip Intro
      </button>
    </div>
  );
}

function PlatformRouter() {
  const { activeRole, adminTab, projectorMode } = usePlatform();

  if (projectorMode) {
    return <ProjectorDisplayView />;
  }

  if (activeRole === 'public') {
    return <PublicLandingView />;
  }

  if (activeRole === 'participant') {
    return (
      <AppShell>
        <ParticipantDashboardView />
      </AppShell>
    );
  }

  if (activeRole === 'judge') {
    return (
      <AppShell>
        <JudgeEvaluateView />
      </AppShell>
    );
  }

  return (
    <AppShell>
      {adminTab === 'monitoring' && <AdminDashboardView />}
      {adminTab === 'events' && <EventsManagerView />}
      {adminTab === 'registrations' && <RegistrationsView />}
      {adminTab === 'judges' && <JudgesManagerView />}
      {adminTab === 'results' && <ResultsApprovalView />}
      {adminTab === 'governance' && <AdminGovernanceView />}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <PlatformProvider>
        <FestiveFairyLights />
        <ChristmasIntroSplash />
        <SnowfallCanvas />
        <PlatformRouter />
        <ToastBar />
      </PlatformProvider>
    </ErrorBoundary>
  );
}