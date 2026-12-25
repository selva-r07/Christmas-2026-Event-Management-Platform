import { useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Calendar,
  ChevronDown,
  ChevronUp,
  Database,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import { BulkEventImportCard } from '../components/BulkEventImportCard';
import { usePlatform } from '../context/PlatformContext';
import type {
  EventLifecycleStatus,
  EventRecord,
  GenderCategory,
  ParticipationType,
  ScoringCriterion,
} from '../types/christmas';
import { eventMatchesSearch, formatEventName } from '../utils/i18n';

type FilterMode = 'all' | 'reg_open' | 'reg_blocked' | 'active' | 'individual' | 'team' | 'boys' | 'girls';

function getGenderBadge(cat?: GenderCategory) {
  if (cat === 'boys') {
    return {
      text: 'Boys / Men Only',
      cls: 'border-sky-500/35 bg-sky-950/70 text-sky-300',
    };
  }
  if (cat === 'girls') {
    return {
      text: 'Girls / Women Only',
      cls: 'border-pink-500/35 bg-pink-950/70 text-pink-300',
    };
  }
  return {
    text: 'All / Open',
    cls: 'border-white/15 bg-white/5 text-silver/80',
  };
}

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
  const { language } = usePlatform();
  const [expanded, setExpanded] = useState(false);
  const [name, setName] = useState(event.name);
  const [nameTa, setNameTa] = useState(event.nameTa || '');
  const [description, setDescription] = useState(event.description);
  const [descriptionTa, setDescriptionTa] = useState(event.descriptionTa || '');
  const [participationType, setParticipationType] = useState(event.participationType);
  const [genderCategory, setGenderCategory] = useState<GenderCategory>(
    event.genderCategory || 'open'
  );
  const [maxTeamSize, setMaxTeamSize] = useState(event.maxTeamSize);
  const [capacityText, setCapacityText] = useState(
    event.capacity === null ? '' : String(event.capacity)
  );
  const [eligibilityNote, setEligibilityNote] = useState(event.eligibilityNote);
  const [eligibilityNoteTa, setEligibilityNoteTa] = useState(event.eligibilityNoteTa || '');
  const [tieBreakRule, setTieBreakRule] = useState(event.tieBreakRule);
  const [criteria, setCriteria] = useState<ScoringCriterion[]>(event.criteria);

  useEffect(() => {
    setName(event.name);
    setNameTa(event.nameTa || '');
    setDescription(event.description);
    setDescriptionTa(event.descriptionTa || '');
    setParticipationType(event.participationType);
    setGenderCategory(event.genderCategory || 'open');
    setMaxTeamSize(event.maxTeamSize);
    setCapacityText(event.capacity === null ? '' : String(event.capacity));
    setEligibilityNote(event.eligibilityNote);
    setEligibilityNoteTa(event.eligibilityNoteTa || '');
    setTieBreakRule(event.tieBreakRule);
    setCriteria(event.criteria);
  }, [event.id, event.updatedAtIso, event.genderCategory]);

  const badge = getGenderBadge(event.genderCategory);

  const toggleEventRegistration = () => {
    onSave({
      ...event,
      registrationOpen: !event.registrationOpen,
      updatedAtIso: new Date().toISOString(),
    });
  };

  const changeGender = (nextGender: GenderCategory) => {
    setGenderCategory(nextGender);
    onSave({
      ...event,
      genderCategory: nextGender,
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
        labelTa: '',
        maxMarks: 25,
        weight: 1,
        description: '',
        descriptionTa: '',
      },
    ]);
  };

  const saveDetails = () => {
    const parsedCap =
      capacityText.trim() === '' ? null : Math.max(1, Number(capacityText) || 1);
    const criteriaChanged = JSON.stringify(criteria) !== JSON.stringify(event.criteria);
    onSave({
      ...event,
      name: name.trim() || event.name,
      nameTa: nameTa.trim() || undefined,
      description: description.trim(),
      descriptionTa: descriptionTa.trim() || undefined,
      isOfficialNameConfirmed: true,
      participationType,
      genderCategory,
      maxTeamSize: participationType === 'team' ? Math.max(2, Number(maxTeamSize) || 2) : 1,
      capacity: parsedCap,
      eligibilityNote: eligibilityNote.trim(),
      eligibilityNoteTa: eligibilityNoteTa.trim() || undefined,
      tieBreakRule,
      criteria: criteria.map((c) => ({
        ...c,
        label: c.label.trim() || 'Criterion',
        labelTa: c.labelTa?.trim() || undefined,
        description: c.description?.trim() || undefined,
        descriptionTa: c.descriptionTa?.trim() || undefined,
      })),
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
            <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${badge.cls}`}>
              {badge.text}
            </span>
            <span className="font-mono text-[11px] text-emerald-300">
              {regCount}
              {event.capacity !== null ? ` / ${event.capacity}` : ''} registered
            </span>
            {event.nameTa && (
              <span className="rounded-full border border-gold/25 bg-gold/10 px-2 py-0.5 text-[10px] font-semibold text-gold-soft">
                தமிழ் Ready
              </span>
            )}
          </div>
          <h3 className="mt-1.5 text-base font-bold leading-snug text-white">
            {formatEventName(event, language)}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={event.genderCategory || 'open'}
            onChange={(e) => changeGender(e.target.value as GenderCategory)}
            className="rounded-xl border border-sky-500/30 bg-surface-secondary px-2.5 py-2 text-xs font-semibold text-white"
            title="Gender Restriction (blocks mismatched registrations)"
          >
            <option value="open">All / Open</option>
            <option value="boys">Boys / Men Only</option>
            <option value="girls">Girls / Women Only</option>
          </select>

          <button
            type="button"
            onClick={toggleEventRegistration}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
              event.registrationOpen
                ? 'border-emerald-500/45 bg-emerald-950/75 text-emerald-200 hover:bg-emerald-900/70'
                : 'border-rose-500/45 bg-rose-950/75 text-rose-200 hover:bg-rose-900/70'
            }`}
          >
            {event.registrationOpen ? (
              <Unlock className="h-3.5 w-3.5" />
            ) : (
              <Lock className="h-3.5 w-3.5" />
            )}
            Reg:{' '}
            {event.registrationOpen
              ? globalRegBlocked
                ? 'Open (Global Hold)'
                : 'OPEN'
              : 'BLOCKED'}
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
            Edit{' '}
            {expanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 space-y-4 border-t border-white/10 pt-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="block text-[11px] text-silver/75">
                Official Event Name (English)
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-gold-soft/90">
                Event Name in Tamil (தமிழ் பெயர்)
              </label>
              <input
                type="text"
                value={nameTa}
                onChange={(e) => setNameTa(e.target.value)}
                placeholder="எ.கா. தனிப்பாடல் போட்டி"
                className="mt-1 w-full rounded-xl border border-gold/25 bg-surface-secondary px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="block text-[11px] text-silver/75">Description (English)</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-gold-soft/90">
                Description in Tamil (விளக்கம்)
              </label>
              <textarea
                rows={2}
                value={descriptionTa}
                onChange={(e) => setDescriptionTa(e.target.value)}
                placeholder="போட்டி பற்றிய சிறு விளக்கம்..."
                className="mt-1 w-full rounded-xl border border-gold/25 bg-surface-secondary px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="block text-[11px] text-silver/75">
                Eligibility Note (English)
              </label>
              <input
                type="text"
                value={eligibilityNote}
                onChange={(e) => setEligibilityNote(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-gold-soft/90">
                Eligibility Note in Tamil (தகுதி)
              </label>
              <input
                type="text"
                value={eligibilityNoteTa}
                onChange={(e) => setEligibilityNoteTa(e.target.value)}
                placeholder="எ.கா. அனைவருக்கும் அனுமதி"
                className="mt-1 w-full rounded-xl border border-gold/25 bg-surface-secondary px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <label className="block text-[11px] text-silver/75">Mode</label>
              <select
                value={participationType}
                onChange={(e) => setParticipationType(e.target.value as ParticipationType)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-2.5 py-2 text-xs text-white"
              >
                <option value="individual">Individual</option>
                <option value="team">Team</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-sky-300">Gender Rule</label>
              <select
                value={genderCategory}
                onChange={(e) => setGenderCategory(e.target.value as GenderCategory)}
                className="mt-1 w-full rounded-xl border border-sky-500/35 bg-surface-secondary px-2.5 py-2 text-xs text-white"
              >
                <option value="open">All / Open</option>
                <option value="boys">Boys / Men Only</option>
                <option value="girls">Girls / Women Only</option>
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
                  setTieBreakRule(e.target.value as EventRecord['tieBreakRule'])
                }
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-2.5 py-2 text-xs text-white"
              >
                <option value="pending_confirmation">Pending</option>
                <option value="highest_primary_criterion">Highest Primary</option>
                <option value="shared_rank">Shared Rank</option>
              </select>
            </div>
          </div>

          <div className="space-y-2.5 rounded-2xl border border-white/10 bg-[#05130f]/75 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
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
              <div
                key={c.id}
                className="space-y-2 rounded-xl border border-white/8 bg-surface-secondary/50 p-2.5"
              >
                <div className="grid grid-cols-12 items-center gap-2">
                  <input
                    type="text"
                    value={c.label}
                    placeholder="Criterion label (English)"
                    onChange={(e) =>
                      setCriteria((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, label: e.target.value } : item
                        )
                      )
                    }
                    className="col-span-12 rounded-lg border border-white/12 bg-surface-secondary px-2.5 py-1.5 text-xs text-white sm:col-span-5"
                  />
                  <input
                    type="text"
                    value={c.labelTa || ''}
                    placeholder="தமிழ் பெயர் (எ.கா. குரல் வளம்)"
                    onChange={(e) =>
                      setCriteria((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, labelTa: e.target.value } : item
                        )
                      )
                    }
                    className="col-span-10 rounded-lg border border-gold/25 bg-surface-secondary px-2.5 py-1.5 text-xs text-white sm:col-span-6"
                  />
                  <button
                    type="button"
                    onClick={() => setCriteria((prev) => prev.filter((_, i) => i !== idx))}
                    aria-label="Remove criterion"
                    className="col-span-2 flex justify-center rounded-lg border border-white/10 p-1.5 text-rose-300 hover:bg-rose-950/60 sm:col-span-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-12 items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    value={c.maxMarks}
                    onChange={(e) =>
                      setCriteria((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, maxMarks: Math.max(1, Number(e.target.value) || 1) }
                            : item
                        )
                      )
                    }
                    title="Max Marks"
                    placeholder="Max"
                    className="col-span-6 rounded-lg border border-white/12 bg-surface-secondary px-2 py-1.5 text-center font-mono text-xs text-gold sm:col-span-2"
                  />
                  <input
                    type="number"
                    min={0.1}
                    step={0.1}
                    value={c.weight}
                    onChange={(e) =>
                      setCriteria((prev) =>
                        prev.map((item, i) =>
                          i === idx
                            ? { ...item, weight: Math.max(0.1, Number(e.target.value) || 1) }
                            : item
                        )
                      )
                    }
                    title="Weight"
                    placeholder="Weight"
                    className="col-span-6 rounded-lg border border-white/12 bg-surface-secondary px-2 py-1.5 text-center font-mono text-xs text-emerald-300 sm:col-span-2"
                  />
                  <input
                    type="text"
                    value={c.description || ''}
                    placeholder="Description EN (optional)"
                    onChange={(e) =>
                      setCriteria((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, description: e.target.value } : item
                        )
                      )
                    }
                    className="col-span-12 rounded-lg border border-white/10 bg-surface-secondary px-2.5 py-1.5 text-xs text-silver sm:col-span-4"
                  />
                  <input
                    type="text"
                    value={c.descriptionTa || ''}
                    placeholder="விளக்கம் தமிழ் (விருப்பமானது)"
                    onChange={(e) =>
                      setCriteria((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, descriptionTa: e.target.value } : item
                        )
                      )
                    }
                    className="col-span-12 rounded-lg border border-gold/20 bg-surface-secondary px-2.5 py-1.5 text-xs text-silver sm:col-span-4"
                  />
                </div>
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
  const {
    events,
    registrations,
    systemControls,
    addEvent,
    updateEvent,
    syncEventsToCloud,
    loadOfficialPosterEvents,
    toggleFunctionStop,
  } = usePlatform();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [blockReason, setBlockReason] = useState('All event registrations are closed.');
  const [syncingAll, setSyncingAll] = useState(false);
  const [loadingPoster, setLoadingPoster] = useState(false);

  const [showAddForm, setShowAddForm] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [newName, setNewName] = useState('');
  const [newNameTa, setNewNameTa] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newDescTa, setNewDescTa] = useState('');
  const [newMode, setNewMode] = useState<ParticipationType>('individual');
  const [newGender, setNewGender] = useState<GenderCategory>('open');
  const [newMaxTeamSize, setNewMaxTeamSize] = useState(4);
  const [newCapacity, setNewCapacity] = useState('');
  const [newEligibility, setNewEligibility] = useState('');
  const [newRegOpen, setNewRegOpen] = useState(true);

  const globalRegBlocked = systemControls.stoppedFunctions.registrations;

  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => a.eventNumber - b.eventNumber),
    [events]
  );

  const nextEventNum = useMemo(
    () => sortedEvents.reduce((max, e) => Math.max(max, e.eventNumber), 0) + 1,
    [sortedEvents]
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
    return sortedEvents.filter((ev) => {
      const gender = ev.genderCategory || 'open';
      if (filter === 'reg_open' && !ev.registrationOpen) return false;
      if (filter === 'reg_blocked' && ev.registrationOpen) return false;
      if (filter === 'active' && ev.status !== 'active') return false;
      if (filter === 'individual' && ev.participationType !== 'individual') return false;
      if (filter === 'team' && ev.participationType !== 'team') return false;
      if (filter === 'boys' && gender !== 'boys') return false;
      if (filter === 'girls' && gender !== 'girls') return false;
      return eventMatchesSearch(ev, search);
    });
  }, [sortedEvents, search, filter]);

  const handleSyncAll = async () => {
    setSyncingAll(true);
    try {
      await syncEventsToCloud();
    } finally {
      setSyncingAll(false);
    }
  };

  const handleLoadPoster = async () => {
    setLoadingPoster(true);
    try {
      await loadOfficialPosterEvents();
    } finally {
      setLoadingPoster(false);
    }
  };

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedCap =
      newCapacity.trim() === '' ? null : Math.max(1, Number(newCapacity) || 1);

    const created = addEvent({
      name: newName,
      nameTa: newNameTa,
      description: newDesc,
      descriptionTa: newDescTa,
      participationType: newMode,
      genderCategory: newGender,
      maxTeamSize: newMode === 'team' ? Math.max(2, Number(newMaxTeamSize) || 2) : 1,
      capacity: parsedCap,
      eligibilityNote: newEligibility,
      registrationOpen: newRegOpen,
    });

    if (!created) return;

    setNewName('');
    setNewNameTa('');
    setNewDesc('');
    setNewDescTa('');
    setNewMode('individual');
    setNewGender('open');
    setNewMaxTeamSize(4);
    setNewCapacity('');
    setNewEligibility('');
    setNewRegOpen(true);
    setShowAddForm(false);
  };

  return (
    <div className="space-y-6">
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
                Complete Registration Block:{' '}
                {globalRegBlocked ? 'ACTIVE (ALL CLOSED)' : 'OFF (OPEN PER EVENT)'}
              </span>
            </div>
            <p className="mt-1 text-xs text-silver/80">
              Close <strong>all events</strong> globally or lock registration and{' '}
              <strong>gender rules</strong> (Boys Only / Girls Only / Open) on each event card.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!globalRegBlocked && (
              <input
                type="text"
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                placeholder="Reason shown to participants"
                className="w-56 rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-xs text-white"
              />
            )}
            <button
              type="button"
              onClick={() =>
                toggleFunctionStop(
                  'registrations',
                  !globalRegBlocked,
                  globalRegBlocked
                    ? 'Reopened all registrations'
                    : blockReason.trim() || 'Closed by Admin'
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

            <button
              type="button"
              onClick={() => {
                const next = !showAddForm;
                setShowAddForm(next);
                if (next) setShowBulkImport(false);
              }}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-4 py-2.5 text-xs font-bold text-white shadow transition hover:brightness-110"
            >
              {showAddForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {showAddForm ? 'Cancel' : 'Add Event'}
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !showBulkImport;
                setShowBulkImport(next);
                if (next) setShowAddForm(false);
              }}
              className="flex items-center gap-1.5 rounded-xl border border-gold/40 bg-gold/15 px-4 py-2.5 text-xs font-bold text-gold-soft transition hover:bg-gold/25"
            >
              {showBulkImport ? <X className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
              {showBulkImport ? 'Close Import' : 'Bulk Import (JSON / CSV)'}
            </button>

            <button
              type="button"
              disabled={loadingPoster}
              onClick={() => void handleLoadPoster()}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-950/70 px-4 py-2.5 text-xs font-bold text-emerald-200 transition hover:bg-emerald-900/70 disabled:opacity-55"
            >
              {loadingPoster ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {loadingPoster ? 'Loading...' : 'Load 23 Poster Events (EN + தமிழ்)'}
            </button>

            <button
              type="button"
              disabled={syncingAll}
              onClick={() => void handleSyncAll()}
              className="flex items-center gap-1.5 rounded-xl border border-gold/40 bg-gold/15 px-4 py-2.5 text-xs font-bold text-gold-soft transition hover:bg-gold/25 disabled:opacity-55"
            >
              {syncingAll ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Database className="h-4 w-4" />
              )}
              {syncingAll ? 'Syncing...' : `Sync ${sortedEvents.length} Events to Firestore`}
            </button>
          </div>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleCreateEvent}
          className="festive-card festive-gold-border festive-fade-up space-y-4 rounded-3xl p-5"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-gold">
              <Plus className="h-4 w-4" /> Add New Event (#{String(nextEventNum).padStart(2, '0')})
            </h3>
            <span className="text-[11px] text-silver/65">
              Saves live to Firestore events/
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="block text-[11px] text-silver/80">
                Event Name (English) *
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Musical Chair"
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-gold-soft/90">
                Event Name (Tamil - Optional)
              </label>
              <input
                type="text"
                value={newNameTa}
                onChange={(e) => setNewNameTa(e.target.value)}
                placeholder="எ.கா. இசை நாற்காலி"
                className="mt-1 w-full rounded-xl border border-gold/25 bg-surface-secondary px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="block text-[11px] text-silver/80">
                Description (English - Optional)
              </label>
              <input
                type="text"
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Short rules or category details"
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-gold-soft/90">
                Description (Tamil - Optional)
              </label>
              <input
                type="text"
                value={newDescTa}
                onChange={(e) => setNewDescTa(e.target.value)}
                placeholder="விதிமுறைகள் / பிரிவு"
                className="mt-1 w-full rounded-xl border border-gold/25 bg-surface-secondary px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div>
              <label className="block text-[11px] text-silver/80">Mode</label>
              <select
                value={newMode}
                onChange={(e) => setNewMode(e.target.value as ParticipationType)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-2.5 py-2 text-xs text-white"
              >
                <option value="individual">Individual (Solo)</option>
                <option value="team">Team</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-sky-300">Gender Rule *</label>
              <select
                value={newGender}
                onChange={(e) => setNewGender(e.target.value as GenderCategory)}
                className="mt-1 w-full rounded-xl border border-sky-500/35 bg-surface-secondary px-2.5 py-2 text-xs text-white"
              >
                <option value="open">All / Open</option>
                <option value="boys">Boys / Men Only</option>
                <option value="girls">Girls / Women Only</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-silver/80">Max Team Size</label>
              <input
                type="number"
                min={2}
                disabled={newMode === 'individual'}
                value={newMode === 'individual' ? 1 : newMaxTeamSize}
                onChange={(e) => setNewMaxTeamSize(Number(e.target.value) || 2)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-2.5 py-2 text-xs text-white disabled:opacity-45"
              />
            </div>
            <div>
              <label className="block text-[11px] text-silver/80">Capacity (blank = ∞)</label>
              <input
                type="number"
                min={1}
                value={newCapacity}
                onChange={(e) => setNewCapacity(e.target.value)}
                placeholder="Unlimited"
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-2.5 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block text-[11px] text-silver/80">Eligibility Note</label>
              <input
                type="text"
                value={newEligibility}
                onChange={(e) => setNewEligibility(e.target.value)}
                placeholder="e.g. Classes 1-5"
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-2.5 py-2 text-xs text-white"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-3">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-silver">
              <input
                type="checkbox"
                checked={newRegOpen}
                onChange={(e) => setNewRegOpen(e.target.checked)}
              />
              Open registration immediately
            </label>
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-6 py-2.5 text-xs font-bold text-white shadow hover:brightness-110"
            >
              <Save className="h-4 w-4" /> Create Event #{String(nextEventNum).padStart(2, '0')}
            </button>
          </div>
        </form>
      )}

      {showBulkImport && (
        <div className="festive-fade-up">
          <BulkEventImportCard />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-gold">
          <Calendar className="h-5 w-5" />
          <h2 className="font-display text-lg font-bold">
            {sortedEvents.length} Events ({openRegCount} Reg Open ·{' '}
            {sortedEvents.length - openRegCount} Reg Blocked)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-silver/50" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search EN / தமிழ்..."
              className="w-44 rounded-xl border border-white/12 bg-surface-secondary py-2 pl-8 pr-3 text-xs text-white"
            />
          </div>
          {(
            [
              ['all', 'All'],
              ['reg_open', 'Reg Open'],
              ['reg_blocked', 'Reg Blocked'],
              ['boys', 'Boys'],
              ['girls', 'Girls'],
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