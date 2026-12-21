import { useEffect, useMemo, useState } from 'react';
import {
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Plus,
  Save,
  Search,
  Trash2,
  UserCheck,
  Wand2,
} from 'lucide-react';
import { getJudgeUserId, usePlatform } from '../context/PlatformContext';
import type { EventRecord, JudgeProfile } from '../types/christmas';

function makeRandomPassword(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = 'XM26-';
  for (let i = 0; i < 6; i += 1) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function JudgeCard({
  judge,
  events,
  onSaveProfile,
  onToggleEvent,
  onRevokeSessions,
  onDelete,
  onCopy,
}: {
  judge: JudgeProfile;
  events: EventRecord[];
  onSaveProfile: (updated: JudgeProfile) => void;
  onToggleEvent: (judge: JudgeProfile, eventId: string) => void;
  onRevokeSessions: (judgeId: string) => void;
  onDelete: (judgeId: string) => void;
  onCopy: (name: string, userId: string, password?: string) => void;
}) {
  const [name, setName] = useState(judge.name);
  const [userId, setUserId] = useState(getJudgeUserId(judge));
  const [email, setEmail] = useState(judge.email);
  const [password, setPassword] = useState(judge.password || '');
  const [showPass, setShowPass] = useState(false);
  const [evSearch, setEvSearch] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    setName(judge.name);
    setUserId(getJudgeUserId(judge));
    setEmail(judge.email);
    setPassword(judge.password || '');
  }, [judge.updatedAtIso, judge.name, judge.userId, judge.id, judge.email, judge.password]);

  useEffect(() => {
    if (!confirmDelete) return;
    const timer = setTimeout(() => setConfirmDelete(false), 4000);
    return () => clearTimeout(timer);
  }, [confirmDelete]);

  const isDirty =
    name.trim() !== judge.name ||
    userId.trim().toUpperCase() !== getJudgeUserId(judge) ||
    email.trim().toLowerCase() !== judge.email.toLowerCase() ||
    password.trim() !== (judge.password || '');

  const filteredEvents = useMemo(() => {
    const q = evSearch.trim().toLowerCase();
    if (!q) return events;
    return events.filter(
      (ev) => ev.name.toLowerCase().includes(q) || String(ev.eventNumber).includes(q)
    );
  }, [events, evSearch]);

  const handleSave = () => {
    onSaveProfile({
      ...judge,
      name: name.trim() || judge.name,
      userId: userId.trim().toUpperCase() || getJudgeUserId(judge),
      email: email.trim().toLowerCase() || `${userId.trim().toLowerCase()}@christmas2026.local`,
      password: password.trim(),
      updatedAtIso: new Date().toISOString(),
    });
  };

  const toggleActive = () => {
    onSaveProfile({
      ...judge,
      active: !judge.active,
      sessionVersion: (judge.sessionVersion ?? 1) + (judge.active ? 1 : 0),
      updatedAtIso: new Date().toISOString(),
    });
  };

  return (
    <div className={`festive-card rounded-3xl p-5 ${judge.active === false ? 'opacity-70' : ''}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="rounded-lg border border-gold/30 bg-gold/10 px-2 py-0.5 font-mono text-[11px] font-bold uppercase text-gold">
            {getJudgeUserId(judge)}
          </span>
          <span className="text-[11px] text-emerald-300">
            {judge.assignedEventIds.length} Event{judge.assignedEventIds.length === 1 ? '' : 's'}
          </span>
        </div>
        <button
          type="button"
          onClick={() => onCopy(name, userId.trim().toUpperCase(), password)}
          className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-silver transition hover:border-gold/40 hover:text-white"
        >
          <Copy className="h-3 w-3" /> Copy Login
        </button>
      </div>

      <div className="mt-3 space-y-2">
        <input
          type="text"
          value={name}
          placeholder="Judge Full Name"
          onChange={(e) => setName(e.target.value)}
          className="w-full rounded-xl border border-white/12 bg-surface-secondary px-3 py-2 text-sm font-semibold text-white"
        />

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-silver/60">User ID</label>
            <input
              type="text"
              value={userId}
              placeholder="e.g. J1"
              onChange={(e) => setUserId(e.target.value.toUpperCase())}
              className="mt-0.5 w-full rounded-xl border border-white/12 bg-surface-secondary px-3 py-1.5 font-mono text-xs uppercase text-gold"
            />
          </div>
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-silver/60">Password</label>
            <div className="relative mt-0.5">
              <KeyRound className="pointer-events-none absolute left-2.5 top-2 h-3 w-3 text-gold/70" />
              <input
                type={showPass ? 'text' : 'password'}
                value={password}
                placeholder="Set password"
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-xl border border-white/12 bg-surface-secondary py-1.5 pl-7 pr-12 font-mono text-xs text-white"
              />
              <button
                type="button"
                onClick={() => setShowPass(!showPass)}
                className="absolute right-6 top-1.5 text-silver/65 hover:text-white"
                title="Show/Hide Password"
              >
                {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPassword(makeRandomPassword());
                  setShowPass(true);
                }}
                className="absolute right-1.5 top-1.5 text-gold/80 hover:text-gold"
                title="Generate Password"
              >
                <Wand2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        <input
          type="email"
          value={email}
          placeholder="Optional contact email"
          onChange={(e) => setEmail(e.target.value)}
          className="w-full rounded-xl border border-white/10 bg-surface-secondary/70 px-3 py-1.5 text-xs text-silver/85"
        />
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={!isDirty}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
            isDirty
              ? 'bg-emerald-600 text-white hover:bg-emerald-500'
              : 'border border-white/10 bg-surface-secondary/50 text-silver/45'
          }`}
        >
          <Save className="h-3.5 w-3.5" /> {isDirty ? 'Save Details' : 'Saved'}
        </button>

        <button
          type="button"
          onClick={toggleActive}
          className={`rounded-xl border px-3 py-2 text-[11px] font-semibold transition ${
            judge.active === false
              ? 'border-emerald-500/40 bg-emerald-950/60 text-emerald-300'
              : 'border-rose-500/35 bg-rose-950/40 text-rose-300 hover:bg-rose-950/70'
          }`}
        >
          {judge.active === false ? 'Reactivate' : 'Suspend'}
        </button>

        <button
          type="button"
          onClick={() => onRevokeSessions(judge.id)}
          title="Force sign-out on all old phones/devices"
          className="rounded-xl border border-white/12 bg-white/5 px-2.5 py-2 text-silver transition hover:border-amber-400/50 hover:text-amber-300"
        >
          <LogOut className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => {
            if (!confirmDelete) {
              setConfirmDelete(true);
              return;
            }
            setConfirmDelete(false);
            onDelete(judge.id);
          }}
          title={confirmDelete ? 'Click again to permanently delete judge' : 'Delete judge'}
          className={`flex items-center gap-1 rounded-xl border px-2.5 py-2 text-[11px] font-semibold transition ${
            confirmDelete
              ? 'border-rose-400 bg-rose-600 text-white hover:bg-rose-500'
              : 'border-white/12 bg-white/5 text-silver hover:border-rose-500/50 hover:text-rose-300'
          }`}
        >
          <Trash2 className="h-3.5 w-3.5" />
          {confirmDelete && <span>Delete?</span>}
        </button>
      </div>

      <div className="mt-4 border-t border-white/10 pt-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-text-secondary">
            Assigned Events
          </span>
          <div className="relative w-32">
            <Search className="pointer-events-none absolute left-2 top-1.5 h-3 w-3 text-silver/45" />
            <input
              type="text"
              value={evSearch}
              onChange={(e) => setEvSearch(e.target.value)}
              placeholder="Filter..."
              className="w-full rounded-lg border border-white/10 bg-surface-secondary py-1 pl-6 pr-2 text-[11px] text-white"
            />
          </div>
        </div>

        <div className="mt-2 max-h-56 space-y-1 overflow-y-auto pr-1">
          {filteredEvents.map((ev) => {
            const checked = judge.assignedEventIds.includes(ev.id);
            return (
              <label
                key={ev.id}
                className={`flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs transition ${
                  checked
                    ? 'border border-emerald-500/30 bg-emerald-950/60 text-emerald-200'
                    : 'bg-surface-secondary/40 text-silver/75 hover:bg-surface-secondary/80'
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
    </div>
  );
}

export function JudgesManagerView() {
  const { judges, events, updateJudgeProfile, deleteJudge, revokeJudgeSessions, showToast } =
    usePlatform();

  const [newName, setNewName] = useState('');
  const [newUserId, setNewUserId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newEmail, setNewEmail] = useState('');

  const suggestedUserId = useMemo(() => {
    const taken = new Set(judges.map((j) => getJudgeUserId(j).toUpperCase()));
    let n = 1;
    while (taken.has(`J${n}`)) n += 1;
    return `J${n}`;
  }, [judges]);

  const activeCount = useMemo(() => judges.filter((j) => j.active !== false).length, [judges]);

  const handleAddJudge = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim();
    const cleanUserId = (newUserId.trim() || suggestedUserId).toUpperCase();
    const cleanPassword = newPassword.trim();
    if (!cleanName || !cleanUserId || !cleanPassword) {
      showToast('Enter Judge Name, User ID, and Password.', 'warning');
      return;
    }

    const dup = judges.some((j) => getJudgeUserId(j).toUpperCase() === cleanUserId);
    if (dup) {
      showToast(`User ID "${cleanUserId}" is already taken.`, 'warning');
      return;
    }

    const uniqueId = `j_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`;
    const newJudge: JudgeProfile = {
      id: uniqueId,
      userId: cleanUserId,
      name: cleanName,
      email: newEmail.trim().toLowerCase() || `${cleanUserId.toLowerCase()}@christmas2026.local`,
      password: cleanPassword,
      sessionVersion: 1,
      assignedEventIds: [],
      attendanceByEvent: {},
      active: true,
      updatedAtIso: new Date().toISOString(),
    };

    updateJudgeProfile(newJudge);
    setNewName('');
    setNewUserId('');
    setNewPassword('');
    setNewEmail('');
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

  const copyCredentials = (name: string, userId: string, password?: string) => {
    const siteUrl = typeof window !== 'undefined' ? window.location.origin : '';
    const text = [
      `Christmas 2026 — Judge Login`,
      `Name: ${name}`,
      `User ID: ${userId}`,
      `Password: ${password || '(not set)'}`,
      siteUrl ? `Portal: ${siteUrl}` : '',
      `Note: Works on any phone/browser if you need to switch devices.`,
    ]
      .filter(Boolean)
      .join('\n');
    void navigator.clipboard?.writeText(text);
    showToast(`Copied login card for ${name} (${userId})`, 'success');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 text-gold">
          <UserCheck className="h-5 w-5" />
          <h2 className="font-display text-lg font-bold">
            Judge Credentials &amp; Event Assignments
          </h2>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-full border border-emerald-500/30 bg-emerald-950/70 px-3 py-1 font-semibold text-emerald-300">
            {activeCount} Active
          </span>
          <span className="rounded-full border border-gold/30 bg-gold/10 px-3 py-1 font-semibold text-gold-soft">
            {judges.length} Total
          </span>
        </div>
      </div>

      {/* Create New Judge (User ID + Password only) */}
      <form
        onSubmit={handleAddJudge}
        className="festive-card festive-gold-border grid gap-3 rounded-3xl p-5 sm:grid-cols-2 lg:grid-cols-12"
      >
        <div className="lg:col-span-3">
          <label className="block text-[11px] font-medium text-silver/80">Judge Name</label>
          <input
            type="text"
            required
            placeholder="e.g. Prof. John Doe"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
          />
        </div>
        <div className="lg:col-span-2">
          <label className="block text-[11px] font-medium text-silver/80">User ID</label>
          <input
            type="text"
            placeholder={suggestedUserId}
            value={newUserId}
            onChange={(e) => setNewUserId(e.target.value.toUpperCase())}
            className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 font-mono text-sm uppercase text-gold"
          />
        </div>
        <div className="lg:col-span-3">
          <label className="block text-[11px] font-medium text-silver/80">Password</label>
          <div className="relative mt-1">
            <input
              type="text"
              required
              placeholder="e.g. XM26-7K9P"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-surface-secondary py-2 pl-3 pr-9 font-mono text-sm text-white"
            />
            <button
              type="button"
              onClick={() => setNewPassword(makeRandomPassword())}
              title="Generate strong password"
              className="absolute right-2.5 top-2.5 text-gold/80 hover:text-gold"
            >
              <Wand2 className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="lg:col-span-2">
          <label className="block text-[11px] font-medium text-silver/65">Email (Optional)</label>
          <input
            type="email"
            placeholder="Optional"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/12 bg-surface-secondary px-3 py-2 text-sm text-silver"
          />
        </div>
        <div className="flex items-end lg:col-span-2">
          <button
            type="submit"
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-4 py-2.5 text-xs font-semibold text-white shadow transition hover:brightness-110"
          >
            <Plus className="h-4 w-4" /> Create Judge
          </button>
        </div>
      </form>

      {judges.length === 0 ? (
        <div className="festive-card rounded-2xl p-8 text-center text-sm text-text-secondary">
          No judges configured yet. Use the form above to add a judge.
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {judges.map((j) => (
            <JudgeCard
              key={j.id}
              judge={j}
              events={events}
              onSaveProfile={updateJudgeProfile}
              onToggleEvent={toggleEventAssignment}
              onRevokeSessions={revokeJudgeSessions}
              onDelete={(id) => void deleteJudge(id)}
              onCopy={copyCredentials}
            />
          ))}
        </div>
      )}
    </div>
  );
}