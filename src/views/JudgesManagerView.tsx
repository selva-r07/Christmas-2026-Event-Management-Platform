import { useState } from 'react';
import { Plus, UserCheck } from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { usePlatform } from '../context/PlatformContext';

export function JudgesManagerView() {
  const { judges, events, updateJudgeProfile } = usePlatform();
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [adding, setAdding] = useState(false);
  const [localAddedJudges, setLocalAddedJudges] = useState<typeof judges>([]);

  const allJudges = [
    ...judges,
    ...localAddedJudges.filter((lj) => !judges.some((j) => j.id === lj.id)),
  ];

  const handleAddJudge = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim();
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!cleanName || !cleanEmail) return;

    setAdding(true);
    try {
      const nextSlotNumber = allJudges.length + 1;
      const nowIso = new Date().toISOString();
      const newJudge: (typeof judges)[number] = {
        id: `judge_${nextSlotNumber}` as (typeof judges)[number]['id'],
        name: cleanName,
        email: cleanEmail,
        assignedEventIds: [],
        attendanceByEvent: {},
        active: true,
        updatedAtIso: nowIso,
      };

      if (db) {
        await setDoc(doc(db, 'users', cleanEmail), {
          id: newJudge.id,
          name: cleanName,
          email: cleanEmail,
          role: 'judge',
          assignedEventIds: [],
          active: true,
          updatedAtIso: nowIso,
          createdAt: Date.now(),
        });
      }

      updateJudgeProfile(newJudge);
      setLocalAddedJudges((prev) => [...prev, newJudge]);

      setNewName('');
      setNewEmail('');
    } finally {
      setAdding(false);
    }
  };

  const toggleEventAssignment = (judgeId: string, eventId: string) => {
    const judge = allJudges.find((j) => j.id === judgeId);
    if (!judge) return;
    const exists = judge.assignedEventIds.includes(eventId);
    const nextIds = exists
      ? judge.assignedEventIds.filter((id) => id !== eventId)
      : [...judge.assignedEventIds, eventId];

    const updated = {
      ...judge,
      assignedEventIds: nextIds,
      updatedAtIso: new Date().toISOString(),
    };
    updateJudgeProfile(updated);
    setLocalAddedJudges((prev) => prev.map((j) => (j.id === judgeId ? updated : j)));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-gold">
          <UserCheck className="h-5 w-5" />
          <h2 className="font-display text-lg font-bold">
            {allJudges.length} Independent Judge Accounts &amp; Event Assignments
          </h2>
        </div>
      </div>

      {/* Add New Judge Form */}
      <form
        onSubmit={handleAddJudge}
        className="festive-card flex flex-wrap items-end gap-3 rounded-2xl p-4"
      >
        <div className="min-w-[200px] flex-1">
          <label className="block text-xs text-silver/80">New Judge Name</label>
          <input
            type="text"
            required
            placeholder="e.g. Prof. John Doe"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
          />
        </div>
        <div className="min-w-[220px] flex-1">
          <label className="block text-xs text-silver/80">Judge Google Email</label>
          <input
            type="email"
            required
            placeholder="judge@gmail.com"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
          />
        </div>
        <button
          type="submit"
          disabled={adding}
          className="flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> {adding ? 'Adding...' : 'Add Judge'}
        </button>
      </form>

      <div className="grid gap-6 lg:grid-cols-3">
        {allJudges.map((j) => (
          <div key={j.id} className="festive-card rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold uppercase text-gold">SLOT {j.id}</span>
              <span className="text-xs text-emerald-400">{j.assignedEventIds.length} Assigned</span>
            </div>
            <input
              type="text"
              value={j.name}
              onChange={(e) => {
                const updated = { ...j, name: e.target.value, updatedAtIso: new Date().toISOString() };
                updateJudgeProfile(updated);
                setLocalAddedJudges((prev) => prev.map((item) => (item.id === j.id ? updated : item)));
              }}
              className="mt-2 w-full rounded-lg border border-white/15 bg-surface-secondary px-2.5 py-1.5 text-sm font-semibold text-white"
            />
            <input
              type="email"
              value={j.email}
              onChange={(e) => {
                const updated = { ...j, email: e.target.value, updatedAtIso: new Date().toISOString() };
                updateJudgeProfile(updated);
                setLocalAddedJudges((prev) => prev.map((item) => (item.id === j.id ? updated : item)));
              }}
              className="mt-2 w-full rounded-lg border border-white/15 bg-surface-secondary px-2.5 py-1.5 text-xs text-silver"
            />

            <div className="mt-4 max-h-64 space-y-1.5 overflow-y-auto pr-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
                Assign Official Events
              </div>
              {events.map((ev) => {
                const checked = j.assignedEventIds.includes(ev.id);
                return (
                  <label
                    key={ev.id}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs ${
                      checked ? 'bg-emerald-950/60 text-emerald-200' : 'bg-surface-secondary/40 text-silver/75'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleEventAssignment(j.id, ev.id)}
                    />
                    <span className="truncate">
                      #{String(ev.eventNumber).padStart(2, '0')} {ev.name}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}