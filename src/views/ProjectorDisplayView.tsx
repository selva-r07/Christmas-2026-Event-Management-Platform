import { Award, Globe, Megaphone, Minimize2, Sparkles } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import type { EventRecord } from '../types/christmas';
import {
  formatEventName,
  getLangButtonLabel,
  getNextLanguage,
  resolveUiLang,
} from '../utils/i18n';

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

interface DisplayCard {
  eventId: string;
  eventNumber: number;
  eventName: string;
  isManual: boolean;
  winners: { id: string; rank: number; displayName: string; scoreLabel: string }[];
}

export function ProjectorDisplayView() {
  const {
    events,
    registrations,
    results,
    announcements,
    language,
    setLanguage,
    setProjectorMode,
  } = usePlatform();

  const isTa = resolveUiLang(language) === 'ta';
  const typedEvents = [...(events as EventWithManualResults[])].sort(
    (a, b) => a.eventNumber - b.eventNumber
  );

  // Only treat currently existing, non-removed registrations as valid live entries
  const activeRegById = new Map(
    registrations
      .filter((r) => r.status !== 'rejected')
      .map((r) => [r.id, r])
  );

  const publishedResults = Object.values(results).filter((r) => r.isPublished);
  const publicAnnouncements = announcements.filter((a) => a.isPublic);
  const runningEvents = typedEvents.filter((e) => e.status === 'active');

  // Unified display cards: valid Admin manual winners take priority, otherwise published Judge results
  const displayCards: DisplayCard[] = typedEvents
    .map((evt): DisplayCard | null => {
      const eventTitle = formatEventName(evt, language);
      const manual = evt.manualResults;

      if (manual?.firstPlaceId || manual?.secondPlaceId || manual?.thirdPlaceId) {
        const slots: { rank: number; id?: string; fallbackName?: string }[] = [
          { rank: 1, id: manual.firstPlaceId, fallbackName: manual.firstPlaceName },
          { rank: 2, id: manual.secondPlaceId, fallbackName: manual.secondPlaceName },
          { rank: 3, id: manual.thirdPlaceId, fallbackName: manual.thirdPlaceName },
        ];

        const validManualWinners = slots
          .filter((s) => Boolean(s.id && activeRegById.has(s.id)))
          .map((s) => {
            const reg = activeRegById.get(s.id!)!;
            return {
              id: `${evt.id}_${s.rank}_${s.id}`,
              rank: s.rank,
              displayName: reg.teamName || reg.participantName || s.fallbackName || s.id!,
              scoreLabel: isTa ? 'அதிகாரப்பூர்வ வெற்றியாளர்' : 'Official Winner',
            };
          });

        if (validManualWinners.length > 0) {
          return {
            eventId: evt.id,
            eventNumber: evt.eventNumber,
            eventName: eventTitle,
            isManual: true,
            winners: validManualWinners,
          };
        }
      }

      const pub = publishedResults.find((r) => r.eventId === evt.id);
      if (!pub) return null;

      const validRankings = pub.rankings
        .filter((r) => activeRegById.has(r.registrationId))
        .slice(0, 3);

      if (validRankings.length === 0) return null;

      return {
        eventId: evt.id,
        eventNumber: evt.eventNumber,
        eventName: eventTitle,
        isManual: false,
        winners: validRankings.map((r) => {
          const reg = activeRegById.get(r.registrationId);
          return {
            id: r.registrationId,
            rank: r.rank,
            displayName: reg?.teamName || reg?.participantName || r.displayName,
            scoreLabel: isTa ? `${r.averageScore} புள்ளிகள்` : `${r.averageScore} pts`,
          };
        }),
      };
    })
    .filter((card): card is DisplayCard => card !== null);

  return (
    <div className="relative z-10 min-h-screen px-6 py-8 sm:px-12">
      <div className="mx-auto max-w-7xl space-y-8">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gold/30 pb-5">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-gold/50 bg-emerald-950 text-gold shadow-xl">
              <Sparkles className="h-7 w-7" />
            </div>
            <div>
              <h1 className="font-display text-3xl font-bold tracking-widest text-gold sm:text-4xl">
                {isTa ? 'கிறிஸ்துமஸ் 2026' : 'CHRISTMAS 2026'}
              </h1>
              <p className="text-sm uppercase tracking-[0.2em] text-silver/80">
                {isTa
                  ? 'நேரடி முடிவுகள் & நிகழ்ச்சித் திரை'
                  : 'Official Live Results & Programme Display'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLanguage(getNextLanguage(language))}
              className="flex min-h-[38px] items-center gap-1.5 rounded-xl border border-gold/40 bg-gold/15 px-3.5 py-2 text-xs font-bold text-gold-soft transition hover:bg-gold hover:text-[#04100c]"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{getLangButtonLabel(language)}</span>
            </button>

            <button
              type="button"
              onClick={() => setProjectorMode(false)}
              className="flex min-h-[38px] items-center gap-2 rounded-xl border border-white/15 bg-surface-secondary/70 px-4 py-2 text-xs text-silver hover:border-gold/40"
            >
              <Minimize2 className="h-4 w-4" />
              <span>{isTa ? 'வெளியேறு' : 'Exit Projector Mode'}</span>
            </button>
          </div>
        </div>

        {/* Live Announcements Banner */}
        {publicAnnouncements.length > 0 && (
          <div className="festive-card festive-gold-border flex items-center gap-4 rounded-2xl px-6 py-4">
            <Megaphone className="h-6 w-6 shrink-0 text-gold" />
            <div>
              <div className="text-sm font-bold uppercase tracking-wider text-gold-soft">
                {publicAnnouncements[0].title}
              </div>
              <div className="text-base text-white">{publicAnnouncements[0].message}</div>
            </div>
          </div>
        )}

        {/* Approved Results Grid */}
        <div>
          <div className="mb-4 flex items-center gap-2.5 text-gold">
            <Award className="h-6 w-6" />
            <h2 className="font-display text-2xl font-bold">
              {isTa
                ? 'அதிகாரப்பூர்வ வெற்றியாளர்கள் & தரவரிசை'
                : 'Official Approved Winners & Rankings'}
            </h2>
          </div>

          {displayCards.length === 0 ? (
            <div className="festive-card rounded-3xl p-12 text-center">
              <p className="font-display text-2xl text-gold-soft">
                {isTa ? 'முடிவுகள் விரைவில்' : 'Results Coming Soon'}
              </p>
              <p className="mt-2 text-sm text-silver/75">
                {isTa
                  ? 'அட்மின் சரிபார்த்து வெளியிட்டவுடன் அதிகாரப்பூர்வ முடிவுகள் இங்கே காட்டப்படும்.'
                  : 'Official rankings appear here immediately after Admin review and approval.'}
              </p>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2">
              {displayCards.map((card) => (
                <div key={card.eventId} className="festive-card festive-gold-border rounded-3xl p-6">
                  <div className="font-mono text-xs uppercase tracking-widest text-gold">
                    {isTa ? 'போட்டி' : 'EVENT'} #{String(card.eventNumber || 0).padStart(2, '0')}
                  </div>
                  <h3 className="mt-1 font-display text-2xl font-bold leading-snug text-white">
                    {card.eventName}
                  </h3>
                  <div className="mt-4 space-y-3">
                    {card.winners.map((w) => (
                      <div
                        key={w.id}
                        className={`flex items-center justify-between gap-3 rounded-2xl px-5 py-3.5 ${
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
              {isTa ? 'தற்போது நடைபெறும் போட்டிகள்' : 'Currently Running Events'}
            </div>
            <div className="mt-3 flex flex-wrap gap-2.5">
              {runningEvents.map((e) => (
                <span
                  key={e.id}
                  className="rounded-xl border border-emerald-500/35 bg-emerald-950/70 px-4 py-2 text-sm font-semibold text-white"
                >
                  #{String(e.eventNumber).padStart(2, '0')} {formatEventName(e, language)}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}