import { useEffect, useState } from 'react';
import { Copy, KeyRound, Plus, Save, UserCheck } from 'lucide-react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import { usePlatform } from '../context/PlatformContext';
import type { EventRecord, JudgeProfile } from '../types/christmas';

function JudgeCard({
  judge,
  events,
  onSaveProfile,
  onToggleEvent,
  onCopy,
}: {
  judge: JudgeProfile;
  events: EventRecord[];
  onSaveProfile: (updated: JudgeProfile) => void;
  onToggleEvent: (judge: JudgeProfile, eventId: string) => void;
  onCopy: (name: string, email: string, password?: string) => void;
}) {
  const [name, setName] = useState(judge.name);
  const [email, setEmail] = useState(judge.email);
  const [password, setPassword] = useState(judge.password || '');

  useEffect(() => {
    setName(judge.name);
    setEmail(judge.email);
    setPassword(judge.password || '');
  }, [judge.updatedAtIso, judge.name, judge.email, judge.password]);

  const isDirty =
    name.trim() !== judge.name ||
    email.trim().toLowerCase() !== judge.email.toLowerCase() ||
    password.trim() !== (judge.password || '');

  const handleSave = () => {
    onSaveProfile({
      ...judge,
      name: name.trim() || judge.name,
      email: email.trim().toLowerCase() || judge.email,
      password: password.trim(),
      updatedAtIso: new Date().toISOString(),
    });
  };

  return (
    <div className="festive-card rounded-2xl p-5">
      <div className="flex items-center justify-between">
        <span className="font-mono text-xs font-bold uppercase text-gold">SLOT {judge.id}</span>
        <div className="flex items-center gap-2">
          <span className="text-xs text-emerald-400">{judge.assignedEventIds.length} Assigned</span>
          <button
            type="button"
            onClick={() => onCopy(name, email, password)}
            title="Copy Judge Email & Password"
            className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-silver hover:bg-white/10 hover:text-white"
          >
            <Copy className="h-3 w-3" /> Copy
          </button>
        </div>
      </div>

      <input
        type="text"
        value={name}
        placeholder="Judge Name"
        onChange={(e) => setName(e.target.value)}
        className="mt-2 w-full rounded-lg border border-white/15 bg-surface-secondary px-2.5 py-1.5 text-sm font-semibold text-white"
      />
      <input
        type="email"
        value={email}
        placeholder="Judge Email"
        onChange={(e) => setEmail(e.target.value)}
        className="mt-2 w-full rounded-lg border border-white/15 bg-surface-secondary px-2.5 py-1.5 text-xs text-silver"
      />
      <div className="relative mt-2">
        <KeyRound className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-gold/70" />
        <input
          type="text"
          value={password}
          placeholder="Set Judge Password"
          onChange={(e) => setPassword(e.target.value)}
          className="w-full rounded-lg border border-white/15 bg-surface-secondary py-1.5 pl-8 pr-2.5 text-xs text-gold placeholder:text-silver/40"
        />
      </div>

      <button
        type="button"
        onClick={handleSave}
        disabled={!isDirty}
        className={`mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
          isDirty
            ? 'bg-emerald-600 text-white hover:bg-emerald-500'
            : 'border border-white/10 bg-surface-secondary/50 text-silver/40'
        }`}
      >
        <Save className="h-3.5 w-3.5" /> {isDirty ? 'Save Login Details' : 'Saved'}
      </button>

      <div className="mt-4 max-h-64 space-y-1.5 overflow-y-auto pr-1">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
          Assign Official Events
        </div>
        {events.map((ev) => {
          const checked = judge.assignedEventIds.includes(ev.id);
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
                onChange={() => onToggleEvent(judge, ev.id)}
              />
              <span className="truncate">
                #{String(ev.eventNumber).padStart(2, '0')} {ev.name}
              </span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function JudgesManagerView() {
  const { judges, events, updateJudgeProfile, showToast } = usePlatform();
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [adding, setAdding] = useState(false);

  const handleAddJudge = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim();
    const cleanEmail = newEmail.trim().toLowerCase();
    const cleanPassword = newPassword.trim();
    if (!cleanName || !cleanEmail || !cleanPassword) return;

    setAdding(true);
    try {
      const nextSlotNumber = judges.length + 1;
      const nowIso = new Date().toISOString();
      const newJudge: JudgeProfile = {
        id: `judge_${nextSlotNumber}` as JudgeProfile['id'],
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
      setNewName('');
      setNewEmail('');
      setNewPassword('');
    } finally {
      setAdding(false);
    }
  };

  const toggleEventAssignment = (judge: JudgeProfile, eventId: string) => {
    const exists = judge.assignedEventIds.includes(eventId);
    const nextIds = exists
      ? judge.assignedEventIds.filter((id) => id !== eventId)
      : [...judge.assignedEventIds, eventId];

    updateJudgeProfile({
      ...judge,
      assignedEventIds: nextIds,
      updatedAtIso: new Date().toISOString(),
    });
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
            {judges.length} Independent Judge Accounts &amp; Event Assignments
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
        {judges.map((j) => (
          <JudgeCard
            key={j.id}
            judge={j}
            events={events}
            onSaveProfile={updateJudgeProfile}
            onToggleEvent={toggleEventAssignment}
            onCopy={copyCredentials}
          />
        ))}
      </div>
    </div>
  );
}