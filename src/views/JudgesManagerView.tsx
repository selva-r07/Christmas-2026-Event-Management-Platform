import { UserCheck } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';

export function JudgesManagerView() {
  const { judges, events, updateJudgeProfile } = usePlatform();

  const toggleEventAssignment = (judgeId: string, eventId: string) => {
    const judge = judges.find((j) => j.id === judgeId);
    if (!judge) return;
    const exists = judge.assignedEventIds.includes(eventId);
    const nextIds = exists
      ? judge.assignedEventIds.filter((id) => id !== eventId)
      : [...judge.assignedEventIds, eventId];
    updateJudgeProfile({ ...judge, assignedEventIds: nextIds });
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 text-gold">
        <UserCheck className="h-5 w-5" />
        <h2 className="font-display text-lg font-bold">3 Independent Judge Accounts &amp; Event Assignments</h2>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {judges.map((j) => (
          <div key={j.id} className="festive-card rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-bold uppercase text-gold">SLOT {j.id}</span>
              <span className="text-xs text-emerald-400">{j.assignedEventIds.length} Assigned</span>
            </div>
            <input
              type="text"
              value={j.name}
              onChange={(e) => updateJudgeProfile({ ...j, name: e.target.value })}
              className="mt-2 w-full rounded-lg border border-white/15 bg-surface-secondary px-2.5 py-1.5 text-sm font-semibold text-white"
            />
            <input
              type="email"
              value={j.email}
              onChange={(e) => updateJudgeProfile({ ...j, email: e.target.value })}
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
