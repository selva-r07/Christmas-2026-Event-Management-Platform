import { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Calendar,
  ChevronDown,
  ChevronUp,
  Lock,
  Plus,
  Save,
  Search,
  Trash2,
  Unlock,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import type { EventLifecycleStatus, EventRecord, ScoringCriterion } from '../types/christmas';

type FilterMode = 'all' | 'reg_open' | 'reg_blocked' | 'active' | 'individual' | 'team';

function EventConfigCard({
  event,
  regCount,
  globalRegBlocked,
  onSave,
}: {
  event: EventRecord;
  regCount: number;
  globalRegBlocked: boolean;
  onSave: (updated: EventRecord) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [name, setName] = useState(event.name);
  const [description, setDescription] = useState(event.description);
  const [participationType, setParticipationType] = useState(event.participationType);
  const [maxTeamSize, setMaxTeamSize] = useState(event.maxTeamSize);
  const [capacityText, setCapacityText] = useState(event.capacity === null ? '' : String(event.capacity));
  const [eligibilityNote, setEligibilityNote] = useState(event.eligibilityNote);
  const [tieBreakRule, setTieBreakRule] = useState(event.tieBreakRule);
  const [criteria, setCriteria] = useState<ScoringCriterion[]>(event.criteria);

  useEffect(() => {
    setName(event.name);
    setDescription(event.description);
    setParticipationType(event.participationType);
    setMaxTeamSize(event.maxTeamSize);
    setCapacityText(event.capacity === null ? '' : String(event.capacity));
    setEligibilityNote(event.eligibilityNote);
    setTieBreakRule(event.tieBreakRule);
    setCriteria(event.criteria);
  }, [event.id, event.updatedAtIso]);

  const toggleEventRegistration = () => {
    onSave({
      ...event,
      registrationOpen: !event.registrationOpen,
      updatedAtIso: new Date().toISOString(),
    });
  };

  const changeLifecycle = (nextStatus: EventLifecycleStatus) => {
    onSave({
      ...event,
      status: nextStatus,
      updatedAtIso: new Date().toISOString(),
    });
  };

  const addCriterion = () => {
    setCriteria((prev) => [
      ...prev,
      {
        id: `crit_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        label: `Criterion ${prev.length + 1}`,
        maxMarks: 25,
        weight: 1,
      },
    ]);
  };

  const saveDetails = () => {
    const parsedCap = capacityText.trim() === '' ? null : Math.max(1, Number(capacityText) || 1);
    const criteriaChanged = JSON.stringify(criteria) !== JSON.stringify(event.criteria);
    onSave({
      ...event,
      name: name.trim() || event.name,
      description: description.trim(),
      isOfficialNameConfirmed: true,
      participationType,
      maxTeamSize: participationType === 'team' ? Math.max(2, Number(maxTeamSize) || 2) : 1,
      capacity: parsedCap,
      eligibilityNote: eligibilityNote.trim(),
      tieBreakRule,
      criteria,
      criteriaConfigVersion: criteriaChanged
        ? event.criteriaConfigVersion + 1
        : event.criteriaConfigVersion,
      updatedAtIso: new Date().toISOString(),
    });
  };

  return (
    <div className="festive-card rounded-3xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-[200px] flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-gold">
              EVENT #{String(event.eventNumber).padStart(2, '0')}
            </span>
            <span className="rounded-full border border-white/12 bg-white/5 px-2 py-0.5 text-[10px] font-semibold uppercase text-silver/80">
              {event.participationType}
            </span>
            <span className="font-mono text-[11px] text-emerald-300">
              {regCount}
              {event.capacity !== null ? ` / ${event.capacity}` : ''} registered
            </span>
          </div>
          <h3 className="mt-1.5 text-base font-bold text-white">{event.name}</h3>
        </div>

        {/* Two Independent Controls: Individual Reg Block vs Event Lifecycle */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleEventRegistration}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
              event.registrationOpen
                ? 'border-emerald-500/45 bg-emerald-950/75 text-emerald-200 hover:bg-emerald-900/70'
                : 'border-rose-500/45 bg-rose-950/75 text-rose-200 hover:bg-rose-900/70'
            }`}
          >
            {event.registrationOpen ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
            Reg: {event.registrationOpen ? (globalRegBlocked ? 'Open (Global Hold)' : 'OPEN') : 'BLOCKED'}
          </button>

          <select
            value={event.status}
            onChange={(e) => changeLifecycle(e.target.value as EventLifecycleStatus)}
            className="rounded-xl border border-gold/25 bg-surface-secondary px-3 py-2 text-xs font-semibold uppercase text-gold-soft"
            title="Event Stage Status (independent of registration)"
          >
            <option value="not_started">Not Started</option>
            <option value="active">Active (Running)</option>
            <option value="paused">Paused</option>
            <option value="stopped">Stopped</option>
          </select>

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-silver hover:text-white"
          >
            Edit {expanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 space-y-4 border-t border-white/10 pt-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="block text-[11px] text-silver/75">Official Event Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-silver/75">Eligibility Note</label>
              <input
                type="text"
                value={eligibilityNote}
                onChange={(e) => setEligibilityNote(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-silver/75">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-xs text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="block text-[11px] text-silver/75">Mode</label>
              <select
                value={participationType}
                onChange={(e) => setParticipationType(e.target.value as 'individual' | 'team')}
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-2.5 py-2 text-xs text-white"
              >
                <option value="individual">Individual</option>
                <option value="team">Team</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-silver/75">Max Team Size</label>
              <input
                type="number"
                min={1}
                disabled={participationType === 'individual'}
                value={participationType === 'individual' ? 1 : maxTeamSize}
                onChange={(e) => setMaxTeamSize(Number(e.target.value) || 1)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-2.5 py-2 text-xs text-white disabled:opacity-45"
              />
            </div>
            <div>
              <label className="block text-[11px] text-silver/75">Capacity (blank = ∞)</label>
              <input
                type="number"
                min={1}
                value={capacityText}
                onChange={(e) => setCapacityText(e.target.value)}
                placeholder="Unlimited"
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-2.5 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-silver/75">Tie-Break Rule</label>
              <select
                value={tieBreakRule}
                onChange={(e) =>
                  setTieBreakRule(
                    e.target.value as EventRecord['tieBreakRule']
                  )
                }
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-2.5 py-2 text-xs text-white"
              >
                <option value="pending_confirmation">Pending</option>
                <option value="highest_primary_criterion">Highest Primary</option>
                <option value="shared_rank">Shared Rank</option>
              </select>
            </div>
          </div>

          <div className="space-y-2 rounded-2xl border border-white/10 bg-[#05130f]/75 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gold-soft">
                Scoring Criteria (v{event.criteriaConfigVersion})
              </span>
              <button
                type="button"
                onClick={addCriterion}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-950/60 px-2.5 py-1 text-[11px] font-semibold text-emerald-300"
              >
                <Plus className="h-3 w-3" /> Add Criterion
              </button>
            </div>
            {criteria.map((c, idx) => (
              <div key={c.id} className="grid grid-cols-12 items-center gap-2">
                <input
                  type="text"
                  value={c.label}
                  onChange={(e) =>
                    setCriteria((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                    )
                  }
                  className="col-span-6 rounded-lg border border-white/12 bg-surface-secondary px-2.5 py-1.5 text-xs text-white"
                />
                <input
                  type="number"
                  min={1}
                  value={c.maxMarks}
                  onChange={(e) =>
                    setCriteria((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, maxMarks: Math.max(1, Number(e.target.value) || 1) } : item
                      )
                    )
                  }
                  title="Max Marks"
                  className="col-span-2 rounded-lg border border-white/12 bg-surface-secondary px-2 py-1.5 text-center font-mono text-xs text-gold"
                />
                <input
                  type="number"
                  min={0.1}
                  step={0.1}
                  value={c.weight}
                  onChange={(e) =>
                    setCriteria((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, weight: Math.max(0.1, Number(e.target.value) || 1) } : item
                      )
                    )
                  }
                  title="Weight"
                  className="col-span-3 rounded-lg border border-white/12 bg-surface-secondary px-2 py-1.5 text-center font-mono text-xs text-emerald-300"
                />
                <button
                  type="button"
                  onClick={() => setCriteria((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 flex justify-center rounded-lg border border-white/10 p-1.5 text-rose-300 hover:bg-rose-950/60"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={saveDetails}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-5 py-2.5 text-xs font-bold text-white shadow hover:brightness-110"
            >
              <Save className="h-4 w-4" /> Save Event Changes
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function EventsManagerView() {
  const { events, registrations, systemControls, updateEvent, toggleFunctionStop } = usePlatform();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [blockReason, setBlockReason] = useState('All event registrations are closed.');

  const globalRegBlocked = systemControls.stoppedFunctions.registrations;

  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => a.eventNumber - b.eventNumber),
    [events]
  );

  const regCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of registrations) {
      if (r.status === 'rejected') continue;
      map.set(r.eventId, (map.get(r.eventId) || 0) + 1);
    }
    return map;
  }, [registrations]);

  const openRegCount = useMemo(
    () => sortedEvents.filter((e) => e.registrationOpen).length,
    [sortedEvents]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedEvents.filter((ev) => {
      if (filter === 'reg_open' && !ev.registrationOpen) return false;
      if (filter === 'reg_blocked' && ev.registrationOpen) return false;
      if (filter === 'active' && ev.status !== 'active') return false;
      if (filter === 'individual' && ev.participationType !== 'individual') return false;
      if (filter === 'team' && ev.participationType !== 'team') return false;
      if (!q) return true;
      return ev.name.toLowerCase().includes(q) || String(ev.eventNumber).includes(q);
    });
  }, [sortedEvents, search, filter]);

  return (
    <div className="space-y-6">
      {/* Global Registration Control (Separate from Individual Event Controls) */}
      <div
        className={`festive-card rounded-3xl p-5 ${
          globalRegBlocked
            ? 'border border-rose-500/50 bg-rose-950/35'
            : 'festive-gold-border'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  globalRegBlocked ? 'bg-rose-400' : 'animate-pulse bg-emerald-400'
                }`}
              />
              <span className={globalRegBlocked ? 'text-rose-200' : 'text-emerald-300'}>
                Complete Registration Block: {globalRegBlocked ? 'ACTIVE (ALL CLOSED)' : 'OFF (OPEN PER EVENT)'}
              </span>
            </div>
            <p className="mt-1 text-xs text-silver/80">
              Use the global switch to close <strong>all 23 events</strong> at once. Use the{' '}
              <strong>Reg: OPEN / BLOCKED</strong> button on each event card below to block one event while it runs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!globalRegBlocked && (
              <input
                type="text"
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="Reason shown to participants"
                className="w-60 rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-xs text-white"
              />
            )}
            <button
              type="button"
              onClick={() =>
                toggleFunctionStop(
                  'registrations',
                  !globalRegBlocked,
                  globalRegBlocked ? 'Reopened all registrations' : blockReason.trim() || 'Closed by Admin'
                )
              }
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold text-white shadow transition ${
                globalRegBlocked
                  ? 'bg-emerald-600 hover:bg-emerald-500'
                  : 'bg-rose-600 hover:bg-rose-500'
              }`}
            >
              {globalRegBlocked ? <Unlock className="h-4 w-4" /> : <Ban className="h-4 w-4" />}
              {globalRegBlocked ? 'Reopen All Registrations' : 'Block All Registrations'}
            </button>
          </div>
        </div>
      </div>

      {/* Header & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-gold">
          <Calendar className="h-5 w-5" />
          <h2 className="font-display text-lg font-bold">
            23 Events ({openRegCount} Reg Open · {sortedEvents.length - openRegCount} Reg Blocked)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-silver/50" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search event..."
              className="w-44 rounded-xl border border-white/12 bg-surface-secondary py-2 pl-8 pr-3 text-xs text-white"
            />
          </div>
          {(
            [
              ['all', 'All'],
              ['reg_open', 'Reg Open'],
              ['reg_blocked', 'Reg Blocked'],
              ['active', 'Running'],
              ['individual', 'Solo'],
              ['team', 'Team'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                filter === id
                  ? 'bg-gold text-[#04100c]'
                  : 'border border-white/10 bg-surface-secondary/75 text-silver/75 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3.5">
        {filtered.map((ev) => (
          <EventConfigCard
            key={ev.id}
            event={ev}
            regCount={regCounts.get(ev.id) || 0}
            globalRegBlocked={globalRegBlocked}
            onSave={updateEvent}
          />
        ))}
      </div>
    </div>
  );
}