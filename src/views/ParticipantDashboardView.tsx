import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  Ban,
  Calendar,
  CheckCircle2,
  Copy,
  Lock,
  Megaphone,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import type { EventRecord, TeamMember } from '../types/christmas';
import { eventMatchesSearch, formatEligibilityNote, formatEventName } from '../utils/i18n';

interface RegistrationPopup {
  kind: 'success' | 'blocked' | 'already' | 'error';
  title: string;
  message: string;
  referenceId?: string;
  eventName?: string;
  entryLabel?: string;
}

export function ParticipantDashboardView() {
  const {
    session,
    events,
    registrations,
    results,
    announcements,
    systemControls,
    language,
    createRegistration,
    showToast,
  } = usePlatform();

  const sortedEvents = useMemo(
    () => [...events].sort((a, b) => a.eventNumber - b.eventNumber),
    [events]
  );

  const [selectedEventId, setSelectedEventId] = useState<string>(sortedEvents[0]?.id || '');
  const [participantName, setParticipantName] = useState(session?.name || '');
  const [participantEmail, setParticipantEmail] = useState(session?.email || '');
  const [phone, setPhone] = useState('');
  const [teamName, setTeamName] = useState('');
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [eventSearch, setEventSearch] = useState('');
  const [popup, setPopup] = useState<RegistrationPopup | null>(null);

  const globalRegBlocked =
    systemControls.fullPlatformPause || systemControls.stoppedFunctions.registrations;

  const globalBlockReason = systemControls.fullPlatformPause
    ? systemControls.pauseReason || 'Platform temporarily paused by Admin.'
    : systemControls.functionStopReasons.registrations ||
      'All registrations are currently closed by Admin.';

  const selectedEvent: EventRecord | undefined =
    sortedEvents.find((e) => e.id === selectedEventId) || sortedEvents[0];

  const myEmail = (session?.email || '').trim().toLowerCase();
  const myRegistrations = useMemo(
    () =>
      registrations.filter(
        (r) =>
          (myEmail && r.participantEmail.toLowerCase() === myEmail) ||
          (session?.uid && r.participantUid === session.uid)
      ),
    [registrations, myEmail, session?.uid]
  );

  const registeredEventIds = useMemo(
    () =>
      new Set(
        myRegistrations.filter((r) => r.status !== 'rejected').map((r) => r.eventId)
      ),
    [myRegistrations]
  );

  const eventCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of registrations) {
      if (r.status === 'rejected') continue;
      map.set(r.eventId, (map.get(r.eventId) || 0) + 1);
    }
    return map;
  }, [registrations]);

  const filteredEvents = useMemo(
    () => sortedEvents.filter((e) => eventMatchesSearch(e, eventSearch)),
    [sortedEvents, eventSearch]
  );

  const selectedCount = selectedEvent ? eventCounts.get(selectedEvent.id) || 0 : 0;
  const selectedIsFull =
    !!selectedEvent &&
    selectedEvent.capacity !== null &&
    selectedCount >= selectedEvent.capacity;
  const selectedAlready = !!selectedEvent && registeredEventIds.has(selectedEvent.id);
  const selectedBlocked =
    !!selectedEvent && (globalRegBlocked || !selectedEvent.registrationOpen);

  const publicAnnouncements = useMemo(
    () => announcements.filter((a) => a.isPublic),
    [announcements]
  );
  const publishedResults = useMemo(
    () => Object.values(results).filter((r) => r.isPublished),
    [results]
  );

  const openEventsCount = useMemo(
    () =>
      globalRegBlocked
        ? 0
        : sortedEvents.filter((e) => {
            const c = eventCounts.get(e.id) || 0;
            const full = e.capacity !== null && c >= e.capacity;
            return e.registrationOpen && !full;
          }).length,
    [globalRegBlocked, sortedEvents, eventCounts]
  );

  const handleSpotlight = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  const addMemberRow = () => {
    if (!selectedEvent) return;
    if (teamMembers.length >= selectedEvent.maxTeamSize) return;
    setTeamMembers((prev) => [...prev, { name: '', phone: '' }]);
  };

  const updateMemberRow = (idx: number, field: 'name' | 'phone', value: string) => {
    setTeamMembers((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m))
    );
  };

  const removeMemberRow = (idx: number) => {
    setTeamMembers((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;

    const paddedNum = String(selectedEvent.eventNumber).padStart(2, '0');
    const eventTitle = formatEventName(selectedEvent, language);

    if (globalRegBlocked) {
      setPopup({
        kind: 'blocked',
        title: 'Registrations Stopped',
        message: globalBlockReason,
        eventName: `#${paddedNum} ${eventTitle}`,
      });
      return;
    }

    if (!selectedEvent.registrationOpen) {
      setPopup({
        kind: 'blocked',
        title: 'Event Registration Closed',
        message: `Registration for Event #${paddedNum} (${eventTitle}) has been blocked/closed by the Admin.`,
        eventName: eventTitle,
      });
      return;
    }

    if (selectedIsFull) {
      setPopup({
        kind: 'blocked',
        title: 'Event Capacity Reached',
        message: `This event has reached its limit of ${selectedEvent.capacity} registrations.`,
        eventName: eventTitle,
      });
      return;
    }

    const cleanName = participantName.trim();
    const cleanEmail = participantEmail.trim().toLowerCase();
    const cleanPhone = phone.trim();

    if (!cleanName || !cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setPopup({
        kind: 'error',
        title: 'Check Your Details',
        message: 'Please enter your full name and a valid email address before registering.',
      });
      return;
    }

    if (!cleanPhone || cleanPhone.replace(/\D/g, '').length < 8) {
      setPopup({
        kind: 'error',
        title: 'Phone Number Needed',
        message: 'Please enter a valid contact phone number.',
      });
      return;
    }

    const duplicate = registrations.find(
      (r) =>
        r.eventId === selectedEvent.id &&
        r.participantEmail.toLowerCase() === cleanEmail &&
        r.status !== 'rejected'
    );
    if (duplicate) {
      setPopup({
        kind: 'already',
        title: 'Already Registered',
        message:
          'You are already directly registered for this event. Keep your Receipt ID ready for attendance.',
        eventName: eventTitle,
        referenceId: duplicate.referenceId,
        entryLabel: duplicate.teamName || duplicate.participantName,
      });
      return;
    }

    if (selectedEvent.participationType === 'team' && !teamName.trim()) {
      setPopup({
        kind: 'error',
        title: 'Team Name Required',
        message: 'This is a team event. Please enter your team name.',
      });
      return;
    }

    const cleanedMembers = teamMembers
      .map((m) => ({ name: m.name.trim(), phone: m.phone?.trim() || undefined }))
      .filter((m) => m.name.length > 0);

    const created = createRegistration({
      eventId: selectedEvent.id,
      participantName: cleanName,
      participantEmail: cleanEmail,
      phone: cleanPhone,
      teamName: selectedEvent.participationType === 'team' ? teamName.trim() : undefined,
      teamMembers: selectedEvent.participationType === 'team' ? cleanedMembers : undefined,
    });

    if (!created) {
      setPopup({
        kind: 'error',
        title: 'Not Registered',
        message:
          'Registration could not be completed. Please verify the event is still open and try again.',
        eventName: eventTitle,
      });
      return;
    }

    setPopup({
      kind: 'success',
      title: 'Registered Successfully!',
      message: 'No admin or judge approval is required. Show this ID during event attendance.',
      referenceId: created.referenceId,
      eventName: `#${paddedNum} ${eventTitle}`,
      entryLabel: created.teamName || created.participantName,
    });

    setPhone('');
    setTeamName('');
    setTeamMembers([]);
  };

  const copyRefId = (refId: string) => {
    void navigator.clipboard?.writeText(refId);
    showToast(`Copied ID: ${refId}`, 'success');
  };

  return (
    <div className="space-y-6">
      {globalRegBlocked && (
        <div className="festive-fade-up flex items-start gap-3 rounded-2xl border border-rose-500/45 bg-rose-950/80 px-5 py-4 text-sm text-rose-100 shadow-[0_0_28px_rgba(244,63,94,0.2)]">
          <Ban className="mt-0.5 h-5 w-5 shrink-0 text-rose-300" />
          <div>
            <div className="font-bold uppercase tracking-wider text-rose-200">
              All Registrations Currently Stopped
            </div>
            <p className="mt-0.5 text-xs text-rose-100/85">{globalBlockReason}</p>
          </div>
        </div>
      )}

      <div
        onMouseMove={handleSpotlight}
        className="festive-card spotlight-card festive-gold-border rounded-3xl p-5 sm:p-7"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/35 bg-emerald-950/80 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-gold-soft">
              <Sparkles className="h-3 w-3" /> Direct Instant Registration
            </span>
            <h2 className="festive-shimmer-text mt-2 font-display text-2xl font-bold sm:text-3xl">
              Welcome, {session?.name || 'Participant'}
            </h2>
            <p className="mt-1 text-xs text-silver/80 sm:text-sm">
              Pick an event, submit once, and get your Attendance ID right away - no waiting for approval.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-white/10 bg-[#05130f]/80 px-4 py-3 text-center">
              <div className="tabular-nums font-display text-xl font-bold text-emerald-400">
                {openEventsCount}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-silver/65">Open</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#05130f]/80 px-4 py-3 text-center">
              <div className="tabular-nums font-display text-xl font-bold text-gold">
                {registeredEventIds.size}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-silver/65">Registered</div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#05130f]/80 px-4 py-3 text-center">
              <div className="tabular-nums font-display text-xl font-bold text-white">
                {publishedResults.length}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-silver/65">Results</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="festive-card space-y-4 rounded-3xl p-5 sm:p-6 lg:col-span-5"
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-gold">
              <ShieldCheck className="h-4.5 w-4.5" /> Event Registration
            </h3>
            {selectedEvent && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                  selectedBlocked
                    ? 'bg-rose-950/90 text-rose-300'
                    : selectedIsFull
                    ? 'bg-amber-950/90 text-amber-300'
                    : 'bg-emerald-950/90 text-emerald-300'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    selectedBlocked
                      ? 'bg-rose-400'
                      : selectedIsFull
                      ? 'bg-amber-400'
                      : 'animate-pulse bg-emerald-400'
                  }`}
                />
                {selectedBlocked ? 'Blocked / Closed' : selectedIsFull ? 'Full' : 'Open Live'}
              </span>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-silver/85">Select Event</label>
            <select
              value={selectedEvent?.id || ''}
              onChange={(e) => {
                setSelectedEventId(e.target.value);
                setTeamMembers([]);
              }}
              className="mt-1.5 w-full rounded-xl border border-gold/25 bg-surface-secondary px-3 py-2.5 text-sm leading-snug text-white"
            >
              {sortedEvents.map((ev) => {
                const c = eventCounts.get(ev.id) || 0;
                const closed = globalRegBlocked || !ev.registrationOpen;
                const full = ev.capacity !== null && c >= ev.capacity;
                let tag = '';
                if (closed) tag = ' [CLOSED]';
                else if (full) tag = ' [FULL]';
                else if (registeredEventIds.has(ev.id)) tag = ' [REGISTERED]';
                const num = String(ev.eventNumber).padStart(2, '0');
                const label = formatEventName(ev, language);
                return (
                  <option key={ev.id} value={ev.id}>
                    #{num} {label} ({ev.participationType}){tag}
                  </option>
                );
              })}
            </select>
            {selectedEvent && (
              <div className="mt-2 rounded-xl border border-white/8 bg-[#05130f]/75 px-3 py-2 text-[11px] text-silver/80">
                <span className="font-semibold uppercase text-gold-soft">
                  {selectedEvent.participationType}
                  {selectedEvent.participationType === 'team'
                    ? ` | Max ${selectedEvent.maxTeamSize}`
                    : ''}
                </span>
                {selectedEvent.capacity !== null && (
                  <span className="ml-2 font-mono text-emerald-300">
                    {selectedCount} / {selectedEvent.capacity} filled
                  </span>
                )}
                {selectedEvent.eligibilityNote && (
                  <p className="mt-1 leading-relaxed text-text-secondary">
                    {formatEligibilityNote(selectedEvent, language)}
                  </p>
                )}
              </div>
            )}
          </div>

          {selectedBlocked && selectedEvent && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/60 p-3 text-xs text-rose-200">
              <Lock className="h-4 w-4 shrink-0" />
              {globalRegBlocked
                ? 'All registrations are currently stopped by Admin.'
                : `Registration for Event #${String(selectedEvent.eventNumber).padStart(2, '0')} is closed/blocked by Admin.`}
            </div>
          )}

          {selectedAlready && selectedEvent && !selectedBlocked && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/55 p-3 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              You are already registered directly for this event. Check your Receipt ID below.
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-silver/85">Full Name</label>
              <input
                type="text"
                required
                value={participantName}
                onChange={(e) => setParticipantName(e.target.value)}
                placeholder="Your full name"
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-silver/85">Phone Number</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile"
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-silver/85">Email Address</label>
            <input
              type="email"
              required
              value={participantEmail}
              onChange={(e) => setParticipantEmail(e.target.value)}
              placeholder="name@example.com"
              className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-sm text-white"
            />
          </div>

          {selectedEvent?.participationType === 'team' && (
            <div className="space-y-2.5 rounded-2xl border border-gold/20 bg-surface-secondary/50 p-3.5">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-gold-soft">
                  <Users className="h-3.5 w-3.5" /> Team Name
                </label>
                <input
                  type="text"
                  required
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="Enter team name"
                  className="mt-1 w-full rounded-xl border border-white/15 bg-background px-3 py-2 text-sm text-white"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-silver/75">
                    Team Members (Max {selectedEvent.maxTeamSize})
                  </span>
                  <button
                    type="button"
                    onClick={addMemberRow}
                    disabled={teamMembers.length >= selectedEvent.maxTeamSize}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-950/60 px-2 py-1 text-[11px] font-semibold text-emerald-300 disabled:opacity-40"
                  >
                    <Plus className="h-3 w-3" /> Add Member
                  </button>
                </div>

                {teamMembers.map((m, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={m.name}
                      onChange={(e) => updateMemberRow(idx, 'name', e.target.value)}
                      placeholder={`Member ${idx + 1} name`}
                      className="min-w-0 flex-1 rounded-lg border border-white/12 bg-background px-2.5 py-1.5 text-xs text-white"
                    />
                    <input
                      type="tel"
                      value={m.phone || ''}
                      onChange={(e) => updateMemberRow(idx, 'phone', e.target.value)}
                      placeholder="Phone (opt)"
                      className="w-28 rounded-lg border border-white/12 bg-background px-2 py-1.5 text-xs text-silver"
                    />
                    <button
                      type="button"
                      onClick={() => removeMemberRow(idx)}
                      className="rounded-lg border border-white/10 p-1.5 text-rose-300 hover:bg-rose-950/50"
                      aria-label="Remove member"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-bold transition ${
              selectedBlocked || selectedIsFull
                ? 'border border-rose-500/40 bg-rose-950/70 text-rose-200 hover:bg-rose-950'
                : 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white shadow-[0_10px_28px_-8px_rgba(16,185,129,0.55)] hover:brightness-110'
            }`}
          >
            {selectedBlocked ? (
              <>
                <Lock className="h-4 w-4" /> Registration Closed / Blocked
              </>
            ) : selectedIsFull ? (
              <>
                <Ban className="h-4 w-4" /> Event Full
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" /> Register Now (Direct Entry)
              </>
            )}
          </button>
        </form>

        <div className="festive-card rounded-3xl p-5 sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 font-display text-base font-bold text-gold">
              <Calendar className="h-4.5 w-4.5" /> Live Events Availability
            </h3>
            <div className="relative w-full sm:w-56">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-silver/50" />
              <input
                type="text"
                value={eventSearch}
                onChange={(e) => setEventSearch(e.target.value)}
                placeholder="Search EN / தமிழ்..."
                className="w-full rounded-xl border border-white/12 bg-surface-secondary py-2 pl-8 pr-3 text-xs text-white"
              />
            </div>
          </div>

          <div className="mt-4 grid max-h-[500px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
            {filteredEvents.map((ev) => {
              const count = eventCounts.get(ev.id) || 0;
              const isBlocked = globalRegBlocked || !ev.registrationOpen;
              const isFull = ev.capacity !== null && count >= ev.capacity;
              const isMine = registeredEventIds.has(ev.id);
              const isPicked = selectedEvent?.id === ev.id;

              return (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => {
                    setSelectedEventId(ev.id);
                    setTeamMembers([]);
                  }}
                  className={`rounded-2xl border p-3.5 text-left transition ${
                    isPicked
                      ? 'border-gold bg-gold/12 shadow'
                      : 'border-white/8 bg-surface-secondary/60 hover:border-gold/35 hover:bg-surface-secondary'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] font-bold text-gold">
                      #{String(ev.eventNumber).padStart(2, '0')} | {ev.participationType.toUpperCase()}
                    </span>
                    {isMine ? (
                      <span className="rounded-full bg-emerald-950 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        Registered
                      </span>
                    ) : isBlocked ? (
                      <span className="rounded-full bg-rose-950 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                        Reg Blocked
                      </span>
                    ) : isFull ? (
                      <span className="rounded-full bg-amber-950 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                        Full
                      </span>
                    ) : (
                      <span className="rounded-full bg-emerald-950/70 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                        Open
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 text-xs font-semibold leading-snug text-white">
                    {formatEventName(ev, language)}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[10px] text-silver/65">
                    <span>Event: {ev.status.replace('_', ' ').toUpperCase()}</span>
                    {ev.capacity !== null && (
                      <span className="font-mono">
                        {count}/{ev.capacity}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="festive-card rounded-3xl p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-gold">
            <CheckCircle2 className="h-5 w-5 text-emerald-400" /> My Registrations &amp; Attendance IDs
          </h3>
          <span className="font-mono text-xs text-emerald-300">
            {myRegistrations.filter((r) => r.status !== 'rejected').length} Confirmed
          </span>
        </div>

        {myRegistrations.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-white/8 bg-surface-secondary/40 p-6 text-center text-sm text-text-secondary">
            You have not registered for any event yet. Select an open event above to register directly.
          </div>
        ) : (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {myRegistrations.map((reg) => {
              const evt = events.find((e) => e.id === reg.eventId);
              const isRemoved = reg.status === 'rejected';
              const displayEvent = evt
                ? formatEventName(evt, language)
                : formatEventName(
                    { name: reg.eventName || reg.eventId, nameTa: reg.eventNameTa },
                    language
                  );
              const numLabel = String(evt?.eventNumber ?? reg.eventNumber ?? '').padStart(2, '0');
              return (
                <div
                  key={reg.id}
                  className={`rounded-2xl border p-4 ${
                    isRemoved
                      ? 'border-rose-500/30 bg-rose-950/20'
                      : 'border-emerald-500/30 bg-emerald-950/25'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-xs font-bold leading-snug text-gold">
                        EVENT #{numLabel} | {displayEvent}
                      </div>
                      <div className="mt-1 text-base font-bold text-white">
                        {reg.teamName || reg.participantName}
                      </div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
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

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold/25 bg-[#04100c]/85 px-3 py-2">
                    <div>
                      <div className="text-[9px] uppercase tracking-widest text-silver/60">
                        Attendance / Receipt ID
                      </div>
                      <div className="font-mono text-sm font-bold text-gold-soft">
                        {reg.referenceId}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => copyRefId(reg.referenceId)}
                      className="flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-silver hover:border-gold/40 hover:text-white"
                    >
                      <Copy className="h-3 w-3" /> Copy
                    </button>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-silver/70">
                    <span>
                      Attendance:{' '}
                      <strong className="uppercase text-white">
                        {reg.attendanceStatus || 'unmarked'}
                      </strong>
                    </span>
                    <span>{new Date(reg.createdAtIso).toLocaleString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {publicAnnouncements.length > 0 && (
        <div className="festive-card rounded-3xl p-5 sm:p-6">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-gold">
            <Megaphone className="h-5 w-5" /> Official Announcements
          </h3>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {publicAnnouncements.map((ann) => (
              <div
                key={ann.id}
                className="rounded-2xl border border-white/10 bg-surface-secondary/65 p-4"
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-semibold text-white">{ann.title}</h4>
                  <span className="font-mono text-[10px] text-text-secondary">
                    {new Date(ann.createdAtIso).toLocaleDateString()}
                  </span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-silver/85">{ann.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {publishedResults.length > 0 && (
        <div className="festive-card rounded-3xl p-5 sm:p-6">
          <h3 className="flex items-center gap-2 font-display text-lg font-bold text-gold">
            <Award className="h-5 w-5" /> Published Official Results
          </h3>
          <div className="mt-3 grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {publishedResults.map((res) => {
              const evt = events.find((e) => e.id === res.eventId);
              const title = evt ? formatEventName(evt, language) : res.eventId;
              return (
                <div
                  key={res.eventId}
                  className="rounded-2xl border border-gold/30 bg-[#051410]/85 p-4"
                >
                  <div className="font-mono text-[10px] font-bold text-gold">
                    EVENT #{String(evt?.eventNumber ?? '').padStart(2, '0')}
                  </div>
                  <div className="mt-0.5 font-display text-base font-bold leading-snug text-white">
                    {title}
                  </div>
                  <div className="mt-2.5 space-y-1.5">
                    {res.rankings.slice(0, 3).map((r) => (
                      <div
                        key={r.registrationId}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="text-white">
                          <span className="mr-1.5 font-mono text-gold">#{r.rank}</span>
                          {r.displayName}
                        </span>
                        <span className="tabular-nums font-mono text-emerald-300">
                          {r.averageScore} / {r.maxPossibleScore}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {popup && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div
            role="dialog"
            aria-modal="true"
            className={`festive-card festive-fade-up relative w-full max-w-sm rounded-3xl p-6 text-center shadow-2xl ${
              popup.kind === 'success'
                ? 'border border-emerald-400/55 shadow-[0_0_50px_rgba(16,185,129,0.28)]'
                : popup.kind === 'blocked'
                ? 'border border-rose-400/55 shadow-[0_0_50px_rgba(244,63,94,0.28)]'
                : popup.kind === 'already'
                ? 'border border-gold/55 shadow-[0_0_50px_rgba(226,190,90,0.24)]'
                : 'border border-amber-400/55'
            }`}
          >
            <button
              type="button"
              onClick={() => setPopup(null)}
              aria-label="Close popup"
              className="absolute right-4 top-4 rounded-xl border border-white/10 bg-white/5 p-1.5 text-silver hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>

            <div
              className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full border ${
                popup.kind === 'success'
                  ? 'border-emerald-400/50 bg-emerald-950/90 text-emerald-300'
                  : popup.kind === 'blocked'
                  ? 'border-rose-400/50 bg-rose-950/90 text-rose-300'
                  : popup.kind === 'already'
                  ? 'border-gold/50 bg-gold/15 text-gold-soft'
                  : 'border-amber-400/50 bg-amber-950/90 text-amber-300'
              }`}
            >
              {popup.kind === 'success' ? (
                <CheckCircle2 className="h-7 w-7" />
              ) : popup.kind === 'blocked' ? (
                <Lock className="h-7 w-7" />
              ) : (
                <AlertCircle className="h-7 w-7" />
              )}
            </div>

            <h4 className="mt-4 font-display text-xl font-bold text-white">{popup.title}</h4>
            {popup.eventName && (
              <p className="mt-1 font-mono text-xs font-semibold leading-snug text-gold">
                {popup.eventName}
              </p>
            )}
            <p className="mt-2 text-xs leading-relaxed text-silver/85">{popup.message}</p>

            {popup.referenceId && (
              <div className="mt-4 rounded-2xl border border-gold/35 bg-[#04100c] p-3.5">
                {popup.entryLabel && (
                  <div className="text-[11px] font-semibold text-white">{popup.entryLabel}</div>
                )}
                <div className="mt-1 text-[10px] uppercase tracking-widest text-silver/60">
                  Attendance ID
                </div>
                <div className="mt-0.5 font-mono text-lg font-bold text-gold-soft">
                  {popup.referenceId}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (popup?.referenceId) copyRefId(popup.referenceId);
                  }}
                  className="mt-2 inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-medium text-silver hover:border-gold/40 hover:text-white"
                >
                  <Copy className="h-3 w-3" /> Copy ID
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setPopup(null)}
              className="mt-5 w-full rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 py-2.5 text-sm font-bold text-white transition hover:brightness-110"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}