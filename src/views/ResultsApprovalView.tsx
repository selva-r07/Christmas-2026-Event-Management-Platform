import { useEffect, useState } from 'react';
import { Award, CheckCircle2, Download, Eye, EyeOff, RotateCcw, Save, Trophy } from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { usePlatform } from '../context/PlatformContext';
import {
  exportAllParticipantsExcel,
  exportAllWinnersExcel,
  exportEventResultsExcel,
} from '../utils/excelExport';
import { computeEventRankings } from '../utils/scoring';
import type { EventRecord } from '../types/christmas';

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

const getRegName = (reg: Record<string, unknown>): string => {
  return (
    (reg.teamName as string) ||
    (reg.participantName as string) ||
    (reg.displayName as string) ||
    (reg.name as string) ||
    (reg.fullName as string) ||
    (reg.referenceId as string) ||
    (reg.id as string) ||
    'Participant'
  );
};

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
  } = usePlatform();

  const [selectedEventId, setSelectedEventId] = useState(events[0]?.id || 'evt_01');
  const event = (events.find((e) => e.id === selectedEventId) || events[0]) as EventWithManualResults;
  const savedResult = results[event.id];
  const livePreviewRankings = computeEventRankings(event, registrations, evaluations);
  const eventEvals = evaluations.filter((e) => e.eventId === event.id);
  const eventRegistrations = registrations.filter((r) => r.eventId === event.id);

  const [firstPlaceId, setFirstPlaceId] = useState('');
  const [secondPlaceId, setSecondPlaceId] = useState('');
  const [thirdPlaceId, setThirdPlaceId] = useState('');
  const [savingManual, setSavingManual] = useState(false);

  useEffect(() => {
    setFirstPlaceId(event?.manualResults?.firstPlaceId || '');
    setSecondPlaceId(event?.manualResults?.secondPlaceId || '');
    setThirdPlaceId(event?.manualResults?.thirdPlaceId || '');
  }, [event?.id, event?.manualResults]);

  const handleSaveManualWinners = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingManual(true);
    try {
      const findName = (id: string) => {
        if (!id) return '';
        const reg = eventRegistrations.find((r) => r.id === id);
        return reg ? getRegName(reg as unknown as Record<string, unknown>) : '';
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

      if (db) {
        await updateDoc(doc(db, 'events', event.id), { manualResults });
      }

      updateEvent({
        ...event,
        manualResults,
      } as EventRecord);

      alert('Admin direct winners saved and live on Projector.');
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
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                #{String(ev.eventNumber).padStart(2, '0')} — {ev.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => approveEventResult(event.id)}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <CheckCircle2 className="h-4 w-4" /> Approve Rankings
          </button>

          {savedResult?.isApproved && (
            <button
              onClick={() => togglePublishEventResult(event.id, !savedResult.isPublished)}
              className="flex items-center gap-1.5 rounded-xl bg-gold px-4 py-2 text-xs font-bold text-background hover:bg-gold-soft"
            >
              {savedResult.isPublished ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {savedResult.isPublished ? 'Unpublish' : 'Publish to Public & Projector'}
            </button>
          )}

          {savedResult && (
            <button
              onClick={() => exportEventResultsExcel(event, savedResult, evaluations, registrations)}
              className="flex items-center gap-1.5 rounded-xl border border-gold/30 bg-surface-secondary px-3.5 py-2 text-xs font-semibold text-gold-soft"
            >
              <Download className="h-4 w-4" /> Export This Event
            </button>
          )}

          <button
            onClick={() => exportAllWinnersExcel(events, results, registrations)}
            className="flex items-center gap-1.5 rounded-xl border border-gold/40 bg-gold/15 px-3.5 py-2 text-xs font-semibold text-gold hover:bg-gold/25"
          >
            <Download className="h-4 w-4" /> All Events Winners (Excel)
          </button>

          <button
            onClick={() => exportAllParticipantsExcel(events, results, registrations)}
            className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/50 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/60"
          >
            <Download className="h-4 w-4" /> All Participants Only (Excel)
          </button>
        </div>
      </div>

      {/* Admin Direct Result Entry (Manual Override) */}
      <form onSubmit={handleSaveManualWinners} className="festive-card rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-gold">
            <Trophy className="h-5 w-5" />
            <h3 className="font-display text-lg font-bold">Admin Direct Result Entry (Manual Override)</h3>
          </div>
          {event.manualResults?.firstPlaceId && (
            <span className="rounded-full bg-emerald-950 px-2.5 py-1 font-mono text-[11px] text-emerald-300">
              ADMIN OVERRIDE ACTIVE
            </span>
          )}
        </div>
        <p className="text-xs text-silver/75">
          Use this for track/knockout events or to directly set 1st, 2nd, and 3rd place winners without judge scores.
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
              {eventRegistrations.map((reg) => (
                <option key={reg.id} value={reg.id}>
                  {getRegName(reg as unknown as Record<string, unknown>)}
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
              {eventRegistrations.map((reg) => (
                <option key={reg.id} value={reg.id}>
                  {getRegName(reg as unknown as Record<string, unknown>)}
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
              {eventRegistrations.map((reg) => (
                <option key={reg.id} value={reg.id}>
                  {getRegName(reg as unknown as Record<string, unknown>)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={savingManual}
          className="flex items-center gap-2 rounded-xl bg-gold px-4 py-2 text-xs font-bold text-background hover:bg-gold-soft disabled:opacity-50"
        >
          <Save className="h-4 w-4" /> {savingManual ? 'Saving...' : 'Save Direct Winners'}
        </button>
      </form>

      {/* Computed Rankings */}
      <div className="festive-card rounded-2xl p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-gold">
            <Award className="h-5 w-5" />
            <h3 className="font-display text-lg font-bold">Computed Event Rankings</h3>
          </div>
          <span className="font-mono text-xs text-silver/80">
            Status: {savedResult?.isPublished ? 'PUBLISHED LIVE' : savedResult?.isApproved ? 'APPROVED (PRIVATE)' : 'UNAPPROVED DRAFT'}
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
                className="flex items-center justify-between rounded-xl bg-surface-secondary/70 px-4 py-3 text-sm"
              >
                <div>
                  <span className="mr-3 font-mono font-bold text-gold">#{r.rank}</span>
                  <span className="font-semibold text-white">{r.displayName}</span>
                  <span className="ml-2 font-mono text-xs text-text-secondary">({r.referenceId})</span>
                </div>
                <div className="font-mono text-xs text-emerald-400">
                  Avg: <strong>{r.averageScore}</strong> / {r.maxPossibleScore} ({r.judgeCount} judge(s))
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Judge-Wise Audit Breakdown (Admin Only) */}
      <div className="festive-card rounded-2xl p-6">
        <h3 className="font-display text-base font-bold text-gold">Confidential Judge-Wise Records (Admin Only)</h3>
        {eventEvals.length === 0 ? (
          <p className="mt-3 text-xs text-text-secondary">No judge records yet.</p>
        ) : (
          <div className="mt-3 space-y-2">
            {eventEvals.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-secondary/60 px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-white">{ev.judgeName}</span> · Reg:{' '}
                  <span className="font-mono text-gold">{ev.registrationId}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-emerald-300">
                    {ev.totalScore} / {ev.maxPossibleScore} ({ev.syncStatus})
                  </span>
                  {ev.locked && (
                    <button
                      onClick={() => void reopenEvaluation(ev.id, 'Admin authorized correction')}
                      className="flex items-center gap-1 rounded-lg border border-amber-500/40 px-2 py-1 text-[11px] text-amber-300 hover:bg-amber-950/60"
                    >
                      <RotateCcw className="h-3 w-3" /> Reopen
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}