import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  CloudOff,
  Lock,
  RefreshCw,
  Save,
  Search,
  Send,
  Sparkles,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { computeWeightedTotal } from '../utils/scoring';

export function JudgeEvaluateView() {
  const {
    session,
    events,
    judges,
    registrations,
    evaluations,
    effectiveOnline,
    simulateOffline,
    setSimulateOffline,
    markJudgeAttendance,
    saveJudgeEvaluation,
    syncPendingEvaluations,
  } = usePlatform();

  const judge = judges.find((j) => j.id === session?.judgeSlotId);
  const assignedEvents = events.filter((e) => judge?.assignedEventIds.includes(e.id));

  const [selectedEventId, setSelectedEventId] = useState(assignedEvents[0]?.id || '');
  const activeEvent = assignedEvents.find((e) => e.id === selectedEventId) || assignedEvents[0];

  const [searchQuery, setSearchQuery] = useState('');

  const eligibleRegs = useMemo(
    () => registrations.filter((r) => r.eventId === activeEvent?.id && r.status === 'approved'),
    [registrations, activeEvent?.id]
  );

  const filteredRegs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return eligibleRegs;
    return eligibleRegs.filter(
      (r) =>
        r.participantName.toLowerCase().includes(q) ||
        (r.teamName || '').toLowerCase().includes(q) ||
        r.referenceId.toLowerCase().includes(q)
    );
  }, [eligibleRegs, searchQuery]);

  const [selectedRegId, setSelectedRegId] = useState(eligibleRegs[0]?.id || '');
  const activeReg = eligibleRegs.find((r) => r.id === selectedRegId) || eligibleRegs[0];

  const existingEval = evaluations.find(
    (e) =>
      e.eventId === activeEvent?.id &&
      e.registrationId === activeReg?.id &&
      e.judgeId === judge?.id
  );

  const [scores, setScores] = useState<Record<string, number>>({});
  const [remarks, setRemarks] = useState('');

  useEffect(() => {
    if (existingEval) {
      setScores(existingEval.scores);
      setRemarks(existingEval.remarks);
    } else {
      setScores({});
      setRemarks('');
    }
  }, [existingEval?.id, activeEvent?.id, activeReg?.id]);

  if (!judge) {
    return (
      <div className="festive-card rounded-2xl p-6 text-sm text-amber-300">
        Judge profile not found. Please sign out and sign in again.
      </div>
    );
  }

  const pendingCount = evaluations.filter(
    (e) => e.judgeId === judge.id && (e.syncStatus === 'sync-pending' || e.syncStatus === 'sync-failed')
  ).length;

  const scoredInEventCount = eligibleRegs.filter((reg) =>
    evaluations.some(
      (e) => e.eventId === activeEvent?.id && e.registrationId === reg.id && e.judgeId === judge.id && e.submitted
    )
  ).length;

  const progressPct =
    eligibleRegs.length > 0 ? Math.round((scoredInEventCount / eligibleRegs.length) * 100) : 0;

  const attendance = activeEvent ? judge.attendanceByEvent[activeEvent.id] || 'unmarked' : 'unmarked';

  const liveTotal = activeEvent
    ? computeWeightedTotal(activeEvent.criteria, scores)
    : { totalScore: 0, maxPossibleScore: 0 };

  return (
    <div className="space-y-6">
      {/* Festive Judge Header & Stats */}
      <div className="festive-card festive-gold-border rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-emerald-950/70 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-gold-soft">
              <Sparkles className="h-3 w-3" /> Official Judge Panel · {judge.id.toUpperCase()}
            </div>
            <h2 className="mt-2 font-display text-2xl font-bold text-white">
              Welcome, {judge.name}
            </h2>
            <p className="text-xs text-silver/75">{judge.email}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {effectiveOnline ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-950/80 px-3 py-1.5 text-xs font-semibold text-emerald-300">
                <Wifi className="h-3.5 w-3.5" /> Online
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-950/80 px-3 py-1.5 text-xs font-semibold text-amber-300">
                <WifiOff className="h-3.5 w-3.5" /> Offline (IndexedDB)
              </span>
            )}
            <button
              onClick={() => setSimulateOffline(!simulateOffline)}
              className="rounded-xl border border-white/15 bg-surface-secondary px-3 py-1.5 text-xs text-silver hover:border-gold/40"
            >
              {simulateOffline ? 'Reconnect' : 'Test Offline'}
            </button>
            <button
              onClick={() => void syncPendingEvaluations()}
              className="flex items-center gap-1.5 rounded-xl bg-gold px-3.5 py-1.5 text-xs font-bold text-background hover:bg-gold-soft"
            >
              <RefreshCw className="h-3.5 w-3.5" /> Sync ({pendingCount})
            </button>
          </div>
        </div>

        {/* Quick KPI Row */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-surface-secondary/60 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-silver/70">
              <Award className="h-3.5 w-3.5 text-gold" /> Assigned Events
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-white">{assignedEvents.length}</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-surface-secondary/60 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-silver/70">
              <Users className="h-3.5 w-3.5 text-emerald-400" /> Approved Entries
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-white">{eligibleRegs.length}</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-surface-secondary/60 p-3.5">
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-silver/70">
              <ClipboardCheck className="h-3.5 w-3.5 text-gold" /> Scored
            </div>
            <div className="mt-1 font-mono text-xl font-bold text-emerald-400">
              {scoredInEventCount} / {eligibleRegs.length}
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-surface-secondary/60 p-3.5">
            <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-silver/70">
              <span>Event Progress</span>
              <span className="font-mono text-gold">{progressPct}%</span>
            </div>
            <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-gold transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Event Selector & Attendance */}
      <div className="festive-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-[240px] flex-1">
            <label className="block text-xs font-medium text-silver/80">Select Assigned Event</label>
            <select
              value={activeEvent?.id || ''}
              onChange={(e) => {
                setSelectedEventId(e.target.value);
                setSearchQuery('');
              }}
              className="mt-1.5 w-full rounded-xl border border-gold/25 bg-surface-secondary px-3.5 py-2.5 text-sm font-medium text-white"
            >
              {assignedEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  #{String(ev.eventNumber).padStart(2, '0')} — {ev.name}
                </option>
              ))}
            </select>
          </div>

          {activeEvent && (
            <div>
              <span className="block text-xs font-medium text-silver/80">Your Attendance</span>
              <div className="mt-1.5 flex gap-2">
                {(['present', 'absent'] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => markJudgeAttendance(judge.id, activeEvent.id, st)}
                    className={`rounded-xl px-4 py-2 text-xs font-semibold uppercase transition ${
                      attendance === st
                        ? st === 'present'
                          ? 'bg-emerald-600 text-white shadow'
                          : 'bg-red-600/80 text-white shadow'
                        : 'border border-white/15 bg-surface-secondary text-silver/75 hover:border-gold/30'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Participant Scoring Workspace */}
      {!activeEvent ? (
        <div className="festive-card rounded-2xl p-8 text-center text-sm text-text-secondary">
          No events assigned to you yet. Ask Admin to assign events in Judge Management.
        </div>
      ) : eligibleRegs.length === 0 ? (
        <div className="festive-card rounded-2xl p-8 text-center text-sm text-text-secondary">
          No Admin-approved registrations exist for <strong className="text-white">{activeEvent.name}</strong> yet.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Participant List */}
          <div className="festive-card flex flex-col rounded-2xl p-4 lg:col-span-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-gold">
                Participants ({filteredRegs.length})
              </h3>
              <span className="font-mono text-[11px] text-emerald-400">
                {scoredInEventCount} done
              </span>
            </div>

            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-silver/50" />
              <input
                type="text"
                placeholder="Search name or receipt ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-white/10 bg-surface-secondary py-2 pl-8 pr-3 text-xs text-white placeholder:text-silver/45"
              />
            </div>

            <div className="mt-3 max-h-[480px] space-y-2 overflow-y-auto pr-1">
              {filteredRegs.map((reg) => {
                const evRec = evaluations.find(
                  (e) => e.eventId === activeEvent.id && e.registrationId === reg.id && e.judgeId === judge.id
                );
                const isSelected = activeReg?.id === reg.id;
                return (
                  <button
                    key={reg.id}
                    onClick={() => setSelectedRegId(reg.id)}
                    className={`w-full rounded-xl border p-3 text-left transition ${
                      isSelected
                        ? 'border-gold bg-gold/15 text-white shadow'
                        : 'border-white/5 bg-surface-secondary/60 text-silver hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="text-gold">{reg.referenceId}</span>
                      {evRec?.submitted ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-950 px-2 py-0.5 text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> {evRec.totalScore}/{evRec.maxPossibleScore}
                        </span>
                      ) : evRec ? (
                        <span className="rounded-full bg-amber-950 px-2 py-0.5 text-amber-300">
                          Draft
                        </span>
                      ) : (
                        <span className="text-silver/50">Pending</span>
                      )}
                    </div>
                    <div className="mt-1 truncate text-xs font-semibold text-white">
                      {reg.teamName || reg.participantName}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right Column: Scoring Sheet */}
          {activeReg && (
            <div className="festive-card space-y-5 rounded-2xl p-5 sm:p-6 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <span className="font-mono text-xs text-gold">{activeReg.referenceId}</span>
                  <h3 className="mt-0.5 font-display text-xl font-bold text-white">
                    {activeReg.teamName || activeReg.participantName}
                  </h3>
                  {activeReg.teamName && (
                    <p className="text-xs text-silver/70">Lead: {activeReg.participantName}</p>
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <div className="rounded-2xl border border-gold/35 bg-emerald-950/60 px-4 py-2 text-right">
                    <div className="text-[10px] uppercase tracking-wider text-gold-soft">
                      Total Score
                    </div>
                    <div className="font-mono text-xl font-bold text-white">
                      {liveTotal.totalScore}{' '}
                      <span className="text-xs text-silver/60">/ {liveTotal.maxPossibleScore}</span>
                    </div>
                  </div>
                  {existingEval && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-surface-secondary px-3 py-1.5 text-[11px] font-semibold">
                      {existingEval.syncStatus === 'server-confirmed' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <CloudOff className="h-3.5 w-3.5 text-amber-400" />
                      )}
                      {existingEval.syncStatus.toUpperCase()}
                    </span>
                  )}
                </div>
              </div>

              {existingEval?.locked && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/50 p-3.5 text-xs text-emerald-200">
                  <Lock className="h-4 w-4 shrink-0" />
                  Submitted and locked to protect evaluation integrity. Only an authorized Admin can reopen it.
                </div>
              )}

              <div className="space-y-3">
                {activeEvent.criteria.map((c) => {
                  const val = scores[c.id] ?? 0;
                  return (
                    <div
                      key={c.id}
                      className="rounded-2xl border border-white/10 bg-surface-secondary/70 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="text-sm font-semibold text-white">
                            {c.label}{' '}
                            {c.weight !== 1 && (
                              <span className="text-xs font-normal text-gold">(x{c.weight})</span>
                            )}
                          </span>
                          {c.description && (
                            <p className="text-[11px] text-silver/65">{c.description}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            max={c.maxMarks}
                            step={0.5}
                            disabled={existingEval?.locked}
                            value={val}
                            onChange={(e) => {
                              const num = Math.max(0, Math.min(c.maxMarks, Number(e.target.value) || 0));
                              setScores({ ...scores, [c.id]: num });
                            }}
                            className="w-16 rounded-lg border border-gold/30 bg-background px-2 py-1 text-center font-mono text-sm font-bold text-gold"
                          />
                          <span className="font-mono text-xs text-silver/70">/ {c.maxMarks}</span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={c.maxMarks}
                        step={0.5}
                        disabled={existingEval?.locked}
                        value={val}
                        onChange={(e) => setScores({ ...scores, [c.id]: Number(e.target.value) })}
                        className="mt-3 w-full accent-emerald-500"
                      />
                    </div>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-medium text-silver/80">
                  Confidential Judge Remarks
                </label>
                <textarea
                  rows={2}
                  disabled={existingEval?.locked}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Optional evaluation notes (never shown publicly)..."
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-surface-secondary px-3.5 py-2.5 text-sm text-white placeholder:text-silver/40"
                />
              </div>

              {!existingEval?.locked && (
                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
                  <button
                    onClick={() =>
                      void saveJudgeEvaluation({
                        eventId: activeEvent.id,
                        registrationId: activeReg.id,
                        scores,
                        remarks,
                        submit: false,
                      })
                    }
                    className="flex items-center gap-2 rounded-xl border border-gold/40 bg-surface-secondary px-4 py-2.5 text-xs font-semibold text-gold-soft hover:bg-surface-elevated"
                  >
                    <Save className="h-4 w-4" /> Save Local Draft
                  </button>
                  <button
                    onClick={() =>
                      void saveJudgeEvaluation({
                        eventId: activeEvent.id,
                        registrationId: activeReg.id,
                        scores,
                        remarks,
                        submit: true,
                      })
                    }
                    className="flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-2.5 text-xs font-semibold text-white shadow-lg hover:bg-emerald-500"
                  >
                    <Send className="h-4 w-4" /> Submit Final Score
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}