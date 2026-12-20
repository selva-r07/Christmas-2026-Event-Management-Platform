import { useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, CloudOff, Megaphone, Users } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { clearTestData } from '../utils/resetTestData';

export function AdminDashboardView() {
  const { events, registrations, judges, evaluations, auditLogs, systemControls, addAnnouncement } =
    usePlatform();

  const [annTitle, setAnnTitle] = useState('');
  const [annMsg, setAnnMsg] = useState('');

  const [confirmText, setConfirmText] = useState('');
  const [resetOpts, setResetOpts] = useState({
    clearRegistrations: true,
    clearScores: true,
    clearEvents: false,
    clearIndexedDB: true,
  });

  const approvedRegs = registrations.filter((r) => r.status === 'approved').length;
  const pendingRegs = registrations.filter((r) => r.status === 'pending').length;
  const syncedEvals = evaluations.filter((e) => e.syncStatus === 'server-confirmed').length;
  const unsyncedEvals = evaluations.filter(
    (e) => e.syncStatus === 'local-only' || e.syncStatus === 'sync-pending' || e.syncStatus === 'sync-failed'
  ).length;

  const handlePostAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMsg.trim()) return;
    addAnnouncement(annTitle, annMsg);
    setAnnTitle('');
    setAnnMsg('');
  };

  const handleReset = async () => {
    if (confirmText !== 'CLEAR DATA') return;
    await clearTestData(resetOpts);
    setConfirmText('');
    alert('Selected test data cleared successfully.');
  };

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="festive-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-silver/75">
            <span>Total Registrations</span>
            <Users className="h-4 w-4 text-gold" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">{registrations.length}</div>
          <div className="mt-1 text-xs text-emerald-400">
            {approvedRegs} Approved · {pendingRegs} Pending
          </div>
        </div>

        <div className="festive-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-silver/75">
            <span>Active Events</span>
            <Activity className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">
            {events.filter((e) => e.status === 'active').length} / {events.length}
          </div>
          <div className="mt-1 text-xs text-text-secondary">
            {events.filter((e) => e.isOfficialNameConfirmed).length} Official names confirmed
          </div>
        </div>

        <div className="festive-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-silver/75">
            <span>Server-Confirmed Scores</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white">{syncedEvals}</div>
          <div className="mt-1 text-xs text-emerald-400">Independent judge records</div>
        </div>

        <div className="festive-card rounded-2xl p-5">
          <div className="flex items-center justify-between text-xs text-silver/75">
            <span>Unsynced / Local Drafts</span>
            <CloudOff className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-300">{unsyncedEvals}</div>
          <div className="mt-1 text-xs text-amber-200/80">
            {systemControls.fullPlatformPause ? 'Platform Paused' : 'Live Sync Active'}
          </div>
        </div>
      </div>

      {/* Judge Attendance & Progress */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="festive-card rounded-2xl p-6">
          <h3 className="font-display text-base font-bold text-gold">
            {judges.length} Independent Judges — Live Status
          </h3>
          <div className="mt-4 space-y-3">
            {judges.map((j) => {
              const jEvals = evaluations.filter((e) => e.judgeId === j.id);
              const presentCount = Object.values(j.attendanceByEvent).filter((s) => s === 'present').length;
              return (
                <div key={j.id} className="rounded-xl bg-surface-secondary/70 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-white">{j.name}</div>
                      <div className="text-xs text-text-secondary">{j.email}</div>
                    </div>
                    <span className="rounded-full bg-emerald-950 px-2.5 py-1 font-mono text-xs text-emerald-300">
                      {j.assignedEventIds.length} Events Assigned
                    </span>
                  </div>
                  <div className="mt-2 flex gap-4 text-xs text-silver/80">
                    <span>Present Marked: <strong>{presentCount}</strong></span>
                    <span>Evaluations: <strong>{jEvals.length}</strong></span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Post Public Announcement */}
        <div className="festive-card rounded-2xl p-6">
          <div className="flex items-center gap-2 text-gold">
            <Megaphone className="h-5 w-5" />
            <h3 className="font-display text-base font-bold">Broadcast Public Announcement</h3>
          </div>
          <form onSubmit={handlePostAnnouncement} className="mt-4 space-y-3">
            <input
              type="text"
              required
              placeholder="Announcement title"
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
            />
            <textarea
              required
              rows={3}
              placeholder="Message for public portal & projector screen..."
              value={annMsg}
              onChange={(e) => setAnnMsg(e.target.value)}
              className="w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-gold px-4 py-2 text-xs font-bold text-background hover:bg-gold-soft"
            >
              Publish Announcement
            </button>
          </form>

          <div className="mt-5 border-t border-white/10 pt-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-silver">
              <AlertTriangle className="h-3.5 w-3.5 text-gold" /> Recent Audited Activity
            </div>
            <div className="mt-2 space-y-1.5 text-xs text-text-secondary">
              {auditLogs.slice(0, 4).map((l) => (
                <div key={l.id} className="flex justify-between gap-2">
                  <span className="truncate">
                    <strong className="text-silver">{l.action}</strong> ({l.target})
                  </span>
                  <span className="shrink-0 font-mono text-[10px]">
                    {new Date(l.timestampIso).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Danger Zone: Clear Test Data */}
      <div className="border border-red-500/40 bg-red-950/20 rounded-xl p-4 space-y-3 mt-6">
        <h3 className="text-red-400 font-semibold">Danger Zone: Clear Test Data</h3>
        <div className="space-y-1 text-sm">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={resetOpts.clearRegistrations}
              onChange={(e) => setResetOpts({ ...resetOpts, clearRegistrations: e.target.checked })}
            />
            Clear all Registrations / Participants
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={resetOpts.clearScores}
              onChange={(e) => setResetOpts({ ...resetOpts, clearScores: e.target.checked })}
            />
            Clear all Judge Scores
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={resetOpts.clearEvents}
              onChange={(e) => setResetOpts({ ...resetOpts, clearEvents: e.target.checked })}
            />
            Clear all Events (Uncheck to keep all {events.length} events)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={resetOpts.clearIndexedDB}
              onChange={(e) => setResetOpts({ ...resetOpts, clearIndexedDB: e.target.checked })}
            />
            Clear Local Offline Cache (IndexedDB)
          </label>
        </div>
        <input
          type="text"
          placeholder='Type "CLEAR DATA" to confirm'
          value={confirmText}
          onChange={(e) => setConfirmText(e.target.value)}
          className="w-full rounded bg-slate-900 border border-red-500/40 px-3 py-2 text-sm text-white"
        />
        <button
          disabled={confirmText !== 'CLEAR DATA'}
          onClick={handleReset}
          className="px-4 py-2 rounded bg-red-600 disabled:opacity-40 text-white text-sm font-medium"
        >
          Permanently Clear Selected Test Data
        </button>
      </div>
    </div>
  );
}