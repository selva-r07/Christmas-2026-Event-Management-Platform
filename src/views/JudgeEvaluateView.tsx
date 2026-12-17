import { useEffect, useState } from 'react';
import { CheckCircle2, CloudOff, Lock, RefreshCw, Save, Send, Wifi, WifiOff } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';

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

  const eligibleRegs = registrations.filter(
    (r) => r.eventId === activeEvent?.id && r.status === 'approved'
  );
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
    return <div className="festive-card rounded-2xl p-6 text-sm text-amber-300">Judge profile not found.</div>;
  }

  const pendingCount = evaluations.filter(
    (e) => e.judgeId === judge.id && (e.syncStatus === 'sync-pending' || e.syncStatus === 'sync-failed')
  ).length;

  const attendance = activeEvent ? judge.attendanceByEvent[activeEvent.id] || 'unmarked' : 'unmarked';

  return (
    <div className="space-y-6">
      {/* Offline & Sync Status Bar */}
      <div className="festive-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div className="flex items-center gap-3">
          {effectiveOnline ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-950 px-3 py-1 text-xs font-semibold text-emerald-300">
              <Wifi className="h-3.5 w-3.5" /> Online
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-950 px-3 py-1 text-xs font-semibold text-amber-300">
              <WifiOff className="h-3.5 w-3.5" /> Offline Mode (Saving to IndexedDB)
            </span>
          )}
          <span className="text-xs text-silver/80">
            Pending Sync: <strong className="font-mono text-gold">{pendingCount}</strong>
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setSimulateOffline(!simulateOffline)}
            className="rounded-lg border border-white/15 bg-surface-secondary px-3 py-1.5 text-xs text-silver hover:border-gold/40"
          >
            {simulateOffline ? 'Reconnect Network' : 'Test Offline Mode'}
          </button>
          <button
            onClick={() => void syncPendingEvaluations()}
            className="flex items-center gap-1.5 rounded-lg bg-gold px-3 py-1.5 text-xs font-bold text-background hover:bg-gold-soft"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Sync Now
          </button>
        </div>
      </div>

      {/* Event Selector & Attendance */}
      <div className="festive-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-[240px] flex-1">
            <label className="block text-xs text-silver/75">Your Assigned Events Only</label>
            <select
              value={activeEvent?.id || ''}
              onChange={(e) => setSelectedEventId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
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
              <span className="block text-xs text-silver/75">Judge Attendance ({activeEvent.id})</span>
              <div className="mt-1 flex gap-2">
                {(['present', 'absent'] as const).map((st) => (
                  <button
                    key={st}
                    onClick={() => markJudgeAttendance(judge.id, activeEvent.id, st)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold uppercase ${
                      attendance === st
                        ? 'bg-emerald-600 text-white'
                        : 'border border-white/15 bg-surface-secondary text-silver/75'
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
        <div className="festive-card rounded-2xl p-6 text-sm text-text-secondary">
          No events assigned to you yet. Ask Admin to assign events in Judge Management.
        </div>
      ) : eligibleRegs.length === 0 ? (
        <div className="festive-card rounded-2xl p-6 text-sm text-text-secondary">
          No Admin-approved registrations exist for {activeEvent.name} yet.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="festive-card space-y-2 rounded-2xl p-4 lg:col-span-4">
            <h3 className="font-display text-sm font-bold text-gold">Approved Participants</h3>
            {eligibleRegs.map((reg) => {
              const evRec = evaluations.find(
                (e) => e.eventId === activeEvent.id && e.registrationId === reg.id && e.judgeId === judge.id
              );
              return (
                <button
                  key={reg.id}
                  onClick={() => setSelectedRegId(reg.id)}
                  className={`w-full rounded-xl border p-3 text-left text-xs ${
                    activeReg?.id === reg.id
                      ? 'border-gold bg-gold/15 text-white'
                      : 'border-white/5 bg-surface-secondary/60 text-silver'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] text-gold">
                    <span>{reg.referenceId}</span>
                    <span>{evRec ? evRec.syncStatus : 'not scored'}</span>
                  </div>
                  <div className="mt-1 font-semibold">
                    {reg.teamName || reg.participantName}
                  </div>
                </button>
              );
            })}
          </div>

          {activeReg && (
            <div className="festive-card space-y-4 rounded-2xl p-6 lg:col-span-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-xs text-gold">{activeReg.referenceId}</span>
                  <h3 className="font-display text-xl font-bold text-white">
                    {activeReg.teamName || activeReg.participantName}
                  </h3>
                </div>
                {existingEval && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-surface-secondary px-3 py-1 text-xs font-semibold">
                    {existingEval.syncStatus === 'server-confirmed' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <CloudOff className="h-3.5 w-3.5 text-amber-400" />
                    )}
                    {existingEval.syncStatus.toUpperCase()}
                  </span>
                )}
              </div>

              {existingEval?.locked && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/50 p-3 text-xs text-emerald-200">
                  <Lock className="h-4 w-4" />
                  Submitted and locked to protect evaluation integrity. Only an authorized Admin reopen can unlock it.
                </div>
              )}

              <div className="space-y-3">
                {activeEvent.criteria.map((c) => {
                  const val = scores[c.id] ?? 0;
                  return (
                    <div key={c.id} className="rounded-xl bg-surface-secondary/70 p-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-white">
                          {c.label} {c.weight !== 1 && `(x${c.weight})`}
                        </span>
                        <span className="font-mono text-gold">
                          {val} / {c.maxMarks}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={c.maxMarks}
                        step={0.5}
                        disabled={existingEval?.locked}
                        value={val}
                        onChange={(e) => setScores({ ...scores, [c.id]: Number(e.target.value) })}
                        className="mt-2 w-full accent-emerald-500"
                      />
                    </div>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs text-silver/80">Confidential Judge Remarks</label>
                <textarea
                  rows={2}
                  disabled={existingEval?.locked}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Optional evaluation notes (never shown publicly)..."
                  className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
                />
              </div>

              {!existingEval?.locked && (
                <div className="flex flex-wrap gap-3 pt-2">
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
                    className="flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500"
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
