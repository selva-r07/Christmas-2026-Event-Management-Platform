import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  CloudOff,
  Download,
  Megaphone,
  Trophy,
  Users,
} from 'lucide-react';
import { getJudgeUserId, usePlatform } from '../context/PlatformContext';
import {
  buildAllWinnersData,
  buildUniqueParticipantsData,
  exportAllWinners,
  exportUniqueParticipants,
} from '../utils/exportReports';
import { clearTestData } from '../utils/resetTestData';

export function AdminDashboardView() {
  const {
    events,
    registrations,
    results,
    judges,
    evaluations,
    auditLogs,
    systemControls,
    addAnnouncement,
    showToast,
  } = usePlatform();

  const [annTitle, setAnnTitle] = useState('');
  const [annMsg, setAnnMsg] = useState('');
  const [downloading, setDownloading] = useState<'winners' | 'participants' | null>(null);

  const [confirmText, setConfirmText] = useState('');
  const [clearing, setClearing] = useState(false);
  const [resetOpts, setResetOpts] = useState({
    clearRegistrations: true,
    clearScores: true,
    resetJudgeCheckIns: true,
    clearAnnouncements: true,
    clearEvents: false,
    clearJudges: false,
    clearAuditLogs: false,
    clearIndexedDB: true,
  });

  const validEventIds = useMemo(() => new Set(events.map((e) => e.id)), [events]);
  const activeRegIds = useMemo(
    () => new Set(registrations.filter((r) => r.status !== 'rejected').map((r) => r.id)),
    [registrations]
  );

  const winnersStats = useMemo(
    () => buildAllWinnersData(events, registrations, results),
    [events, registrations, results]
  );
  const uniqueStats = useMemo(
    () => buildUniqueParticipantsData(events, registrations, results),
    [events, registrations, results]
  );

  const approvedRegs = registrations.filter((r) => r.status === 'approved').length;
  const pendingRegs = registrations.filter((r) => r.status === 'pending').length;
  const removedRegs = registrations.filter((r) => r.status === 'rejected').length;

  const syncedEvals = evaluations.filter((e) => e.syncStatus === 'server-confirmed');
  const syncedActiveCount = syncedEvals.filter((e) => activeRegIds.has(e.registrationId)).length;
  const syncedOrphanCount = syncedEvals.length - syncedActiveCount;
  const unsyncedEvals = evaluations.filter(
    (e) =>
      e.syncStatus === 'local-only' ||
      e.syncStatus === 'sync-pending' ||
      e.syncStatus === 'sync-failed'
  ).length;

  const handleDownloadWinners = async () => {
    if (downloading) return;
    setDownloading('winners');
    try {
      const res = await exportAllWinners(events, registrations, results);
      showToast(
        `Downloaded all winners (${res.eventsWithWinners}/${res.eventCount} events) as .${res.format.toUpperCase()}.`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error ? `Winners download failed: ${err.message}` : 'Winners download failed.',
        'warning'
      );
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadParticipants = async () => {
    if (downloading) return;
    setDownloading('participants');
    try {
      const res = await exportUniqueParticipants(events, registrations, results);
      showToast(
        `Downloaded ${res.uniqueCount} unique participant(s) (from ${res.totalEntries} entries) as .${res.format.toUpperCase()}.`,
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Participants download failed: ${err.message}`
          : 'Participants download failed.',
        'warning'
      );
    } finally {
      setDownloading(null);
    }
  };

  const handlePostAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annMsg.trim()) return;
    addAnnouncement(annTitle, annMsg);
    setAnnTitle('');
    setAnnMsg('');
  };

  const handleReset = async () => {
    if (confirmText !== 'CLEAR DATA' || clearing) return;
    const anythingSelected = Object.values(resetOpts).some(Boolean);
    if (!anythingSelected) {
      showToast('Select at least one item to clear.', 'warning');
      return;
    }

    setClearing(true);
    try {
      const summary = await clearTestData(resetOpts);
      setConfirmText('');
      const parts: string[] = [];
      if (resetOpts.clearRegistrations) parts.push(`${summary.registrationsDeleted} reg(s)`);
      if (resetOpts.clearScores) {
        parts.push(`${summary.evaluationsDeleted + summary.legacyScoresDeleted} eval(s)`);
      }
      if (summary.manualResultsCleared > 0) {
        parts.push(`${summary.manualResultsCleared} direct winner override(s)`);
      }
      if (summary.judgeCheckInsReset > 0) {
        parts.push(`${summary.judgeCheckInsReset} judge check-in(s) reset`);
      }
      if (summary.judgesCleared) parts.push('all judges');
      if (summary.announcementsCleared) parts.push('announcements');
      if (resetOpts.clearAuditLogs) parts.push(`${summary.auditLogsDeleted} audit log(s)`);
      if (resetOpts.clearEvents) parts.push(`${summary.eventsDeleted} event(s)`);
      if (summary.indexedDbCleared) parts.push('offline cache');
      showToast(
        parts.length > 0 ? `Cleared: ${parts.join(', ')}.` : 'Selected test data cleared.',
        'success'
      );
    } catch (err) {
      showToast(
        err instanceof Error
          ? `Clear failed: ${err.message}. Confirm you are signed in with Google as Admin.`
          : 'Clear failed. Confirm you are signed in with Google as Admin.',
        'warning'
      );
    } finally {
      setClearing(false);
    }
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
          <div className="mt-2 font-mono text-2xl font-bold text-white">{activeRegIds.size}</div>
          <div className="mt-1 text-xs text-emerald-400">
            {approvedRegs} Approved · {pendingRegs} Pending
            {removedRegs > 0 && <span className="text-silver/60"> · {removedRegs} Removed</span>}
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
          <div className="mt-2 font-mono text-2xl font-bold text-white">{syncedEvals.length}</div>
          {syncedOrphanCount > 0 ? (
            <div className="mt-1 text-xs text-amber-300">
              {syncedActiveCount} active · {syncedOrphanCount} orphaned (deleted reg)
            </div>
          ) : (
            <div className="mt-1 text-xs text-emerald-400">Independent judge records</div>
          )}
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

      {/* Quick Report Downloads (All Events) */}
      <div className="festive-card festive-gold-border flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-gold">
            <Download className="h-4 w-4" /> Export All Events Reports
          </h3>
          <p className="mt-1 text-xs text-silver/80">
            <strong>{winnersStats.eventsWithWinners} / {winnersStats.byEvent.length}</strong> events have winners (all winners kept) ·{' '}
            <strong>{uniqueStats.rows.length}</strong> unique participants (deduplicated from {uniqueStats.totalRawEntries} entries)
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={downloading !== null || events.length === 0}
            onClick={() => void handleDownloadWinners()}
            className="flex items-center gap-1.5 rounded-xl bg-gold px-4 py-2.5 text-xs font-bold text-[#04100c] shadow transition hover:bg-gold-soft disabled:opacity-50"
          >
            <Trophy className="h-4 w-4" />
            {downloading === 'winners' ? 'Downloading...' : 'Download All Winners'}
          </button>
          <button
            type="button"
            disabled={downloading !== null || activeRegIds.size === 0}
            onClick={() => void handleDownloadParticipants()}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow transition hover:bg-emerald-500 disabled:opacity-50"
          >
            <Users className="h-4 w-4" />
            {downloading === 'participants'
              ? 'Downloading...'
              : 'Download Unique Participants'}
          </button>
        </div>
      </div>

      {/* Judge Check-ins & Progress */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="festive-card rounded-2xl p-6">
          <h3 className="font-display text-base font-bold text-gold">
            {judges.length} Independent Judges — Live Status
          </h3>
          <div className="mt-4 space-y-3">
            {judges.length === 0 ? (
              <div className="rounded-xl bg-surface-secondary/50 p-4 text-xs text-text-secondary">
                No judges configured yet.
              </div>
            ) : (
              judges.map((j) => {
                const assignedValidIds = (j.assignedEventIds ?? []).filter((id) =>
                  validEventIds.has(id)
                );
                const attendanceMap = j.attendanceByEvent || {};
                const checkInCount = assignedValidIds.filter(
                  (id) => attendanceMap[id] === 'present'
                ).length;
                const staleCheckIns = Object.entries(attendanceMap).filter(
                  ([id, status]) => status === 'present' && !assignedValidIds.includes(id)
                ).length;

                const jEvals = evaluations.filter((e) => e.judgeId === j.id);
                const jActiveEvals = jEvals.filter((e) => activeRegIds.has(e.registrationId));
                const jOrphanEvals = jEvals.length - jActiveEvals.length;

                return (
                  <div key={j.id} className="rounded-xl bg-surface-secondary/70 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-white">{j.name}</span>
                          <span className="rounded border border-gold/30 bg-gold/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-gold">
                            {getJudgeUserId(j)}
                          </span>
                        </div>
                        <div className="text-xs text-text-secondary">{j.email}</div>
                      </div>
                      <span className="rounded-full bg-emerald-950 px-2.5 py-1 font-mono text-xs text-emerald-300">
                        {assignedValidIds.length} Events Assigned
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-silver/80">
                      <span>
                        Check-in: <strong>{checkInCount}</strong> / {assignedValidIds.length} assigned
                        {staleCheckIns > 0 && (
                          <span className="ml-1 text-amber-300">(+{staleCheckIns} old)</span>
                        )}
                      </span>
                      <span>
                        Evaluations: <strong>{jActiveEvals.length}</strong>
                        {jOrphanEvals > 0 && (
                          <span className="ml-1 text-amber-300">(+{jOrphanEvals} orphaned)</span>
                        )}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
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
              {auditLogs.length === 0 ? (
                <div className="text-silver/50">No audited activity yet.</div>
              ) : (
                auditLogs.slice(0, 4).map((l) => (
                  <div key={l.id} className="flex justify-between gap-2">
                    <span className="truncate">
                      <strong className="text-silver">{l.action}</strong> ({l.target})
                    </span>
                    <span className="shrink-0 font-mono text-[10px]">
                      {new Date(l.timestampIso).toLocaleTimeString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Danger Zone: Clear Test Data */}
      <div className="mt-6 space-y-3 rounded-xl border border-red-500/40 bg-red-950/20 p-4">
        <h3 className="font-semibold text-red-400">Danger Zone: Clear Test Data</h3>
        <div className="grid gap-1.5 text-sm sm:grid-cols-2">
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
            Clear all Judge Scores &amp; Direct Winners
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={resetOpts.resetJudgeCheckIns}
              onChange={(e) => setResetOpts({ ...resetOpts, resetJudgeCheckIns: e.target.checked })}
            />
            Reset Judge Check-ins (keeps Judge logins)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={resetOpts.clearAnnouncements}
              onChange={(e) => setResetOpts({ ...resetOpts, clearAnnouncements: e.target.checked })}
            />
            Clear all Announcements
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
              checked={resetOpts.clearJudges}
              onChange={(e) => setResetOpts({ ...resetOpts, clearJudges: e.target.checked })}
            />
            Clear all Judges (deletes accounts)
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={resetOpts.clearAuditLogs}
              onChange={(e) => setResetOpts({ ...resetOpts, clearAuditLogs: e.target.checked })}
            />
            Clear Audit Logs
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
          className="w-full rounded border border-red-500/40 bg-slate-900 px-3 py-2 text-sm text-white"
        />
        <button
          type="button"
          disabled={confirmText !== 'CLEAR DATA' || clearing}
          onClick={() => void handleReset()}
          className="rounded bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-40"
        >
          {clearing ? 'Clearing...' : 'Permanently Clear Selected Test Data'}
        </button>
      </div>
    </div>
  );
}