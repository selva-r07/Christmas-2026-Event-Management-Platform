import { useEffect, useRef, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SnowfallCanvas } from './components/SnowfallCanvas';
import { ToastBar } from './components/ToastBar';
import { PlatformProvider, usePlatform } from './context/PlatformContext';
import { getIntroUiText } from './utils/i18n';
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

const LIGHT_COLORS = ['#f7e3a1', '#10b981', '#f43f5e', '#fde68a', '#34d399'];
const INTRO_STORAGE_KEY = 'christmas_2026_intro_seen_v3';

function AmbientAurora() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="aurora-orb absolute -left-32 -top-24 h-[440px] w-[440px] rounded-full bg-emerald-500/18 blur-[130px]" />
      <div
        className="aurora-orb absolute -right-24 top-12 h-[380px] w-[380px] rounded-full bg-gold/14 blur-[120px]"
        style={{ animationDelay: '-4s' }}
      />
      <div
        className="aurora-orb absolute bottom-0 left-1/3 h-[340px] w-[500px] rounded-full bg-rose-500/8 blur-[140px]"
        style={{ animationDelay: '-7s' }}
      />
    </div>
  );
}

function FestiveFairyLights() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 flex justify-around overflow-hidden px-2"
    >
      {Array.from({ length: 20 }).map((_, idx) => {
        const color = LIGHT_COLORS[idx % LIGHT_COLORS.length];
        return (
          <div key={idx} className="flex flex-col items-center">
            <div className="h-1.5 w-px bg-gold/30" />
            <span
              className="festive-bulb h-1.5 w-1.5 rounded-full sm:h-2 sm:w-2"
              style={{
                backgroundColor: color,
                boxShadow: `0 0 12px 2px ${color}`,
                animationDelay: `${(idx % 5) * 0.42}s`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  decay: number;
}

interface Shockwave {
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
  lineWidth: number;
}

function ChristmasCosmicIntro() {
  const { projectorMode, events, language } = usePlatform();
  const introText = getIntroUiText(language, events.length);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playKey, setPlayKey] = useState(0);

  const [visible, setVisible] = useState<boolean>(() => {
    try {
      if (window.location.pathname === '/projector' || window.location.search.includes('projector=1')) {
        return false;
      }
      if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        return false;
      }
      return sessionStorage.getItem(INTRO_STORAGE_KEY) !== '1';
    } catch {
      return false;
    }
  });
  const [impacted, setImpacted] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const onReplay = () => {
      setImpacted(false);
      setFading(false);
      setVisible(true);
      setPlayKey((k) => k + 1);
    };
    window.addEventListener('xmas26:replay-intro', onReplay);
    return () => window.removeEventListener('xmas26:replay-intro', onReplay);
  }, []);

  const dismiss = () => {
    setFading(true);
    try {
      sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
    } catch {
      // ignore
    }
    setTimeout(() => setVisible(false), 380);
  };

  useEffect(() => {
    if (!visible || projectorMode) {
      setVisible(false);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const stars = Array.from({ length: 130 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.8 + 0.35,
      a: Math.random() * 0.75 + 0.2,
      drift: (Math.random() - 0.5) * 0.16,
    }));

    const particles: Particle[] = [];
    const shockwaves: Shockwave[] = [];
    const colors = ['#f7e3a1', '#e2be5a', '#10b981', '#34d399', '#ffffff', '#f43f5e'];

    const startTime = performance.now();
    const IMPACT_MS = 1050;
    let hasImpacted = false;

    const cx = () => width / 2;
    const cy = () => height / 2;

    const spawnBurst = () => {
      const centerX = cx();
      const centerY = cy();

      shockwaves.push(
        { radius: 10, maxRadius: Math.max(width, height) * 0.65, alpha: 0.95, color: '#f7e3a1', lineWidth: 5 },
        { radius: 6, maxRadius: Math.max(width, height) * 0.52, alpha: 0.85, color: '#10b981', lineWidth: 3 },
        { radius: 3, maxRadius: Math.max(width, height) * 0.38, alpha: 0.7, color: '#f43f5e', lineWidth: 2 }
      );

      for (let i = 0; i < 180; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 12 + 2.2;
        particles.push({
          x: centerX,
          y: centerY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: Math.random() * 3.6 + 0.9,
          color: colors[Math.floor(Math.random() * colors.length)],
          alpha: 1,
          decay: Math.random() * 0.013 + 0.006,
        });
      }
    };

    const render = (now: number) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, width, height);

      const bg = ctx.createRadialGradient(cx(), cy(), 10, cx(), cy(), Math.max(width, height) * 0.78);
      bg.addColorStop(0, '#07241d');
      bg.addColorStop(0.55, '#030d0a');
      bg.addColorStop(1, '#010403');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      for (const s of stars) {
        s.y -= 0.14;
        s.x += s.drift;
        if (s.y < 0) s.y = height;
        if (s.x < 0) s.x = width;
        if (s.x > width) s.x = 0;
        ctx.fillStyle = `rgba(247, 227, 161, ${s.a * (0.62 + 0.38 * Math.sin(now * 0.004 + s.x))})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (elapsed < IMPACT_MS) {
        const t = elapsed / IMPACT_MS;
        const ease = t * t * t * 0.55 + t * t * 0.45;
        const startX = -70;
        const startY = -70;
        const cometX = startX + (cx() - startX) * ease;
        const cometY = startY + (cy() - startY) * ease;

        for (let i = 0; i < 5; i += 1) {
          particles.push({
            x: cometX + (Math.random() - 0.5) * 12,
            y: cometY + (Math.random() - 0.5) * 12,
            vx: (Math.random() - 0.5) * 2.2 - 1.6,
            vy: (Math.random() - 0.5) * 2.2 - 1.6,
            size: Math.random() * 3.2 + 1,
            color: i % 2 === 0 ? '#f7e3a1' : '#10b981',
            alpha: 0.92,
            decay: 0.032,
          });
        }

        const headGlow = ctx.createRadialGradient(cometX, cometY, 2, cometX, cometY, 40);
        headGlow.addColorStop(0, '#ffffff');
        headGlow.addColorStop(0.28, '#f7e3a1');
        headGlow.addColorStop(0.68, 'rgba(16, 185, 129, 0.52)');
        headGlow.addColorStop(1, 'rgba(16, 185, 129, 0)');
        ctx.fillStyle = headGlow;
        ctx.beginPath();
        ctx.arc(cometX, cometY, 40, 0, Math.PI * 2);
        ctx.fill();
      } else if (!hasImpacted) {
        hasImpacted = true;
        spawnBurst();
        setImpacted(true);
      } else if (Math.random() < 0.45) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 1.4 + 0.35;
        particles.push({
          x: cx() + (Math.random() - 0.5) * 220,
          y: cy() + (Math.random() - 0.5) * 100,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.5,
          size: Math.random() * 2 + 0.8,
          color: colors[Math.floor(Math.random() * 4)],
          alpha: 0.85,
          decay: 0.012,
        });
      }

      if (hasImpacted && elapsed < IMPACT_MS + 320) {
        const flashAlpha = Math.max(0, 1 - (elapsed - IMPACT_MS) / 320) * 0.72;
        ctx.fillStyle = `rgba(255, 249, 224, ${flashAlpha})`;
        ctx.fillRect(0, 0, width, height);
      }

      for (let i = shockwaves.length - 1; i >= 0; i -= 1) {
        const sw = shockwaves[i];
        sw.radius += (sw.maxRadius - sw.radius) * 0.075 + 4;
        sw.alpha *= 0.935;
        if (sw.alpha < 0.01) {
          shockwaves.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = sw.alpha;
        ctx.lineWidth = sw.lineWidth;
        ctx.beginPath();
        ctx.arc(cx(), cy(), sw.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.975;
        p.vy *= 0.975;
        p.alpha -= p.decay;
        if (p.alpha <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;
        ctx.shadowBlur = 10;
        ctx.shadowColor = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    const fadeTimer = setTimeout(() => {
      setFading(true);
      try {
        sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
      } catch {
        // ignore
      }
    }, 4550);
    const hideTimer = setTimeout(() => setVisible(false), 5250);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [visible, projectorMode, playKey]);

  if (!visible || projectorMode) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#010403] transition-all duration-700 ${
        fading ? 'pointer-events-none scale-105 opacity-0' : 'scale-100 opacity-100'
      } ${impacted ? 'cosmic-shake' : ''}`}
    >
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />

      <div
        className={`relative z-10 flex flex-col items-center px-6 text-center transition-all duration-700 ${
          impacted ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
        }`}
      >
        <div className="relative flex h-24 w-24 items-center justify-center">
          <div className="festive-spin-slow absolute inset-0 rounded-full border border-dashed border-gold/55" />
          <div className="festive-float flex h-16 w-16 items-center justify-center rounded-full border border-gold/80 bg-emerald-950/90 text-gold shadow-[0_0_60px_rgba(226,190,90,0.58)]">
            <Sparkles className="h-8 w-8" />
          </div>
        </div>

        <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.35em] text-emerald-300">
          {introText.badge}
        </p>

        <h1 className="festive-shimmer-text mt-2 font-display text-4xl font-bold tracking-[0.16em] sm:text-6xl md:text-7xl">
          {introText.title}
        </h1>

        <div className="mt-4 flex items-center gap-3">
          <span className="hidden h-px w-10 bg-gradient-to-r from-transparent to-gold sm:block" />
          <span className="text-xs font-medium uppercase tracking-[0.22em] text-gold-soft">
            {introText.subtitle}
          </span>
          <span className="hidden h-px w-10 bg-gradient-to-l from-transparent to-gold sm:block" />
        </div>

        <div className="mt-8 h-0.5 w-52 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-emerald-400 via-gold to-emerald-400"
            style={{ animation: 'festive-progress-fill 4.5s linear forwards' }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={dismiss}
        className="relative z-10 mt-10 rounded-full border border-white/15 bg-black/45 px-5 py-1.5 text-[11px] uppercase tracking-widest text-silver/80 backdrop-blur-sm transition hover:border-gold/50 hover:text-gold"
      >
        {introText.skip}
      </button>
    </div>
  );
}

function PlatformRouter() {
  const { activeRole, adminTab, projectorMode } = usePlatform();

  if (projectorMode) return <ProjectorDisplayView />;
  if (activeRole === 'public') return <PublicLandingView />;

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
        <AmbientAurora />
        <FestiveFairyLights />
        <ChristmasCosmicIntro />
        <SnowfallCanvas />
        <PlatformRouter />
        <ToastBar />
      </PlatformProvider>
    </ErrorBoundary>
  );
}