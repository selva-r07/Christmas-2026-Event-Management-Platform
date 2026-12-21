import { useMemo, useState } from 'react';
import {
  Ban,
  Check,
  CheckCircle2,
  Download,
  Lock,
  RotateCcw,
  Search,
  Unlock,
  Users,
  XCircle,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import { formatEventName } from '../utils/i18n';

type AttFilter = 'all' | 'present' | 'absent' | 'unmarked' | 'removed';

export function RegistrationsView() {
  const {
    events,
    registrations,
    systemControls,
    language,
    reviewRegistration,
    markParticipantAttendance,
    updateEvent,
    toggleFunctionStop,
    showToast,
  } = usePlatform();

  const [search, setSearch] = useState('');
  const [eventFilter, setEventFilter] = useState('all');
  const [attFilter, setAttFilter] = useState<AttFilter>('all');
  const [exporting, setExporting] = useState(false);

  const globalRegBlocked = systemControls.stoppedFunctions.registrations;
  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => a.eventNumber - b.eventNumber),
    [events]
  );

  const activeRegs = useMemo(
    () => registrations.filter((r) => r.status !== 'rejected'),
    [registrations]
  );

  const stats = useMemo(() => {
    let present = 0;
    let absent = 0;
    for (const r of activeRegs) {
      if (r.attendanceStatus === 'present') present += 1;
      else if (r.attendanceStatus === 'absent') absent += 1;
    }
    return {
      total: activeRegs.length,
      present,
      absent,
      unmarked: activeRegs.length - present - absent,
    };
  }, [activeRegs]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return registrations.filter((r) => {
      if (eventFilter !== 'all' && r.eventId !== eventFilter) return false;
      if (attFilter === 'removed') {
        if (r.status !== 'rejected') return false;
      } else {
        if (r.status === 'rejected') return false;
        const st = r.attendanceStatus || 'unmarked';
        if (attFilter !== 'all' && st !== attFilter) return false;
      }
      if (!q) return true;
      const evt = events.find((e) => e.id === r.eventId);
      return (
        r.referenceId.toLowerCase().includes(q) ||
        r.participantName.toLowerCase().includes(q) ||
        (r.teamName || '').toLowerCase().includes(q) ||
        r.participantEmail.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        (evt?.name || r.eventName || '').toLowerCase().includes(q) ||
        (evt?.nameTa || r.eventNameTa || '').toLowerCase().includes(q)
      );
    });
  }, [registrations, events, eventFilter, attFilter, search]);

  const exportExcel = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const XLSX = await import('xlsx');
      const rows = filtered.map((r) => {
        const evt = events.find((e) => e.id === r.eventId);
        return {
          ReceiptID: r.referenceId,
          EventNumber: evt?.eventNumber ?? r.eventNumber ?? '',
          EventName: evt?.name ?? r.eventName ?? r.eventId,
          EventNameTa: evt?.nameTa ?? r.eventNameTa ?? '',
          Type: r.participationType,
          Gender: r.gender || '',
          TeamName: r.teamName || '',
          ParticipantName: r.participantName,
          Email: r.participantEmail,
          Phone: r.phone,
          RegistrationStatus: r.status === 'rejected' ? 'Removed' : 'Registered',
          Attendance: r.attendanceStatus || 'unmarked',
          RegisteredAt: new Date(r.createdAtIso).toLocaleString(),
        };
      });
      const ws = XLSX.utils.json_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'Registrations');
      XLSX.writeFile(
        wb,
        `christmas2026_registrations_${new Date().toISOString().slice(0, 10)}.xlsx`
      );
      showToast(`Exported ${rows.length} registration(s) to Excel.`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? `Excel export failed: ${err.message}` : 'Excel export failed.',
        'warning'
      );
    } finally {
      setExporting(false);
    }
  };

  const allEventsLabel =
    language === 'ta'
      ? `அனைத்து ${events.length} போட்டிகளும்`
      : `All ${events.length} Events`;

  return (
    <div className="space-y-6">
      <div className="festive-card festive-gold-border space-y-4 rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-gold">
            <Users className="h-5 w-5" />
            <h2 className="font-display text-lg font-bold">
              Direct Registrations ({stats.total})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                toggleFunctionStop(
                  'registrations',
                  !globalRegBlocked,
                  globalRegBlocked
                    ? 'Reopened all registrations'
                    : 'All registrations closed by Admin'
                )
              }
              className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold text-white transition ${
                globalRegBlocked
                  ? 'bg-emerald-600 hover:bg-emerald-500'
                  : 'bg-rose-600 hover:bg-rose-500'
              }`}
            >
              {globalRegBlocked ? (
                <Unlock className="h-3.5 w-3.5" />
              ) : (
                <Ban className="h-3.5 w-3.5" />
              )}
              {globalRegBlocked ? 'Reopen All Registrations' : 'Block All Registrations'}
            </button>

            <button
              type="button"
              disabled={exporting}
              onClick={() => void exportExcel()}
              className="flex items-center gap-1.5 rounded-xl bg-gold px-4 py-2 text-xs font-bold text-[#04100c] hover:bg-gold-soft disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" /> {exporting ? 'Exporting...' : 'Export Excel'}
            </button>
          </div>
        </div>

        <div>
          <div className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-silver/65">
            Quick Event-Wise Registration Lock (tap an event to toggle Open / Blocked)
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {sortedEvents.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() =>
                  updateEvent({
                    ...ev,
                    registrationOpen: !ev.registrationOpen,
                    updatedAtIso: new Date().toISOString(),
                  })
                }
                title={`${formatEventName(ev, language)} - Click to ${
                  ev.registrationOpen ? 'Block' : 'Open'
                } Registration`}
                className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 font-mono text-[11px] font-bold transition ${
                  ev.registrationOpen
                    ? 'border-emerald-500/35 bg-emerald-950/60 text-emerald-300 hover:bg-emerald-900/70'
                    : 'border-rose-500/40 bg-rose-950/65 text-rose-300 hover:bg-rose-900/70'
                }`}
              >
                {ev.registrationOpen ? (
                  <Unlock className="h-3 w-3" />
                ) : (
                  <Lock className="h-3 w-3" />
                )}
                E{String(ev.eventNumber).padStart(2, '0')}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="festive-card rounded-2xl p-4">
          <div className="text-[10px] uppercase tracking-wider text-silver/65">Registered</div>
          <div className="tabular-nums mt-1 font-mono text-2xl font-bold text-white">
            {stats.total}
          </div>
        </div>
        <div className="festive-card rounded-2xl p-4">
          <div className="text-[10px] uppercase tracking-wider text-silver/65">Present</div>
          <div className="tabular-nums mt-1 font-mono text-2xl font-bold text-emerald-400">
            {stats.present}
          </div>
        </div>
        <div className="festive-card rounded-2xl p-4">
          <div className="text-[10px] uppercase tracking-wider text-silver/65">Absent</div>
          <div className="tabular-nums mt-1 font-mono text-2xl font-bold text-rose-400">
            {stats.absent}
          </div>
        </div>
        <div className="festive-card rounded-2xl p-4">
          <div className="text-[10px] uppercase tracking-wider text-silver/65">Unmarked</div>
          <div className="tabular-nums mt-1 font-mono text-2xl font-bold text-gold">
            {stats.unmarked}
          </div>
        </div>
      </div>

      <div className="festive-card flex flex-wrap items-center gap-2.5 rounded-2xl p-4">
        <div className="relative min-w-[210px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-silver/50" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, name, team, email, phone, EN/தமிழ்..."
            className="w-full rounded-xl border border-white/12 bg-surface-secondary py-2 pl-8 pr-3 text-xs text-white"
          />
        </div>

        <select
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
          className="max-w-xs rounded-xl border border-white/12 bg-surface-secondary px-3 py-2 text-xs text-white"
        >
          <option value="all">{allEventsLabel}</option>
          {sortedEvents.map((ev) => (
            <option key={ev.id} value={ev.id}>
              #{String(ev.eventNumber).padStart(2, '0')} {formatEventName(ev, language)}
            </option>
          ))}
        </select>

        {(['all', 'present', 'absent', 'unmarked', 'removed'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setAttFilter(f)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition ${
              attFilter === f
                ? 'bg-gold text-[#04100c]'
                : 'border border-white/10 bg-surface-secondary text-silver/75 hover:text-white'
            }`}
          >
            {f}
          </button>
        ))}
      </div>

      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="festive-card rounded-2xl p-8 text-center text-sm text-text-secondary">
            No registrations match your filter.
          </div>
        ) : (
          filtered.map((reg) => {
            const evt = events.find((e) => e.id === reg.eventId);
            const isRemoved = reg.status === 'rejected';
            const st = reg.attendanceStatus || 'unmarked';
            const eventTitle = evt
              ? formatEventName(evt, language)
              : formatEventName(
                  { name: reg.eventName || reg.eventId, nameTa: reg.eventNameTa },
                  language
                );
            const numLabel = String(evt?.eventNumber ?? reg.eventNumber ?? '').padStart(2, '0');
            return (
              <div
                key={reg.id}
                className={`festive-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 ${
                  isRemoved ? 'opacity-65' : ''
                }`}
              >
                <div className="min-w-[220px] flex-1">
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                    <span className="font-bold text-gold">{reg.referenceId}</span>
                    <span className="text-silver/75">
                      #{numLabel} {eventTitle}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-sans text-[10px] font-bold uppercase ${
                        isRemoved
                          ? 'bg-rose-950 text-rose-300'
                          : 'bg-emerald-950 text-emerald-300'
                      }`}
                    >
                      {isRemoved ? (
                        <Ban className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {isRemoved ? 'Removed' : 'Registered'}
                    </span>
                  </div>

                  <div className="mt-1 text-sm font-bold text-white">
                    {reg.teamName
                      ? `${reg.teamName} (Lead: ${reg.participantName})`
                      : reg.participantName}
                  </div>
                  <div className="text-[11px] text-silver/70">
                    {reg.participantEmail} · {reg.phone}
                    {reg.gender && (
                      <span className="ml-2 uppercase text-silver/60">({reg.gender})</span>
                    )}
                    {reg.teamMembers && reg.teamMembers.length > 0 && (
                      <span className="ml-2 text-gold-soft">
                        Members: {reg.teamMembers.map((m) => m.name).join(', ')}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {!isRemoved && (
                    <>
                      <button
                        type="button"
                        onClick={() => markParticipantAttendance(reg.id, 'present')}
                        className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                          st === 'present'
                            ? 'bg-emerald-600 text-white'
                            : 'border border-emerald-500/30 bg-emerald-950/35 text-emerald-300'
                        }`}
                      >
                        <Check className="h-3.5 w-3.5" /> Present
                      </button>
                      <button
                        type="button"
                        onClick={() => markParticipantAttendance(reg.id, 'absent')}
                        className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                          st === 'absent'
                            ? 'bg-rose-600 text-white'
                            : 'border border-rose-500/30 bg-rose-950/35 text-rose-300'
                        }`}
                      >
                        <XCircle className="h-3.5 w-3.5" /> Absent
                      </button>
                      <button
                        type="button"
                        onClick={() => reviewRegistration(reg.id, 'rejected', 'Removed by Admin')}
                        className="rounded-xl border border-white/12 bg-white/5 px-2.5 py-1.5 text-[11px] font-medium text-rose-300 hover:bg-rose-950/60"
                      >
                        Remove
                      </button>
                    </>
                  )}
                  {isRemoved && (
                    <button
                      type="button"
                      onClick={() => reviewRegistration(reg.id, 'approved', 'Restored by Admin')}
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-950/60 px-3 py-1.5 text-xs font-semibold text-emerald-200"
                    >
                      <RotateCcw className="h-3.5 w-3.5" /> Restore
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}