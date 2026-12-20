import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  ClipboardCheck,
  CloudOff,
  Download,
  Globe,
  Lock,
  RefreshCw,
  Save,
  Search,
  Send,
  Sparkles,
  Upload,
  Users,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import { getJudgeUserId, usePlatform } from '../context/PlatformContext';
import type { AttendanceStatus } from '../types/christmas';
import {
  LANG_OPTIONS,
  formatCriterionDescription,
  formatCriterionLabel,
  formatEventName,
  getJudgeUiText,
} from '../utils/i18n';
import { computeWeightedTotal } from '../utils/scoring';

type JudgeTab = 'attendance' | 'evaluation';
type AttendanceFilter = 'all' | AttendanceStatus;

interface BatteryManagerLike {
  level: number;
  charging: boolean;
  addEventListener: (event: string, listener: () => void) => void;
  removeEventListener: (event: string, listener: () => void) => void;
}

export function JudgeEvaluateView() {
  const {
    session,
    events,
    judges,
    registrations,
    evaluations,
    language,
    setLanguage,
    effectiveOnline,
    isSyncing,
    pendingSyncCount,
    markParticipantAttendance,
    markJudgeAttendance,
    saveJudgeEvaluation,
    syncPendingEvaluations,
    exportJudgeLocalBackup,
    importJudgeLocalBackup,
  } = usePlatform();

  const t = getJudgeUiText(language);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const judge = judges.find((j) => j.id === session?.judgeSlotId);
  const assignedEvents = useMemo(
    () => events.filter((e) => judge?.assignedEventIds.includes(e.id)),
    [events, judge?.assignedEventIds]
  );

  const [tab, setTab] = useState<JudgeTab>('attendance');
  const [selectedEventId, setSelectedEventId] = useState('');
  const activeEvent =
    assignedEvents.find((e) => e.id === selectedEventId) || assignedEvents[0];

  const [searchQuery, setSearchQuery] = useState('');
  const [attFilter, setAttFilter] = useState<AttendanceFilter>('all');
  const [selectedRegId, setSelectedRegId] = useState('');
  const [scores, setScores] = useState<Record<string, number>>({});
  const [remarks, setRemarks] = useState('');
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [lowBatteryPct, setLowBatteryPct] = useState<number | null>(null);

  useEffect(() => {
    const nav = navigator as Navigator & { getBattery?: () => Promise<BatteryManagerLike> };
    if (!nav.getBattery) return;
    let mounted = true;
    let batteryRef: BatteryManagerLike | null = null;

    const update = () => {
      if (!mounted || !batteryRef) return;
      if (!batteryRef.charging && batteryRef.level <= 0.2) {
        setLowBatteryPct(Math.round(batteryRef.level * 100));
      } else {
        setLowBatteryPct(null);
      }
    };

    void nav
      .getBattery()
      .then((bat) => {
        batteryRef = bat;
        update();
        bat.addEventListener('levelchange', update);
        bat.addEventListener('chargingchange', update);
      })
      .catch(() => undefined);

    return () => {
      mounted = false;
      if (batteryRef) {
        batteryRef.removeEventListener('levelchange', update);
        batteryRef.removeEventListener('chargingchange', update);
      }
    };
  }, []);

  const eventEntries = useMemo(
    () =>
      registrations.filter(
        (r) => r.eventId === activeEvent?.id && r.status !== 'rejected'
      ),
    [registrations, activeEvent?.id]
  );

  const attendanceCounts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let unmarked = 0;
    for (const r of eventEntries) {
      const st = r.attendanceStatus || 'unmarked';
      if (st === 'present') present += 1;
      else if (st === 'absent') absent += 1;
      else unmarked += 1;
    }
    return { present, absent, unmarked };
  }, [eventEntries]);

  const attendanceList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return eventEntries.filter((r) => {
      const st = r.attendanceStatus || 'unmarked';
      if (attFilter !== 'all' && st !== attFilter) return false;
      if (!q) return true;
      return (
        r.participantName.toLowerCase().includes(q) ||
        (r.teamName || '').toLowerCase().includes(q) ||
        r.referenceId.toLowerCase().includes(q)
      );
    });
  }, [eventEntries, attFilter, searchQuery]);

  const evalEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...eventEntries]
      .filter((r) => {
        if (!q) return true;
        return (
          r.participantName.toLowerCase().includes(q) ||
          (r.teamName || '').toLowerCase().includes(q) ||
          r.referenceId.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const order = (s?: AttendanceStatus) => (s === 'present' ? 0 : s === 'unmarked' ? 1 : 2);
        return order(a.attendanceStatus) - order(b.attendanceStatus);
      });
  }, [eventEntries, searchQuery]);

  const activeReg =
    eventEntries.find((r) => r.id === selectedRegId) || evalEntries[0] || eventEntries[0];

  const existingEval = evaluations.find(
    (e) =>
      e.eventId === activeEvent?.id &&
      e.registrationId === activeReg?.id &&
      e.judgeId === judge?.id
  );

  useEffect(() => {
    setConfirmSubmit(false);
    if (existingEval) {
      setScores(existingEval.scores);
      setRemarks(existingEval.remarks);
    } else {
      setScores({});
      setRemarks('');
    }
  }, [existingEval?.id, existingEval?.localSavedAtIso, activeEvent?.id, activeReg?.id]);

  useEffect(() => {
    if (!confirmSubmit) return;
    const timer = setTimeout(() => setConfirmSubmit(false), 4000);
    return () => clearTimeout(timer);
  }, [confirmSubmit]);

  if (!judge) {
    return (
      <div className="festive-card rounded-2xl p-6 text-sm text-amber-300">
        {t.judgeMissing}
      </div>
    );
  }

  const scoredCount = eventEntries.filter((reg) =>
    evaluations.some(
      (e) =>
        e.eventId === activeEvent?.id &&
        e.registrationId === reg.id &&
        e.judgeId === judge.id &&
        e.submitted
    )
  ).length;

  const progressBase = attendanceCounts.present > 0 ? attendanceCounts.present : eventEntries.length;
  const progressPct =
    progressBase > 0 ? Math.min(100, Math.round((scoredCount / progressBase) * 100)) : 0;

  const liveTotal = activeEvent
    ? computeWeightedTotal(activeEvent.criteria, scores)
    : { totalScore: 0, maxPossibleScore: 0 };

  const judgeAtt = activeEvent ? judge.attendanceByEvent[activeEvent.id] || 'unmarked' : 'unmarked';

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void importJudgeLocalBackup(file);
    e.target.value = '';
  };

  const attFilterLabel = (f: AttendanceFilter) => {
    if (f === 'all') return t.all;
    if (f === 'present') return t.present;
    if (f === 'absent') return t.absent;
    return t.unmarked;
  };

  return (
    <div className="space-y-5">
      {lowBatteryPct !== null && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/45 bg-amber-950/75 px-4 py-3 text-xs text-amber-100">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-300" />
            {t.lowBatteryPrefix} ({lowBatteryPct}%). {t.lowBatteryHint}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void syncPendingEvaluations()}
              className="rounded-lg bg-amber-400 px-3 py-1 font-bold text-[#05110d]"
            >
              {t.syncNow}
            </button>
            <button
              type="button"
              onClick={exportJudgeLocalBackup}
              className="rounded-lg border border-amber-300/40 px-3 py-1 font-semibold text-amber-100"
            >
              {t.exportBackup}
            </button>
          </div>
        </div>
      )}

      <div className="festive-card festive-gold-border rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-emerald-950/80 px-3 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-gold-soft">
              <Sparkles className="h-3 w-3" /> {getJudgeUserId(judge)}
            </div>
            <h2 className="mt-1.5 font-display text-2xl font-bold text-white">{judge.name}</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Judge Quick Language Switcher */}
            <div
              className="flex items-center gap-1 rounded-xl border border-gold/30 bg-surface-secondary/90 p-1"
              role="group"
              aria-label={t.languageLabel}
            >
              <Globe className="ml-1.5 h-3.5 w-3.5 text-gold/80" />
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLanguage(opt.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                    language === opt.id
                      ? 'bg-gold text-[#04100c]'
                      : 'text-silver/75 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                effectiveOnline
                  ? 'border-emerald-500/35 bg-emerald-950/80 text-emerald-300'
                  : 'border-amber-500/35 bg-amber-950/80 text-amber-300'
              }`}
            >
              {effectiveOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              {effectiveOnline ? t.cloudLive : t.offlineSafe}
            </span>

            <button
              type="button"
              onClick={() => void syncPendingEvaluations()}
              disabled={isSyncing}
              className="flex items-center gap-1.5 rounded-xl bg-gold px-3.5 py-1.5 text-xs font-bold text-[#04100c] transition hover:bg-gold-soft disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              {t.sync} {pendingSyncCount > 0 ? `(${pendingSyncCount})` : ''}
            </button>

            <button
              type="button"
              onClick={exportJudgeLocalBackup}
              title={t.exportTooltip}
              className="rounded-xl border border-white/15 bg-surface-secondary p-2 text-silver transition hover:border-gold/40 hover:text-gold"
            >
              <Download className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title={t.importTooltip}
              className="rounded-xl border border-white/15 bg-surface-secondary p-2 text-silver transition hover:border-emerald-400/50 hover:text-emerald-300"
            >
              <Upload className="h-3.5 w-3.5" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleFileImport}
              className="hidden"
            />
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-12">
          <div className="md:col-span-5">
            <label className="block text-[11px] font-medium uppercase tracking-wider text-silver/70">
              {t.assignedEvent}
            </label>
            <select
              value={activeEvent?.id || ''}
              onChange={(e) => {
                setSelectedEventId(e.target.value);
                setSearchQuery('');
                setSelectedRegId('');
              }}
              className="mt-1.5 w-full rounded-xl border border-gold/25 bg-surface-secondary px-3.5 py-2.5 text-sm font-medium leading-snug text-white"
            >
              {assignedEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  #{String(ev.eventNumber).padStart(2, '0')} — {formatEventName(ev, language)}
                </option>
              ))}
            </select>
            {activeEvent && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-silver/70">
                <span>{t.yourCheckIn}</span>
                {(['present', 'absent'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => markJudgeAttendance(judge.id, activeEvent.id, st)}
                    className={`rounded-md px-2 py-0.5 font-semibold ${
                      judgeAtt === st
                        ? st === 'present'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-rose-600 text-white'
                        : 'border border-white/15 bg-white/5 text-silver/70'
                    }`}
                  >
                    {st === 'present' ? t.judgePresent : t.judgeAbsent}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5 md:col-span-7">
            <div className="rounded-2xl border border-white/10 bg-[#05130f]/80 p-3">
              <div className="text-[10px] uppercase tracking-wider text-silver/65">{t.present}</div>
              <div className="tabular-nums mt-1 font-mono text-xl font-bold text-emerald-400">
                {attendanceCounts.present}
                <span className="text-xs text-silver/50"> / {eventEntries.length}</span>
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#05130f]/80 p-3">
              <div className="text-[10px] uppercase tracking-wider text-silver/65">{t.scored}</div>
              <div className="tabular-nums mt-1 font-mono text-xl font-bold text-gold">
                {scoredCount}
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#05130f]/80 p-3">
              <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-silver/65">
                <span>{t.done}</span>
                <span className="tabular-nums font-mono text-gold-soft">{progressPct}%</span>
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
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => setTab('attendance')}
          className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-3.5 text-sm font-bold transition ${
            tab === 'attendance'
              ? 'border-gold bg-gradient-to-r from-emerald-700 to-emerald-600 text-white shadow-[0_0_24px_rgba(16,185,129,0.28)]'
              : 'border-white/10 bg-surface-secondary/75 text-silver/80 hover:border-gold/30 hover:text-white'
          }`}
        >
          <Users className="h-4 w-4 shrink-0" />
          <span>{t.tabAttendance}</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('evaluation')}
          className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-3.5 text-sm font-bold transition ${
            tab === 'evaluation'
              ? 'border-gold bg-gradient-to-r from-emerald-700 to-emerald-600 text-white shadow-[0_0_24px_rgba(16,185,129,0.28)]'
              : 'border-white/10 bg-surface-secondary/75 text-silver/80 hover:border-gold/30 hover:text-white'
          }`}
        >
          <ClipboardCheck className="h-4 w-4 shrink-0" />
          <span>{t.tabEvaluation}</span>
        </button>
      </div>

      {!activeEvent ? (
        <div className="festive-card rounded-2xl p-8 text-center text-sm text-text-secondary">
          {t.noAssignedEvents}
        </div>
      ) : eventEntries.length === 0 ? (
        <div className="festive-card rounded-2xl p-8 text-center text-sm text-text-secondary">
          {t.noParticipantsPrefix}{' '}
          <strong className="text-white">{formatEventName(activeEvent, language)}</strong>{' '}
          {t.noParticipantsSuffix}
        </div>
      ) : tab === 'attendance' ? (
        <div className="festive-card rounded-3xl p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative min-w-[210px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-silver/50" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchAttendance}
                className="w-full rounded-xl border border-white/12 bg-surface-secondary py-2 pl-9 pr-3 text-xs text-white placeholder:text-silver/45 sm:text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(['all', 'unmarked', 'present', 'absent'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setAttFilter(f)}
                  className={`rounded-xl px-3 py-1.5 text-[11px] font-semibold transition ${
                    attFilter === f
                      ? 'bg-gold text-[#05120e]'
                      : 'border border-white/10 bg-surface-secondary/70 text-silver/75 hover:text-white'
                  }`}
                >
                  {attFilterLabel(f)}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {attendanceList.map((reg) => {
              const st = reg.attendanceStatus || 'unmarked';
              return (
                <div
                  key={reg.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/8 bg-surface-secondary/65 p-3.5 sm:p-4"
                >
                  <div className="min-w-[180px] flex-1">
                    <div className="flex items-center gap-2 font-mono text-[11px] text-gold">
                      <span>{reg.referenceId}</span>
                      {st === 'present' && (
                        <span className="rounded-full bg-emerald-950 px-2 py-0.5 font-sans text-[10px] text-emerald-300">
                          {t.present}
                        </span>
                      )}
                      {st === 'absent' && (
                        <span className="rounded-full bg-rose-950 px-2 py-0.5 font-sans text-[10px] text-rose-300">
                          {t.absent}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-white">
                      {reg.teamName || reg.participantName}
                    </div>
                    {reg.teamName && (
                      <div className="text-[11px] text-silver/65">
                        {t.lead}: {reg.participantName}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => markParticipantAttendance(reg.id, 'present')}
                      className={`flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                        st === 'present'
                          ? 'bg-emerald-600 text-white shadow'
                          : 'border border-emerald-500/30 bg-emerald-950/35 text-emerald-300 hover:bg-emerald-900/55'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" /> {t.present}
                    </button>
                    <button
                      type="button"
                      onClick={() => markParticipantAttendance(reg.id, 'absent')}
                      className={`flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                        st === 'absent'
                          ? 'bg-rose-600 text-white shadow'
                          : 'border border-rose-500/30 bg-rose-950/35 text-rose-300 hover:bg-rose-900/55'
                      }`}
                    >
                      <XCircle className="h-3.5 w-3.5" /> {t.absent}
                    </button>
                    {st === 'present' && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedRegId(reg.id);
                          setTab('evaluation');
                        }}
                        className="flex items-center gap-1 rounded-xl bg-gold/18 px-3 py-2 text-xs font-bold text-gold-soft hover:bg-gold/30"
                      >
                        {t.scoreJump} <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {attendanceList.length === 0 && (
              <div className="rounded-2xl border border-white/8 bg-surface-secondary/40 p-8 text-center text-xs text-text-secondary">
                {t.noFilterMatch}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-12">
          <div className="festive-card flex flex-col rounded-3xl p-4 lg:col-span-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-gold">
                <Award className="h-4 w-4" /> {t.entries} ({evalEntries.length})
              </h3>
              <span className="font-mono text-[11px] text-emerald-300">
                {scoredCount} {t.done}
              </span>
            </div>

            <div className="relative mt-3">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-silver/50" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchEntries}
                className="w-full rounded-xl border border-white/10 bg-surface-secondary py-2 pl-8 pr-3 text-xs text-white"
              />
            </div>

            <div className="mt-3 max-h-[490px] space-y-2 overflow-y-auto pr-1">
              {evalEntries.map((reg) => {
                const evRec = evaluations.find(
                  (e) =>
                    e.eventId === activeEvent.id &&
                    e.registrationId === reg.id &&
                    e.judgeId === judge.id
                );
                const active = activeReg?.id === reg.id;
                const isAbsent = reg.attendanceStatus === 'absent';
                return (
                  <button
                    key={reg.id}
                    type="button"
                    onClick={() => setSelectedRegId(reg.id)}
                    className={`w-full rounded-2xl border p-3 text-left transition ${
                      active
                        ? 'border-gold bg-gold/15 text-white shadow'
                        : isAbsent
                        ? 'border-white/5 bg-surface-secondary/35 text-silver/55'
                        : 'border-white/8 bg-surface-secondary/65 text-silver hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="text-gold">{reg.referenceId}</span>
                      {evRec?.submitted ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-950 px-2 py-0.5 text-emerald-300">
                          <CheckCircle2 className="h-3 w-3" /> {evRec.totalScore}/{evRec.maxPossibleScore}
                        </span>
                      ) : evRec ? (
                        <span className="rounded-full bg-amber-950 px-2 py-0.5 font-sans text-amber-300">
                          {t.draft}
                        </span>
                      ) : isAbsent ? (
                        <span className="font-sans text-rose-300/80">{t.absent}</span>
                      ) : (
                        <span className="font-sans text-silver/55">{t.pending}</span>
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

          {activeReg && (
            <div className="festive-card space-y-5 rounded-3xl p-5 sm:p-6 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-gold">
                    <span>{activeReg.referenceId}</span>
                    {activeReg.attendanceStatus === 'present' && (
                      <span className="rounded-full bg-emerald-950 px-2 py-0.5 font-sans text-[10px] text-emerald-300">
                        {t.present}
                      </span>
                    )}
                    {activeReg.attendanceStatus === 'absent' && (
                      <span className="rounded-full bg-rose-950 px-2 py-0.5 font-sans text-[10px] text-rose-300">
                        {t.markedAbsent}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1 font-display text-xl font-bold text-white sm:text-2xl">
                    {activeReg.teamName || activeReg.participantName}
                  </h3>
                  {activeReg.teamName && (
                    <p className="text-xs text-silver/70">
                      {t.lead}: {activeReg.participantName}
                    </p>
                  )}
                  <p className="mt-1 text-xs leading-snug text-gold-soft/85">
                    {formatEventName(activeEvent, language)}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="rounded-2xl border border-gold/40 bg-emerald-950/70 px-4 py-2 text-right">
                    <div className="text-[10px] uppercase tracking-wider text-gold-soft">
                      {t.totalScore}
                    </div>
                    <div className="tabular-nums font-mono text-xl font-bold text-white">
                      {liveTotal.totalScore}{' '}
                      <span className="text-xs text-silver/60">/ {liveTotal.maxPossibleScore}</span>
                    </div>
                  </div>
                  {existingEval && (
                    <span className="hidden items-center gap-1 rounded-full border border-white/15 bg-surface-secondary px-3 py-1.5 text-[10px] font-semibold sm:inline-flex">
                      {existingEval.syncStatus === 'server-confirmed' ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <CloudOff className="h-3.5 w-3.5 text-amber-400" />
                      )}
                      {existingEval.syncStatus === 'server-confirmed' ? t.syncedBadge : t.localBadge}
                    </span>
                  )}
                </div>
              </div>

              {existingEval?.locked && (
                <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/35 bg-emerald-950/55 p-3.5 text-xs leading-relaxed text-emerald-200">
                  <Lock className="h-4 w-4 shrink-0" />
                  {t.lockedNotice}
                </div>
              )}

              <div className="space-y-3">
                {activeEvent.criteria.map((c) => {
                  const val = scores[c.id] ?? 0;
                  const half = Math.round((c.maxMarks / 2) * 2) / 2;
                  const desc = formatCriterionDescription(c, language);
                  return (
                    <div
                      key={c.id}
                      className="rounded-2xl border border-white/10 bg-surface-secondary/75 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-sm font-semibold leading-snug text-white">
                            {formatCriterionLabel(c, language)}
                            {c.weight !== 1 && (
                              <span className="ml-1.5 text-xs font-normal text-gold">(x{c.weight})</span>
                            )}
                          </div>
                          {desc && (
                            <p className="mt-0.5 text-[11px] leading-relaxed text-silver/65">{desc}</p>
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
                            className="tabular-nums w-16 rounded-xl border border-gold/35 bg-background px-2 py-1.5 text-center font-mono text-sm font-bold text-gold"
                          />
                          <span className="font-mono text-xs text-silver/65">/ {c.maxMarks}</span>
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
                        className="mt-3 w-full"
                      />

                      {!existingEval?.locked && (
                        <div className="mt-2 flex gap-1.5">
                          {[0, half, c.maxMarks].map((preset) => (
                            <button
                              key={preset}
                              type="button"
                              onClick={() => setScores({ ...scores, [c.id]: preset })}
                              className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-0.5 font-mono text-[10px] text-silver hover:border-gold/40 hover:text-gold"
                            >
                              {preset}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs font-medium text-silver/80">{t.remarksLabel}</label>
                <textarea
                  rows={2}
                  disabled={existingEval?.locked}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder={t.remarksPlaceholder}
                  className="mt-1.5 w-full rounded-xl border border-white/15 bg-surface-secondary px-3.5 py-2.5 text-sm text-white placeholder:text-silver/40"
                />
              </div>

              {!existingEval?.locked && (
                <div className="flex flex-wrap items-center justify-end gap-3 border-t border-white/10 pt-4">
                  <button
                    type="button"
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
                    <Save className="h-4 w-4" /> {t.saveDraft}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!confirmSubmit) {
                        setConfirmSubmit(true);
                        return;
                      }
                      setConfirmSubmit(false);
                      void saveJudgeEvaluation({
                        eventId: activeEvent.id,
                        registrationId: activeReg.id,
                        scores,
                        remarks,
                        submit: true,
                      });
                    }}
                    className={`flex items-center gap-2 rounded-xl px-6 py-2.5 text-xs font-bold text-white shadow-lg transition ${
                      confirmSubmit
                        ? 'bg-amber-600 hover:bg-amber-500'
                        : 'bg-gradient-to-r from-emerald-600 to-emerald-500 hover:brightness-110'
                    }`}
                  >
                    <Send className="h-4 w-4" />
                    {confirmSubmit ? t.confirmSubmit : t.submitFinal}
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