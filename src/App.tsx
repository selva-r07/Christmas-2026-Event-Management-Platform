import { useEffect, useRef, useState } from 'react';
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
  const { projectorMode } = usePlatform();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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
  const [impacted, setImpacted] = useState(false);
  const [fading, setFading] = useState(false);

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

    const stars = Array.from({ length: 110 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.8 + 0.4,
      a: Math.random() * 0.7 + 0.2,
      drift: (Math.random() - 0.5) * 0.15,
    }));

    const particles: Particle[] = [];
    const shockwaves: Shockwave[] = [];
    const colors = ['#f3d98b', '#d4af37', '#10b981', '#34d399', '#ffffff', '#ef4444'];

    const startTime = performance.now();
    const IMPACT_MS = 1200;
    let hasTriggeredImpact = false;
    let lastPulseMs = 0;

    const cx = () => width / 2;
    const cy = () => height / 2;

    const spawnExplosion = () => {
      const centerX = cx();
      const centerY = cy();

      shockwaves.push(
        { radius: 8, maxRadius: Math.max(width, height) * 0.65, alpha: 0.95, color: '#f3d98b', lineWidth: 5 },
        { radius: 4, maxRadius: Math.max(width, height) * 0.5, alpha: 0.85, color: '#10b981', lineWidth: 3 },
        { radius: 2, maxRadius: Math.max(width, height) * 0.35, alpha: 0.7, color: '#ffffff', lineWidth: 2 }
      );

      for (let i = 0; i < 150; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = Math.random() * 11 + 2;
        particles.push({
          x: centerX,
          y: centerY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: Math.random() * 3.5 + 1,
          color: colors[Math.floor(Math.random() * colors.length)],
          alpha: 1,
          decay: Math.random() * 0.01 + 0.004,
        });
      }
    };

    const render = (now: number) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, width, height);

      const bg = ctx.createRadialGradient(cx(), cy(), 10, cx(), cy(), Math.max(width, height) * 0.75);
      bg.addColorStop(0, '#072219');
      bg.addColorStop(0.55, '#030d09');
      bg.addColorStop(1, '#010403');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Drifting twinkling stars
      for (const s of stars) {
        s.y -= 0.12;
        s.x += s.drift;
        if (s.y < 0) s.y = height;
        if (s.x < 0) s.x = width;
        if (s.x > width) s.x = 0;
        ctx.fillStyle = `rgba(243, 217, 139, ${s.a * (0.65 + 0.35 * Math.sin(now * 0.004 + s.x))})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Phase 1: Glowing comet streaking to center
      if (elapsed < IMPACT_MS) {
        const t = elapsed / IMPACT_MS;
        const ease = t * t;
        const startX = -80;
        const startY = -80;
        const cometX = startX + (cx() - startX) * ease;
        const cometY = startY + (cy() - startY) * ease;

        for (let i = 0; i < 4; i++) {
          particles.push({
            x: cometX + (Math.random() - 0.5) * 10,
            y: cometY + (Math.random() - 0.5) * 10,
            vx: (Math.random() - 0.5) * 2 - 1.5,
            vy: (Math.random() - 0.5) * 2 - 1.5,
            size: Math.random() * 3 + 1,
            color: i % 2 === 0 ? '#f3d98b' : '#10b981',
            alpha: 0.9,
            decay: 0.03,
          });
        }

        const headGlow = ctx.createRadialGradient(cometX, cometY, 2, cometX, cometY, 36);
        headGlow.addColorStop(0, '#ffffff');
        headGlow.addColorStop(0.3, '#f3d98b');
        headGlow.addColorStop(0.7, 'rgba(16, 185, 129, 0.5)');
        headGlow.addColorStop(1, 'rgba(16, 185, 129, 0)');
        ctx.fillStyle = headGlow;
        ctx.beginPath();
        ctx.arc(cometX, cometY, 36, 0, Math.PI * 2);
        ctx.fill();
      } else if (!hasTriggeredImpact) {
        hasTriggeredImpact = true;
        lastPulseMs = elapsed;
        spawnExplosion();
        setImpacted(true);
      } else {
        // Keep cosmic energy alive across the full 15s duration
        if (Math.random() < 0.35) {
          const angle = Math.random() * Math.PI * 2;
          const speed = Math.random() * 1.4 + 0.3;
          particles.push({
            x: cx() + (Math.random() - 0.5) * 240,
            y: cy() + (Math.random() - 0.5) * 120,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 0.4,
            size: Math.random() * 2.2 + 0.8,
            color: colors[Math.floor(Math.random() * 4)],
            alpha: 0.85,
            decay: 0.008,
          });
        }

        // Gentle radiant shockwave pulse every 3.2 seconds
        if (elapsed - lastPulseMs > 3200) {
          lastPulseMs = elapsed;
          shockwaves.push({
            radius: 20,
            maxRadius: Math.max(width, height) * 0.48,
            alpha: 0.45,
            color: Math.random() > 0.5 ? '#d4af37' : '#10b981',
            lineWidth: 2,
          });
        }
      }

      // Impact flash
      if (hasTriggeredImpact && elapsed < IMPACT_MS + 350) {
        const flashAlpha = Math.max(0, 1 - (elapsed - IMPACT_MS) / 350) * 0.75;
        ctx.fillStyle = `rgba(255, 248, 220, ${flashAlpha})`;
        ctx.fillRect(0, 0, width, height);
      }

      // Update & draw shockwaves
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.radius += (sw.maxRadius - sw.radius) * 0.05 + 3.5;
        sw.alpha *= 0.955;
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

      // Update & draw particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.985;
        p.vy *= 0.985;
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

    const fadeTimer = setTimeout(() => setFading(true), 14200);
    const hideTimer = setTimeout(() => setVisible(false), 15000);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [visible, projectorMode]);

  if (!visible || projectorMode) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#010403] transition-all duration-700 ${
        fading ? 'pointer-events-none scale-110 opacity-0' : 'scale-100 opacity-100'
      } ${impacted ? 'cosmic-shake' : ''}`}
    >
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />

      <div
        className={`relative z-10 flex flex-col items-center px-6 text-center transition-all duration-700 ${
          impacted ? 'scale-100 opacity-100' : 'scale-75 opacity-0'
        }`}
      >
        <div className="festive-float relative flex h-20 w-20 items-center justify-center rounded-full border border-gold/70 bg-emerald-950/90 text-gold shadow-[0_0_60px_rgba(212,175,55,0.6)]">
          <Sparkles className="h-9 w-9" />
        </div>

        <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.45em] text-emerald-300">
          Cosmic Festive Edition
        </p>

        <h1 className="festive-shimmer-text mt-2 font-display text-4xl font-bold tracking-[0.22em] drop-shadow-[0_0_25px_rgba(212,175,55,0.45)] sm:text-6xl md:text-7xl">
          CHRISTMAS 2026
        </h1>

        <div className="mt-4 flex items-center gap-3">
          <span className="h-px w-10 bg-gradient-to-r from-transparent to-gold" />
          <span className="text-xs font-medium uppercase tracking-[0.3em] text-gold-soft">
            23 Events · Live Judging · Official Portal
          </span>
          <span className="h-px w-10 bg-gradient-to-l from-transparent to-gold" />
        </div>

        <div className="mt-8 h-0.5 w-52 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-emerald-400 via-gold to-emerald-400"
            style={{ animation: 'festive-progress-fill 14.2s linear forwards' }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() => setVisible(false)}
        className="relative z-10 mt-10 rounded-full border border-white/15 bg-black/40 px-5 py-1.5 text-[11px] uppercase tracking-widest text-silver/80 backdrop-blur-sm transition hover:border-gold/50 hover:text-gold"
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
        <ChristmasCosmicIntro />
        <SnowfallCanvas />
        <PlatformRouter />
        <ToastBar />
      </PlatformProvider>
    </ErrorBoundary>
  );
}