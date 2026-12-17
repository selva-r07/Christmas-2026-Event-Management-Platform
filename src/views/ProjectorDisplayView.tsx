import { Award, Megaphone, Minimize2, Sparkles } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import type { EventRecord } from '../types/christmas';

type EventWithManualResults = EventRecord & {
  manualResults?: {
    firstPlaceId?: string;
    secondPlaceId?: string;
    thirdPlaceId?: string;
    firstPlaceName?: string;
    secondPlaceName?: string;
    thirdPlaceName?: string;
    updatedBy: 'admin';
    updatedAt: number;
  };
};

export function ProjectorDisplayView() {
  const { events, results, announcements, setProjectorMode } = usePlatform();
  const typedEvents = events as EventWithManualResults[];
  const publishedResults = Object.values(results).filter((r) => r.isPublished);
  const runningEvents = typedEvents.filter((e) => e.status === 'active');

  // Build unified display cards: Admin Manual Results take priority, otherwise use Published Judge Results
  const displayCards = typedEvents
    .map((evt) => {
      const manual = evt.manualResults;
      if (manual?.firstPlaceId || manual?.secondPlaceId || manual?.thirdPlaceId) {
        const winners = [
          manual.firstPlaceId ? { rank: 1, name: manual.firstPlaceName || manual.firstPlaceId } : null,
          manual.secondPlaceId ? { rank: 2, name: manual.secondPlaceName || manual.secondPlaceId } : null,
          manual.thirdPlaceId ? { rank: 3, name: manual.thirdPlaceName || manual.thirdPlaceId } : null,
        ].filter(Boolean) as { rank: number; name: string }[];

        return {
          eventId: evt.id,
          eventNumber: evt.eventNumber,
          eventName: evt.name,
          isManual: true,
          winners: winners.map((w) => ({
            id: `${evt.id}_${w.rank}`,
            rank: w.rank,
            displayName: w.name,
            scoreLabel: 'Official Winner',
          })),
        };
      }

      const pub = publishedResults.find((r) => r.eventId === evt.id);
      if (!pub) return null;

      return {
        eventId: evt.id,
        eventNumber: evt.eventNumber,
        eventName: evt.name,
        isManual: false,
        winners: pub.rankings.slice(0, 3).map((r) => ({
          id: r.registrationId,
          rank: r.rank,
          displayName: r.displayName,
          scoreLabel: `${r.averageScore} pts`,
        })),
      };
    })
    .filter(Boolean) as {
      eventId: string;
      eventNumber: number;
      eventName: string;
      isManual: boolean;
      winners: { id: string; rank: number; displayName: string; scoreLabel: string }[];
    }[];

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

        {/* Approved Results Grid */}
        <div>
          <div className="mb-4 flex items-center gap-2.5 text-gold">
            <Award className="h-6 w-6" />
            <h2 className="font-display text-2xl font-bold">Official Approved Winners &amp; Rankings</h2>
          </div>

          {displayCards.length === 0 ? (
            <div className="festive-card rounded-3xl p-12 text-center">
              <p className="font-display text-2xl text-gold-soft">Results Coming Soon</p>
              <p className="mt-2 text-sm text-silver/75">
                Official rankings appear here immediately after Admin review and approval.
              </p>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {displayCards.map((card) => (
                <div key={card.eventId} className="festive-card festive-gold-border rounded-3xl p-6">
                  <div className="font-mono text-xs uppercase tracking-widest text-gold">
                    EVENT #{String(card.eventNumber || 0).padStart(2, '0')}
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-bold text-white">{card.eventName}</h3>
                  <div className="mt-4 space-y-3">
                    {card.winners.map((w) => (
                      <div
                        key={w.id}
                        className={`flex items-center justify-between rounded-2xl px-5 py-3.5 ${
                          w.rank === 1
                            ? 'border border-gold/50 bg-gold/15'
                            : 'bg-surface-secondary/80'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-display text-2xl font-bold text-gold">#{w.rank}</span>
                          <span className="text-lg font-semibold text-white">{w.displayName}</span>
                        </div>
                        <span className="font-mono text-base font-bold text-emerald-300">
                          {w.scoreLabel}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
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