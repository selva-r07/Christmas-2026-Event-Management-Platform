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
      return !(
        window.location.pathname === '/projector' ||
        window.location.search.includes('projector=1')
      );
    } catch {
      return true;
    }
  });
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (!visible || projectorMode) {
      setVisible(false);
      return;
    }

    const fadeTimer = setTimeout(() => setFading(true), 2900);
    const hideTimer = setTimeout(() => setVisible(false), 3600);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [visible, projectorMode]);

  if (!visible || projectorMode) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#020705] px-6 text-center transition-all duration-700 ${
        fading ? 'pointer-events-none scale-105 opacity-0' : 'scale-100 opacity-100'
      }`}
    >
      {/* Cinematic Ambient Spotlights */}
      <div className="pointer-events-none absolute -top-32 h-96 w-96 rounded-full bg-emerald-500/20 blur-[120px]" />
      <div className="pointer-events-none absolute bottom-0 h-80 w-80 rounded-full bg-gold/15 blur-[110px]" />

      {/* Subtle Framing Lines */}
      <div className="pointer-events-none absolute inset-6 rounded-3xl border border-gold/15" />

      {/* Crest Reveal */}
      <div className="festive-float relative flex h-20 w-20 items-center justify-center rounded-full border border-gold/60 bg-gradient-to-b from-emerald-900/90 to-[#03120c] text-gold shadow-[0_0_50px_rgba(212,175,55,0.4)]">
        <Sparkles className="h-9 w-9" />
      </div>

      <p className="festive-fade-up mt-7 text-[11px] font-semibold uppercase tracking-[0.45em] text-emerald-300/90">
        Welcome To The Official Celebration
      </p>

      <h1 className="festive-shimmer-text festive-fade-up mt-3 font-display text-4xl font-bold tracking-[0.22em] sm:text-6xl md:text-7xl">
        CHRISTMAS 2026
      </h1>

      <div className="mt-4 flex items-center gap-3">
        <span className="h-px w-10 bg-gradient-to-r from-transparent to-gold/70" />
        <span className="text-xs uppercase tracking-[0.3em] text-gold-soft/90">
          23 Events · Live Judging
        </span>
        <span className="h-px w-10 bg-gradient-to-l from-transparent to-gold/70" />
      </div>

      <div className="mt-8 h-0.5 w-48 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full bg-gradient-to-r from-emerald-400 via-gold to-emerald-400"
          style={{ animation: 'festive-progress-fill 2.9s ease-out forwards' }}
        />
      </div>

      <button
        type="button"
        onClick={() => setVisible(false)}
        className="mt-10 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-[11px] uppercase tracking-widest text-silver/70 transition hover:border-gold/40 hover:text-gold"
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