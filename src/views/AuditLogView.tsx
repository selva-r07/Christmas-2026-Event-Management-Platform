import { useMemo, useState } from 'react';
import { ArrowLeft, History, Search } from 'lucide-react';
import { usePortal } from '../context/PortalContext';

export function AuditLogView() {
  const { auditLogs, batches, navigate, selectBatch } = usePortal();
  const [search, setSearch] = useState('');

  const batchMap = useMemo(() => new Map(batches.map((b) => [b.id, b.name])), [batches]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (log) =>
        log.action.toLowerCase().includes(q) ||
        log.actorEmail.toLowerCase().includes(q) ||
        log.reason.toLowerCase().includes(q) ||
        log.details.toLowerCase().includes(q)
    );
  }, [auditLogs, search]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-[12.5px] font-medium text-[#0A84FF]">
            Append-Only Governance Record
          </span>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-on-surface mt-0.5">
            Audit Trail ({auditLogs.length})
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            selectBatch(null);
            navigate('universal-board');
          }}
          className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-[10px] text-[13px] font-medium"
        >
          <ArrowLeft className="w-4 h-4 text-[#0A84FF]" />
          <span>Back to All Batches</span>
        </button>
      </div>

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Filter audit entries by actor, action, or reason..."
          className="w-full rounded-[11px] bg-white/[0.05] border border-white/[0.1] pl-10 pr-3.5 py-2 text-[13.5px] text-on-surface"
        />
      </div>

      <div className="apple-card rounded-[18px] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8 text-center flex flex-col items-center gap-2 text-text-secondary text-[13.5px]">
            <History className="w-6 h-6 text-[#0A84FF]" />
            <span>No audit log entries recorded yet.</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-white/[0.08] text-text-secondary text-[12px]">
                  <th className="py-3 px-4 font-medium">Action</th>
                  <th className="py-3 px-4 font-medium">Batch</th>
                  <th className="py-3 px-4 font-medium">Actor</th>
                  <th className="py-3 px-4 font-medium">Reason &amp; Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-4 font-mono text-[#0A84FF] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-3 px-4 text-text-secondary whitespace-nowrap">
                      {log.batchId ? batchMap.get(log.batchId) || log.batchId : 'Global'}
                    </td>
                    <td className="py-3 px-4 font-mono text-on-surface whitespace-nowrap">
                      {log.actorEmail}
                    </td>
                    <td className="py-3 px-4">
                      <span className="text-on-surface font-medium">{log.reason}</span>
                      {log.details && (
                        <span className="block text-[12px] text-text-secondary">{log.details}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
