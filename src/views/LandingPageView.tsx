import { useEffect, useState } from 'react';
import { Check, Copy, LogOut, X } from 'lucide-react';
import { ShaderRibbonCanvas } from '../components/ShaderRibbonCanvas';
import { usePortal } from '../context/PortalContext';

const HERO_HEADLINE = 'loyola pem';

function getInitialReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function LandingPageView() {
  const {
    publicConfig,
    signInWithGoogle,
    signOutAccount,
    firebaseUser,
    authRole,
    authLoading,
    loginError,
    clearLoginError,
  } = usePortal();

  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    getInitialReducedMotion()
  );
  const [introWordPhase, setIntroWordPhase] = useState<'wait' | 'in' | 'out'>('wait');
  const [introPanelFading, setIntroPanelFading] = useState(false);
  const [introPanelHidden, setIntroPanelHidden] = useState<boolean>(() =>
    getInitialReducedMotion()
  );
  const [heroVisible, setHeroVisible] = useState<boolean>(() =>
    getInitialReducedMotion()
  );
  const [copiedUid, setCopiedUid] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => {
      const reduced = mq.matches;
      setReducedMotion(reduced);
      if (reduced) {
        setIntroPanelHidden(true);
        setHeroVisible(true);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setIntroPanelHidden(true);
      setHeroVisible(true);
      return;
    }

    const tIn = window.setTimeout(() => setIntroWordPhase('in'), 220);
    const tOut = window.setTimeout(() => setIntroWordPhase('out'), 1500);
    const tPanel = window.setTimeout(() => {
      setIntroPanelFading(true);
      setHeroVisible(true);
    }, 2050);
    const tHide = window.setTimeout(() => setIntroPanelHidden(true), 2600);

    return () => {
      window.clearTimeout(tIn);
      window.clearTimeout(tOut);
      window.clearTimeout(tPanel);
      window.clearTimeout(tHide);
    };
  }, [reducedMotion]);

  const handleCopyUid = () => {
    if (!firebaseUser?.uid) return;
    void navigator.clipboard.writeText(firebaseUser.uid);
    setCopiedUid(true);
    window.setTimeout(() => setCopiedUid(false), 2000);
  };

  const hasAuthAlert = Boolean(loginError || (firebaseUser && authRole === 'unauthorized'));

  return (
    <div className="kw-landing relative h-[100svh] w-full overflow-hidden bg-[#0A0A0A] text-white select-none">
      {/* Intro Stage — automatically removed under prefers-reduced-motion */}
      {!reducedMotion && (
        <div
          aria-hidden="true"
          className={`kw-intro-stage fixed inset-0 z-50 bg-[#0A0A0A] flex items-center justify-center transition-opacity duration-500 ease-out ${
            introPanelFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
          } ${introPanelHidden ? 'invisible pointer-events-none' : 'visible'}`}
        >
          <span
            className={`kw-intro-word font-light lowercase text-white tracking-[-0.05em] text-[clamp(2.2rem,7vw,5rem)] leading-none ${
              introWordPhase === 'in'
                ? 'kw-intro-word--in'
                : introWordPhase === 'out'
                ? 'kw-intro-word--out'
                : ''
            }`}
          >
            {HERO_HEADLINE}
          </span>
        </div>
      )}

      {/* Fixed Translucent Nav (0px radii, 1px hairline) */}
      <header className="fixed top-0 left-0 right-0 z-30 h-[56px] border-b border-white/10 bg-[#0A0A0A]/70 backdrop-blur-md">
        <div className="max-w-[1152px] mx-auto h-full px-[clamp(20px,5vw,64px)] flex items-center justify-between gap-8">
          <span className="text-[16px] font-light tracking-[-0.03em] text-white whitespace-nowrap shrink-0 lowercase">
            loyola<span className="text-[#6366F1] font-normal">pem</span>
          </span>

          <span className="hidden md:inline-block kw-mono text-[#71717A] whitespace-nowrap truncate">
            {publicConfig.departmentName} · {publicConfig.institutionName}
          </span>

          <div className="flex items-center shrink-0">
            {firebaseUser && authRole === 'unauthorized' ? (
              <button
                type="button"
                onClick={() => void signOutAccount()}
                className="inline-flex items-center gap-1.5 min-h-[36px] px-4 rounded-none border border-white/15 hover:border-white/40 text-white text-[12px] font-light transition-colors whitespace-nowrap shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void signInWithGoogle('admin')}
                className="inline-flex items-center justify-center min-h-[36px] px-4 rounded-none bg-[#6366F1] hover:bg-[#4F46E5] active:bg-[#4338CA] text-white text-[12px] font-normal transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                Admin Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Single-Viewport Shader Hero */}
      <main className="relative h-[100svh] w-full overflow-hidden flex flex-col justify-end">
        {/* Layer 1: WebGL 3-Ribbon Additive Shader (with Canvas 2D fallback) */}
        <ShaderRibbonCanvas reducedMotion={reducedMotion} />

        {/* Layer 2: Downward Linear Veil + Radial Vignette */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: [
              'linear-gradient(to bottom, rgba(10,10,10,0.08) 0%, rgba(10,10,10,0) 20%, rgba(10,10,10,0.68) 66%, rgba(10,10,10,0.94) 100%)',
              'radial-gradient(circle at 50% 42%, transparent 20%, rgba(10,10,10,0.65) 100%)',
            ].join(', '),
          }}
        />

        {/* Layer 3: Bottom-Aligned Hero Content */}
        <section
          aria-label="Portal entry"
          className="relative z-10 max-w-[1152px] w-full mx-auto px-[clamp(20px,5vw,64px)] pb-[clamp(24px,5vh,52px)] pt-[72px] flex flex-col gap-5 sm:gap-6 select-text"
        >
          {/* Compact Unauthorized / Error Bar when applicable */}
          {hasAuthAlert && (
            <div
              role="alert"
              className="border border-white/15 bg-[#0F0F11]/95 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-none"
            >
              <div className="min-w-0 flex flex-col gap-1">
                <p className="text-[12.5px] font-normal text-white leading-snug">
                  {loginError ||
                    `Signed in as ${firebaseUser?.email}. Not currently authorized as an active Batch Staff evaluator.`}
                </p>
                {firebaseUser && (
                  <div className="flex flex-wrap items-center gap-2 kw-mono text-[#71717A]">
                    <span>UID: {firebaseUser.uid}</span>
                    <button
                      type="button"
                      onClick={handleCopyUid}
                      className="inline-flex items-center gap-1 text-white hover:text-[#6366F1] transition-colors"
                    >
                      {copiedUid ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy UID</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {firebaseUser && (
                  <button
                    type="button"
                    onClick={() => void signOutAccount()}
                    className="min-h-[36px] px-3 rounded-none border border-white/15 hover:border-white/40 text-[12px] font-light text-white"
                  >
                    Sign Out
                  </button>
                )}
                {loginError && (
                  <button
                    type="button"
                    onClick={clearLoginError}
                    aria-label="Dismiss error"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center border border-white/10 hover:border-white/30 text-[#71717A] hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Hairline-Ruled Mono Metadata Row */}
          <div className="border-t border-b border-white/10 py-2.5 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 kw-mono text-white/75">
            <span>
              Project Evaluation · {publicConfig.academicTermLabel}
            </span>
            <span className="tabular-nums">
              {publicConfig.activeBatchCount} Batches · Admin-Gated Staff Access
            </span>
          </div>

          {/* Poster Headline with Per-Glyph 42ms Staggered Rise */}
          <h1
            aria-label={HERO_HEADLINE}
            className="font-light lowercase text-white text-[clamp(3.25rem,12.5vw,10.5rem)] leading-[0.84] tracking-[-0.05em] text-balance"
          >
            {Array.from(HERO_HEADLINE).map((char, idx) =>
              char === ' ' ? (
                <span key={idx} className="inline-block w-[0.24em]" aria-hidden="true">
                  &nbsp;
                </span>
              ) : (
                <span
                  key={idx}
                  aria-hidden="true"
                  style={{ transitionDelay: reducedMotion ? '0ms' : `${idx * 42}ms` }}
                  className={`kw-hero-glyph ${heroVisible ? 'kw-hero-glyph--visible' : ''}`}
                >
                  {char}
                </span>
              )
            )}
          </h1>

          {/* Concise 38ch Copy + Two Zero-Radius Sign-In Actions */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pt-1">
            <div className="flex flex-col gap-2.5">
              <p className="max-w-[38ch] text-[15px] leading-[1.6] font-light text-white/75">
                Cohort reviews, temporary QR student intake, and multi-faculty grading in one structured workspace.
              </p>
              <span className="kw-mono text-[#71717A]">
                Students join via optional QR link or admin manual entry
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:flex md:flex-wrap items-stretch md:items-center gap-2.5 sm:gap-3 w-full md:w-auto shrink-0 md:pl-6">
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void signInWithGoogle('faculty')}
                className="inline-flex items-center justify-center min-h-[44px] px-6 rounded-none bg-[#6366F1] hover:bg-[#4F46E5] active:bg-[#4338CA] text-white text-[13px] font-normal tracking-[-0.01em] transition-colors whitespace-nowrap w-full md:w-auto disabled:opacity-50"
              >
                Staff Google Sign In
              </button>
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void signInWithGoogle('admin')}
                className="inline-flex items-center justify-center min-h-[44px] px-6 rounded-none bg-transparent border border-white/15 hover:border-white/40 hover:bg-white/[0.04] text-white text-[13px] font-light tracking-[-0.01em] transition-colors whitespace-nowrap w-full md:w-auto disabled:opacity-50"
              >
                Admin Google Sign In
              </button>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
