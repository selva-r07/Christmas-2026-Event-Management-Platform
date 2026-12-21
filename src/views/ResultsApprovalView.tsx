import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  RotateCcw,
  Save,
  Trash2,
  Trophy,
} from 'lucide-react';
import { deleteField, doc, updateDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase';
import { usePlatform } from '../context/PlatformContext';
import {
  exportAllParticipantsExcel,
  exportAllWinnersExcel,
  exportEventResultsExcel,
} from '../utils/excelExport';
import { computeEventRankings } from '../utils/scoring';
import type { EventRecord, ParticipantRegistration } from '../types/christmas';

const RESULTS_EVENT_KEY = 'christmas_2026_results_event_v1';

type ManualResultsData = {
  firstPlaceId?: string;
  secondPlaceId?: string;
  thirdPlaceId?: string;
  firstPlaceName?: string;
  secondPlaceName?: string;
  thirdPlaceName?: string;
  updatedBy: 'admin';
  updatedAt: number;
};

type EventWithManualResults = EventRecord & {
  manualResults?: ManualResultsData;
};

function readSavedEventId(): string {
  try {
    return localStorage.getItem(RESULTS_EVENT_KEY) || '';
  } catch {
    return '';
  }
}

function getWinnerDisplayName(reg: ParticipantRegistration): string {
  return reg.teamName || reg.participantName || reg.referenceId || reg.id || 'Participant';
}

function getWinnerOptionLabel(reg: ParticipantRegistration): string {
  const name = getWinnerDisplayName(reg);
  return reg.referenceId ? `${name} (${reg.referenceId})` : name;
}

export function ResultsApprovalView() {
  const {
    events,
    registrations,
    evaluations,
    results,
    approveEventResult,
    togglePublishEventResult,
    reopenEvaluation,
    updateEvent,
    showToast,
  } = usePlatform();

  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => a.eventNumber - b.eventNumber),
    [events]
  );

  const [selectedEventId, setSelectedEventId] = useState<string>(() => readSavedEventId());
  const event = (sortedEvents.find((e) => e.id === selectedEventId) ||
    sortedEvents[0]) as EventWithManualResults | undefined;

  useEffect(() => {
    if (!event?.id) return;
    try {
      localStorage.setItem(RESULTS_EVENT_KEY, event.id);
    } catch {
      // ignore storage errors
    }
  }, [event?.id]);

  const [firstPlaceId, setFirstPlaceId] = useState('');
  const [secondPlaceId, setSecondPlaceId] = useState('');
  const [thirdPlaceId, setThirdPlaceId] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  useEffect(() => {
    setFirstPlaceId(event?.manualResults?.firstPlaceId || '');
    setSecondPlaceId(event?.manualResults?.secondPlaceId || '');
    setThirdPlaceId(event?.manualResults?.thirdPlaceId || '');
  }, [event?.id, event?.manualResults]);

  const eventRegistrations = useMemo(() => {
    if (!event) return [];
    return registrations.filter((r) => r.eventId === event.id);
  }, [registrations, event]);

  const regById = useMemo(
    () => new Map(eventRegistrations.map((r) => [r.id, r])),
    [eventRegistrations]
  );

  const getOptionsForSlot = (currentId: string, blockedIds: string[]) => {
    const blocked = new Set(blockedIds.filter(Boolean));
    return eventRegistrations.filter((reg) => {
      if (reg.id === currentId) return true;
      if (reg.status === 'rejected') return false;
      return !blocked.has(reg.id);
    });
  };

  const firstOptions = useMemo(
    () => getOptionsForSlot(firstPlaceId, [secondPlaceId, thirdPlaceId]),
    [eventRegistrations, firstPlaceId, secondPlaceId, thirdPlaceId]
  );
  const secondOptions = useMemo(
    () => getOptionsForSlot(secondPlaceId, [firstPlaceId, thirdPlaceId]),
    [eventRegistrations, firstPlaceId, secondPlaceId, thirdPlaceId]
  );
  const thirdOptions = useMemo(
    () => getOptionsForSlot(thirdPlaceId, [firstPlaceId, secondPlaceId]),
    [eventRegistrations, firstPlaceId, secondPlaceId, thirdPlaceId]
  );

  if (!event) {
    return (
      <div className="festive-card rounded-2xl p-8 text-center text-sm text-text-secondary">
        No events available yet.
      </div>
    );
  }

  const savedResult = results[event.id];
  const livePreviewRankings = computeEventRankings(event, registrations, evaluations);
  const eventEvals = evaluations.filter((e) => e.eventId === event.id);
  const hasManualOverride = Boolean(
    event.manualResults?.firstPlaceId ||
      event.manualResults?.secondPlaceId ||
      event.manualResults?.thirdPlaceId
  );

  const handleSaveManualWinners = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = [firstPlaceId, secondPlaceId, thirdPlaceId].filter(Boolean);
    if (new Set(chosen).size !== chosen.length) {
      showToast('Each participant can only hold one prize position.', 'warning');
      return;
    }

    setSavingManual(true);
    try {
      if (chosen.length === 0) {
        if (isFirebaseConfigured && db) {
          await updateDoc(doc(db, 'events', event.id), { manualResults: deleteField() });
        }
        const cleared: EventWithManualResults = { ...event };
        delete cleared.manualResults;
        updateEvent(cleared as EventRecord);
        showToast('Direct winner override cleared.', 'info');
        return;
      }

      const findName = (id: string) => {
        if (!id) return '';
        const reg = regById.get(id);
        return reg ? getWinnerDisplayName(reg) : '';
      };

      const manualResults: ManualResultsData = {
        firstPlaceId,
        secondPlaceId,
        thirdPlaceId,
        firstPlaceName: findName(firstPlaceId),
        secondPlaceName: findName(secondPlaceId),
        thirdPlaceName: findName(thirdPlaceId),
        updatedBy: 'admin',
        updatedAt: Date.now(),
      };

      if (isFirebaseConfigured && db) {
        await updateDoc(doc(db, 'events', event.id), { manualResults });
      }

      updateEvent({
        ...event,
        manualResults,
      } as EventRecord);
      showToast('Admin direct winners saved and live on Projector.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Could not save direct winners: ${err.message}`
          : 'Could not save direct winners. Ensure you are signed in with Google as Admin.',
        'warning'
      );
    } finally {
      setSavingManual(false);
    }
  };

  const handleClearManualWinners = async () => {
    setSavingManual(true);
    try {
      if (isFirebaseConfigured && db) {
        await updateDoc(doc(db, 'events', event.id), { manualResults: deleteField() });
      }
      setFirstPlaceId('');
      setSecondPlaceId('');
      setThirdPlaceId('');
      const cleared: EventWithManualResults = { ...event };
      delete cleared.manualResults;
      updateEvent(cleared as EventRecord);
      showToast('Direct winner override cleared.', 'info');
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Could not clear direct winners: ${err.message}`
          : 'Could not clear direct winners. Ensure you are signed in with Google as Admin.',
        'warning'
      );
    } finally {
      setSavingManual(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="festive-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div className="min-w-[260px] flex-1">
          <label className="block text-xs text-silver/75">Select Event to Review &amp; Publish</label>
          <select
            value={event.id}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
          >
            {sortedEvents.map((ev) => (
              <option key={ev.id} value={ev.id}>
                #{String(ev.eventNumber).padStart(2, '0')} — {ev.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => approveEventResult(event.id)}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <CheckCircle2 className="h-4 w-4" /> Approve Rankings
          </button>

          {savedResult?.isApproved && (
            <button
              type="button"
              onClick={() => togglePublishEventResult(event.id, !savedResult.isPublished)}
              className="flex items-center gap-1.5 rounded-xl bg-gold px-4 py-2 text-xs font-bold text-background hover:bg-gold-soft"
            >
              {savedResult.isPublished ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {savedResult.isPublished ? 'Unpublish' : 'Publish to Public & Projector'}
            </button>
          )}

          {savedResult && (
            <button
              type="button"
              onClick={() =>
                void exportEventResultsExcel(event, savedResult, evaluations, registrations)
              }
              className="flex items-center gap-1.5 rounded-xl border border-gold/30 bg-surface-secondary px-3.5 py-2 text-xs font-semibold text-gold-soft"
            >
              <Download className="h-4 w-4" /> Export This Event
            </button>
          )}

          <button
            type="button"
            onClick={() => void exportAllWinnersExcel(events, results, registrations)}
            className="flex items-center gap-1.5 rounded-xl border border-gold/40 bg-gold/15 px-3.5 py-2 text-xs font-semibold text-gold hover:bg-gold/25"
          >
            <Download className="h-4 w-4" /> All Events Winners (Excel)
          </button>

          <button
            type="button"
            onClick={() => void exportAllParticipantsExcel(events, results, registrations)}
            className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/60"
          >
            <Download className="h-4 w-4" /> All Participants Only (Excel)
          </button>
        </div>
      </div>

      {/* Admin Direct Result Entry (Manual Override) */}
      <form onSubmit={(e) => void handleSaveManualWinners(e)} className="festive-card space-y-4 rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-gold">
            <Trophy className="h-5 w-5" />
            <h3 className="font-display text-lg font-bold">
              Admin Direct Result Entry (Manual Override)
            </h3>
          </div>
          {hasManualOverride && (
            <span className="rounded-full bg-emerald-950 px-2.5 py-1 font-mono text-[11px] text-emerald-300">
              ADMIN OVERRIDE ACTIVE
            </span>
          )}
        </div>
        <p className="text-xs text-silver/75">
          Use this for track/knockout events or to directly set 1st, 2nd, and 3rd place winners without judge scores. Participants selected in one place are automatically hidden from the other dropdowns.
        </p>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs text-gold">1st Place Winner</label>
            <select
              value={firstPlaceId}
              onChange={(e) => setFirstPlaceId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
            >
              <option value="">-- Select 1st Place --</option>
              {firstOptions.map((reg) => (
                <option key={reg.id} value={reg.id}>
                  {getWinnerOptionLabel(reg)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-silver">2nd Place Winner</label>
            <select
              value={secondPlaceId}
              onChange={(e) => setSecondPlaceId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
            >
              <option value="">-- Select 2nd Place --</option>
              {secondOptions.map((reg) => (
                <option key={reg.id} value={reg.id}>
                  {getWinnerOptionLabel(reg)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-amber-400">3rd Place Winner</label>
            <select
              value={thirdPlaceId}
              onChange={(e) => setThirdPlaceId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
            >
              <option value="">-- Select 3rd Place --</option>
              {thirdOptions.map((reg) => (
                <option key={reg.id} value={reg.id}>
                  {getWinnerOptionLabel(reg)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={savingManual}
            className="flex items-center gap-2 rounded-xl bg-gold px-4 py-2 text-xs font-bold text-background hover:bg-gold-soft disabled:opacity-50"
          >
            <Save className="h-4 w-4" /> {savingManual ? 'Saving...' : 'Save Direct Winners'}
          </button>

          {(hasManualOverride || firstPlaceId || secondPlaceId || thirdPlaceId) && (
            <button
              type="button"
              disabled={savingManual}
              onClick={() => void handleClearManualWinners()}
              className="flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-950/40 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-950/70 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear Override
            </button>
          )}
        </div>
      </form>

      {/* Computed Rankings */}
      <div className="festive-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-gold">
            <Award className="h-5 w-5" />
            <h3 className="font-display text-lg font-bold">Computed Event Rankings</h3>
          </div>
          <span className="font-mono text-xs text-silver/80">
            Status:{' '}
            {savedResult?.isPublished
              ? 'PUBLISHED LIVE'
              : savedResult?.isApproved
              ? 'APPROVED (PRIVATE)'
              : 'UNAPPROVED DRAFT'}
          </span>
        </div>

        {livePreviewRankings.length === 0 ? (
          <p className="mt-4 text-sm text-text-secondary">
            No submitted judge evaluations available for this event yet.
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            {livePreviewRankings.map((r) => (
              <div
                key={r.registrationId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-secondary/70 px-4 py-3 text-sm"
              >
                <div>
                  <span className="mr-3 font-mono font-bold text-gold">#{r.rank}</span>
                  <span className="font-semibold text-white">{r.displayName}</span>
                  <span className="ml-2 font-mono text-xs text-text-secondary">({r.referenceId})</span>
                </div>
                <div className="font-mono text-xs text-emerald-400">
                  {r.judgeCount === 1 ? (
                    <>
                      Score: <strong>{r.averageScore}</strong> / {r.maxPossibleScore} (1 judge — direct mark)
                    </>
                  ) : (
                    <>
                      Avg: <strong>{r.averageScore}</strong> / {r.maxPossibleScore} ({r.judgeCount} judges)
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Judge-Wise Audit Breakdown (Admin Only) */}
      <div className="festive-card rounded-2xl p-6">
        <h3 className="font-display text-base font-bold text-gold">
          Confidential Judge-Wise Records (Admin Only)
        </h3>
        {eventEvals.length === 0 ? (
          <p className="mt-3 text-xs text-text-secondary">No judge records yet.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {eventEvals.map((ev) => {
              const reg = regById.get(ev.registrationId);
              const entryLabel = reg ? getWinnerDisplayName(reg) : ev.registrationId;
              const refCode = ev.referenceId || reg?.referenceId || ev.registrationId;
              return (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-secondary/60 px-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-semibold text-white">{ev.judgeName}</span> ·{' '}
                    <span className="text-silver">{entryLabel}</span>{' '}
                    <span className="font-mono text-gold">({refCode})</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-emerald-300">
                      {ev.totalScore} / {ev.maxPossibleScore} ({ev.syncStatus})
                    </span>
                    {ev.locked && (
                      <button
                        type="button"
                        onClick={() => void reopenEvaluation(ev.id, 'Admin authorized correction')}
                        className="flex items-center gap-1 rounded-lg border border-amber-500/40 px-2 py-1 text-[11px] text-amber-300 hover:bg-amber-950/60"
                      >
                        <RotateCcw className="h-3 w-3" /> Reopen
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}