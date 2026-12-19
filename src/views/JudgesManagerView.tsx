import { useState } from 'react';
import { Copy, KeyRound, Plus, UserCheck } from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { usePlatform } from '../context/PlatformContext';

export function JudgesManagerView() {
  const { judges, events, updateJudgeProfile, showToast } = usePlatform();
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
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
    const cleanPassword = newPassword.trim();
    if (!cleanName || !cleanEmail || !cleanPassword) return;

    setAdding(true);
    try {
      const nextSlotNumber = allJudges.length + 1;
      const nowIso = new Date().toISOString();
      const newJudge: (typeof judges)[number] = {
        id: `judge_${nextSlotNumber}` as (typeof judges)[number]['id'],
        name: cleanName,
        email: cleanEmail,
        password: cleanPassword,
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
          password: cleanPassword,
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
      setNewPassword('');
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

  const copyCredentials = (name: string, email: string, password?: string) => {
    const text = `Christmas 2026 Judge Login\nName: ${name}\nEmail: ${email}\nPassword: ${password || '(not set)'}`;
    navigator.clipboard.writeText(text);
    showToast(`Copied login details for ${name}`, 'success');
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
        <div className="min-w-[180px] flex-1">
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
        <div className="min-w-[200px] flex-1">
          <label className="block text-xs text-silver/80">Judge Email</label>
          <input
            type="email"
            required
            placeholder="judge@gmail.com"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
          />
        </div>
        <div className="min-w-[160px] flex-1">
          <label className="block text-xs text-silver/80">Judge Password</label>
          <input
            type="text"
            required
            placeholder="e.g. XMAS2026"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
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
              <div className="flex items-center gap-2">
                <span className="text-xs text-emerald-400">{j.assignedEventIds.length} Assigned</span>
                <button
                  type="button"
                  onClick={() => copyCredentials(j.name, j.email, j.password)}
                  title="Copy Judge Email & Password"
                  className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-silver hover:bg-white/10 hover:text-white"
                >
                  <Copy className="h-3 w-3" /> Copy
                </button>
              </div>
            </div>

            <input
              type="text"
              value={j.name}
              placeholder="Judge Name"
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
              placeholder="Judge Email"
              onChange={(e) => {
                const updated = { ...j, email: e.target.value, updatedAtIso: new Date().toISOString() };
                updateJudgeProfile(updated);
                setLocalAddedJudges((prev) => prev.map((item) => (item.id === j.id ? updated : item)));
              }}
              className="mt-2 w-full rounded-lg border border-white/15 bg-surface-secondary px-2.5 py-1.5 text-xs text-silver"
            />
            <div className="relative mt-2">
              <KeyRound className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-gold/70" />
              <input
                type="text"
                value={j.password || ''}
                placeholder="Set Judge Password"
                onChange={(e) => {
                  const updated = { ...j, password: e.target.value, updatedAtIso: new Date().toISOString() };
                  updateJudgeProfile(updated);
                  setLocalAddedJudges((prev) => prev.map((item) => (item.id === j.id ? updated : item)));
                }}
                className="w-full rounded-lg border border-white/15 bg-surface-secondary py-1.5 pl-8 pr-2.5 text-xs text-gold placeholder:text-silver/40"
              />
            </div>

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