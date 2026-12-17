import { Award, Megaphone, Minimize2, Sparkles } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';

export function ProjectorDisplayView() {
  const { events, results, announcements, setProjectorMode } = usePlatform();
  const publishedResults = Object.values(results).filter((r) => r.isPublished);
  const runningEvents = events.filter((e) => e.status === 'active');

  return (
    <div className="relative z-10 min-h-screen px-6 py-8 sm:px-12">
      <div className="mx-auto max-w-7xl space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-gold/30 pb-5">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-gold/50 bg-emerald-950 text-gold shadow-xl">
              <Sparkles className="h-7 w-7" />
            </div>
            <div>
              <h1 className="font-display text-3xl font-bold tracking-widest text-gold sm:text-4xl">
                CHRISTMAS 2026
              </h1>
              <p className="text-sm uppercase tracking-[0.25em] text-silver/80">
                Official Live Results &amp; Programme Display
              </p>
            </div>
          </div>

          <button
            onClick={() => setProjectorMode(false)}
            className="flex items-center gap-2 rounded-xl border border-white/15 bg-surface-secondary/70 px-4 py-2 text-xs text-silver hover:border-gold/40"
          >
            <Minimize2 className="h-4 w-4" /> Exit Projector Mode
          </button>
        </div>

        {/* Live Announcements Banner */}
        {announcements.length > 0 && (
          <div className="festive-card festive-gold-border flex items-center gap-4 rounded-2xl px-6 py-4">
            <Megaphone className="h-6 w-6 shrink-0 text-gold" />
            <div>
              <div className="text-sm font-bold uppercase tracking-wider text-gold-soft">
                {announcements[0].title}
              </div>
              <div className="text-base text-white">{announcements[0].message}</div>
            </div>
          </div>
        )}

        {/* Approved Results Grid (Zero private details or confidential judge scores) */}
        <div>
          <div className="mb-4 flex items-center gap-2.5 text-gold">
            <Award className="h-6 w-6" />
            <h2 className="font-display text-2xl font-bold">Official Approved Winners &amp; Rankings</h2>
          </div>

          {publishedResults.length === 0 ? (
            <div className="festive-card rounded-3xl p-12 text-center">
              <p className="font-display text-2xl text-gold-soft">Results Coming Soon</p>
              <p className="mt-2 text-sm text-silver/75">
                Official rankings appear here immediately after Admin review and approval.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {publishedResults.map((res) => {
                const evt = events.find((e) => e.id === res.eventId);
                return (
                  <div key={res.eventId} className="festive-card festive-gold-border rounded-3xl p-6">
                    <div className="font-mono text-xs uppercase tracking-widest text-gold">
                      EVENT #{String(evt?.eventNumber || 0).padStart(2, '0')}
                    </div>
                    <h3 className="mt-1 font-display text-2xl font-bold text-white">{evt?.name}</h3>
                    <div className="mt-4 space-y-3">
                      {res.rankings.slice(0, 3).map((r) => (
                        <div
                          key={r.registrationId}
                          className={`flex items-center justify-between rounded-2xl px-5 py-3.5 ${
                            r.rank === 1
                              ? 'border border-gold/50 bg-gold/15'
                              : 'bg-surface-secondary/80'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="font-display text-2xl font-bold text-gold">#{r.rank}</span>
                            <span className="text-lg font-semibold text-white">{r.displayName}</span>
                          </div>
                          <span className="font-mono text-base font-bold text-emerald-300">
                            {r.averageScore} pts
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Currently Running Events */}
        {runningEvents.length > 0 && (
          <div className="festive-card rounded-2xl p-5">
            <div className="text-xs font-bold uppercase tracking-widest text-emerald-400">
              Currently Running Events
            </div>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {runningEvents.map((e) => (
                <span
                  key={e.id}
                  className="rounded-xl border border-emerald-500/35 bg-emerald-950/70 px-4 py-2 text-sm font-semibold text-white"
                >
                  #{String(e.eventNumber).padStart(2, '0')} {e.name}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
