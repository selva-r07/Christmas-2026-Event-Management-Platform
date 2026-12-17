import { useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import type {
  EventLifecycleStatus,
  EventRecord,
  EventRound,
  GenderCategory,
  ParticipationType,
} from '../types/christmas';

type EventEditorRecord = EventRecord & {
  genderCategory?: GenderCategory;
  hasPrelims?: boolean;
  activeRound?: EventRound;
};

export function EventsManagerView() {
  const { events, updateEvent } = usePlatform();
  const typedEvents = events as EventEditorRecord[];
  const [selectedId, setSelectedId] = useState(typedEvents[0]?.id || 'evt_01');
  const current = typedEvents.find((e) => e.id === selectedId) || typedEvents[0];
  const [draft, setDraft] = useState<EventEditorRecord>(current);

  const selectEvent = (ev: EventEditorRecord) => {
    setSelectedId(ev.id);
    setDraft(ev);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateEvent({
      ...draft,
      genderCategory: draft.genderCategory ?? 'open',
      hasPrelims: Boolean(draft.hasPrelims),
      activeRound: draft.hasPrelims ? (draft.activeRound ?? 'prelims') : 'finals',
      criteriaConfigVersion: draft.criteriaConfigVersion + 1,
    } as EventRecord);
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* 23 Events List */}
      <div className="festive-card max-h-[75vh] overflow-y-auto rounded-2xl p-4 lg:col-span-4">
        <h3 className="font-display text-sm font-bold text-gold">23 Official Events</h3>
        <div className="mt-3 space-y-1.5">
          {typedEvents.map((ev) => (
            <button
              key={ev.id}
              onClick={() => selectEvent(ev)}
              className={`w-full rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                ev.id === draft.id
                  ? 'border-gold bg-gold/15 text-white'
                  : 'border-white/5 bg-surface-secondary/60 text-silver/80 hover:border-white/20'
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[10px] text-gold">
                <span>EVENT #{String(ev.eventNumber).padStart(2, '0')}</span>
                <span className="uppercase">{ev.status.replace('_', ' ')}</span>
              </div>
              <div className="mt-0.5 truncate font-semibold">{ev.name}</div>
              <div className="mt-1 flex flex-wrap gap-1.5 font-mono text-[10px]">
                <span className="rounded bg-white/10 px-1.5 py-0.5 uppercase text-silver">
                  {ev.genderCategory === 'boys'
                    ? 'Boys Only'
                    : ev.genderCategory === 'girls'
                    ? 'Girls Only'
                    : 'Open'}
                </span>
                {ev.hasPrelims && (
                  <span className="rounded bg-emerald-950 px-1.5 py-0.5 uppercase text-emerald-300">
                    {ev.activeRound || 'prelims'}
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Event Editor + Scoring Criteria */}
      <form onSubmit={handleSave} className="festive-card space-y-5 rounded-2xl p-6 lg:col-span-8">
        <div className="flex items-center justify-between">
          <div>
            <span className="font-mono text-xs text-gold">
              EVENT #{String(draft.eventNumber).padStart(2, '0')} · CONFIG v{draft.criteriaConfigVersion}
            </span>
            <h2 className="font-display text-xl font-bold text-white">Event &amp; Scoring Configuration</h2>
          </div>
          <button
            type="submit"
            className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            <Save className="h-4 w-4" /> Save Changes
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs text-silver/80">Official Event Name (from Christmas Games poster)</label>
            <input
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value, isOfficialNameConfirmed: true })}
              className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs text-silver/80">Official Description</label>
            <textarea
              rows={2}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs text-silver/80">Participation Type</label>
            <select
              value={draft.participationType}
              onChange={(e) => setDraft({ ...draft, participationType: e.target.value as ParticipationType })}
              className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
            >
              <option value="individual">Individual</option>
              <option value="team">Team</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-silver/80">Gender Category</label>
            <select
              value={draft.genderCategory ?? 'open'}
              onChange={(e) => setDraft({ ...draft, genderCategory: e.target.value as GenderCategory })}
              className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
            >
              <option value="open">Open / Mixed</option>
              <option value="boys">Boys Only</option>
              <option value="girls">Girls Only</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-silver/80">Event Status</label>
            <select
              value={draft.status}
              onChange={(e) => setDraft({ ...draft, status: e.target.value as EventLifecycleStatus })}
              className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
            >
              <option value="not_started">Not Started</option>
              <option value="active">Active / Running</option>
              <option value="paused">Paused</option>
              <option value="stopped">Stopped</option>
            </select>
          </div>

          {draft.hasPrelims && (
            <div>
              <label className="block text-xs text-silver/80">Active Round</label>
              <select
                value={draft.activeRound ?? 'prelims'}
                onChange={(e) => setDraft({ ...draft, activeRound: e.target.value as EventRound })}
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
              >
                <option value="prelims">Prelims</option>
                <option value="finals">Finals</option>
              </select>
            </div>
          )}

          <label className="flex items-center gap-2 text-xs text-silver sm:col-span-2">
            <input
              type="checkbox"
              checked={Boolean(draft.hasPrelims)}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  hasPrelims: e.target.checked,
                  activeRound: e.target.checked ? 'prelims' : 'finals',
                })
              }
            />
            This event has Prelims &amp; Finals rounds
          </label>

          <label className="flex items-center gap-2 text-xs text-silver sm:col-span-2">
            <input
              type="checkbox"
              checked={draft.registrationOpen}
              onChange={(e) => setDraft({ ...draft, registrationOpen: e.target.checked })}
            />
            Registration Open for Participants
          </label>
        </div>

        {/* Event-Specific Scoring Criteria */}
        <div className="border-t border-white/10 pt-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-gold">Event-Specific Scoring Criteria</h3>
            <button
              type="button"
              onClick={() =>
                setDraft({
                  ...draft,
                  criteria: [
                    ...draft.criteria,
                    { id: `crit_${Date.now()}`, label: 'New Criterion', maxMarks: 20, weight: 1 },
                  ],
                })
              }
              className="flex items-center gap-1 rounded-lg border border-gold/30 px-2.5 py-1 text-xs text-gold-soft"
            >
              <Plus className="h-3.5 w-3.5" /> Add Criterion
            </button>
          </div>

          <div className="mt-3 space-y-2.5">
            {draft.criteria.map((c, idx) => (
              <div key={c.id} className="grid grid-cols-12 items-center gap-2 rounded-xl bg-surface-secondary/70 p-2.5">
                <input
                  type="text"
                  value={c.label}
                  onChange={(e) => {
                    const copy = [...draft.criteria];
                    copy[idx] = { ...c, label: e.target.value };
                    setDraft({ ...draft, criteria: copy });
                  }}
                  className="col-span-6 rounded-lg border border-white/10 bg-background px-2.5 py-1.5 text-xs text-white"
                />
                <input
                  type="number"
                  min={1}
                  max={1000}
                  value={c.maxMarks}
                  onChange={(e) => {
                    const copy = [...draft.criteria];
                    copy[idx] = { ...c, maxMarks: Number(e.target.value) || 10 };
                    setDraft({ ...draft, criteria: copy });
                  }}
                  title="Max Marks"
                  className="col-span-2 rounded-lg border border-white/10 bg-background px-2.5 py-1.5 text-xs text-white"
                />
                <input
                  type="number"
                  step="0.1"
                  min={0.1}
                  value={c.weight}
                  onChange={(e) => {
                    const copy = [...draft.criteria];
                    copy[idx] = { ...c, weight: Number(e.target.value) || 1 };
                    setDraft({ ...draft, criteria: copy });
                  }}
                  title="Weight"
                  className="col-span-2 rounded-lg border border-white/10 bg-background px-2.5 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  onClick={() =>
                    setDraft({ ...draft, criteria: draft.criteria.filter((item) => item.id !== c.id) })
                  }
                  className="col-span-2 flex justify-center text-red-400 hover:text-red-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      </form>
    </div>
  );
}