import { useState } from 'react';
import { AlertOctagon, DatabaseBackup, PauseCircle, ShieldAlert } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import type { EmergencyFunctionKey } from '../types/christmas';

export function AdminGovernanceView() {
  const {
    events,
    systemControls,
    auditLogs,
    toggleFunctionStop,
    togglePlatformPause,
    exportFullBackupJson,
  } = usePlatform();

  const [reason, setReason] = useState('');

  const handlePauseToggle = () => {
    const nextState = !systemControls.fullPlatformPause;
    const msg = reason.trim() || (nextState ? 'Admin Emergency Pause' : 'Controlled Resume');
    if (nextState && !window.confirm('Confirm FULL-PLATFORM EMERGENCY PAUSE? Local judging data will be preserved.')) {
      return;
    }
    togglePlatformPause(nextState, msg);
    setReason('');
  };

  const handleFunctionToggle = (fn: EmergencyFunctionKey) => {
    const nextState = !systemControls.stoppedFunctions[fn];
    const msg = reason.trim() || (nextState ? `Function stop on ${fn}` : `Resumed ${fn}`);
    toggleFunctionStop(fn, nextState, msg);
    setReason('');
  };

  return (
    <div className="space-y-6">
      {/* Emergency Controls */}
      <div className="festive-card rounded-2xl border-red-500/30 p-6">
        <div className="flex items-center gap-2 text-red-400">
          <ShieldAlert className="h-5 w-5" />
          <h2 className="font-display text-lg font-bold">Emergency Controls (Preserves Local Data)</h2>
        </div>
        <p className="mt-1 text-xs text-text-secondary">
          Two distinct controls: Function-level Stop and Full-platform Emergency Pause. Neither deletes data or wipes IndexedDB.
        </p>

        <div className="mt-4">
          <label className="block text-xs text-silver/80">Audit Reason (Recorded with Actor &amp; Timestamp)</label>
          <input
            type="text"
            placeholder="e.g., Verifying tie-break rule before publication"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
          />
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {/* Full-Platform Emergency Pause */}
          <div className="rounded-xl border border-red-500/30 bg-red-950/30 p-4">
            <div className="flex items-center gap-2 font-semibold text-red-300">
              <PauseCircle className="h-4 w-4" /> Full-Platform Emergency Pause
            </div>
            <p className="mt-1 text-xs text-silver/75">
              Temporarily pauses all write operations platform-wide while keeping read-only views and local judge storage intact.
            </p>
            <button
              onClick={handlePauseToggle}
              className={`mt-3 rounded-xl px-4 py-2 text-xs font-bold text-white ${
                systemControls.fullPlatformPause ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-red-600 hover:bg-red-500'
              }`}
            >
              {systemControls.fullPlatformPause ? 'Resume Platform' : 'Activate Full-Platform Pause'}
            </button>
          </div>

          {/* Function-Level Emergency Stops */}
          <div className="rounded-xl border border-amber-500/30 bg-amber-950/25 p-4">
            <div className="flex items-center gap-2 font-semibold text-amber-300">
              <AlertOctagon className="h-4 w-4" /> Function-Level Emergency Stop
            </div>
            <div className="mt-3 space-y-2">
              {(['registrations', 'judging', 'results_publication'] as const).map((fn) => {
                const stopped = systemControls.stoppedFunctions[fn];
                return (
                  <div key={fn} className="flex items-center justify-between text-xs">
                    <span className="uppercase text-silver">{fn.replace('_', ' ')}</span>
                    <button
                      onClick={() => handleFunctionToggle(fn)}
                      className={`rounded-lg px-3 py-1 font-semibold ${
                        stopped
                          ? 'bg-emerald-600 text-white'
                          : 'border border-amber-500/40 bg-amber-950 text-amber-200'
                      }`}
                    >
                      {stopped ? 'Resume' : 'Stop Function'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Backup & Recovery */}
      <div className="festive-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div className="flex items-center gap-3">
          <DatabaseBackup className="h-6 w-6 text-gold" />
          <div>
            <h3 className="font-display text-base font-bold text-white">Backup &amp; Recovery Snapshot</h3>
            <p className="text-xs text-text-secondary">
              Export a complete JSON snapshot of all {events.length} events, registrations, judge evaluations, and audit logs.
            </p>
          </div>
        </div>
        <button
          onClick={exportFullBackupJson}
          className="rounded-xl bg-gold px-4 py-2 text-xs font-bold text-background hover:bg-gold-soft"
        >
          Download JSON Backup
        </button>
      </div>

      {/* Immutable Audit Logs */}
      <div className="festive-card rounded-2xl p-6">
        <h3 className="font-display text-base font-bold text-gold">Immutable Audit Logs ({auditLogs.length})</h3>
        <div className="mt-4 max-h-96 overflow-y-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-silver/70">
              <tr>
                <th className="py-2 pr-3">Timestamp</th>
                <th className="py-2 pr-3">Actor</th>
                <th className="py-2 pr-3">Action</th>
                <th className="py-2 pr-3">Target</th>
                <th className="py-2">Reason / Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {auditLogs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2 pr-3 font-mono text-[11px] text-text-secondary">
                    {new Date(l.timestampIso).toLocaleString()}
                  </td>
                  <td className="py-2 pr-3 text-silver">{l.actorEmail}</td>
                  <td className="py-2 pr-3 font-mono text-gold">{l.action}</td>
                  <td className="py-2 pr-3 text-white">{l.target}</td>
                  <td className="py-2 text-text-secondary">{l.reason || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}