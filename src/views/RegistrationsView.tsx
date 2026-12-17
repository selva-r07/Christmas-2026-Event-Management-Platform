import { Check, Download, X } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { exportRegistrationsExcel } from '../utils/excelExport';

export function RegistrationsView() {
  const { events, registrations, reviewRegistration } = usePlatform();
  const eventMap = new Map(events.map((e) => [e.id, e]));

  return (
    <div className="festive-card rounded-2xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-gold">Participant Registrations &amp; Approvals</h2>
          <p className="text-xs text-text-secondary">
            Review individual and team applications. Every decision is audit-logged.
          </p>
        </div>
        <button
          onClick={() => exportRegistrationsExcel(events, registrations)}
          className="flex items-center gap-2 rounded-xl border border-gold/30 bg-surface-secondary px-3.5 py-2 text-xs font-semibold text-gold-soft hover:bg-surface-elevated"
        >
          <Download className="h-4 w-4" /> Export Excel (.xlsx)
        </button>
      </div>

      {registrations.length === 0 ? (
        <p className="mt-6 text-center text-sm text-text-secondary">
          No participant registrations submitted yet. Sign in as a Participant to test registration.
        </p>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 text-silver/70">
              <tr>
                <th className="py-2.5 pr-4">Ref ID</th>
                <th className="py-2.5 pr-4">Event</th>
                <th className="py-2.5 pr-4">Participant / Team</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {registrations.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 pr-4 font-mono font-semibold text-gold">{r.referenceId}</td>
                  <td className="py-3 pr-4 text-white">{eventMap.get(r.eventId)?.name || r.eventId}</td>
                  <td className="py-3 pr-4">
                    <div className="font-medium text-white">
                      {r.teamName ? `${r.teamName} (${r.participantName})` : r.participantName}
                    </div>
                    <div className="text-[11px] text-text-secondary">{r.participantEmail} · {r.phone}</div>
                  </td>
                  <td className="py-3 pr-4 uppercase">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        r.status === 'approved'
                          ? 'bg-emerald-950 text-emerald-300'
                          : r.status === 'rejected'
                            ? 'bg-red-950 text-red-300'
                            : 'bg-amber-950 text-amber-300'
                      }`}
                    >
                      {r.status}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        onClick={() => reviewRegistration(r.id, 'approved', 'Approved by Admin')}
                        className="rounded-lg bg-emerald-600/80 p-1.5 text-white hover:bg-emerald-500"
                        title="Approve"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => reviewRegistration(r.id, 'rejected', 'Rejected by Admin')}
                        className="rounded-lg bg-red-600/80 p-1.5 text-white hover:bg-red-500"
                        title="Reject"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
