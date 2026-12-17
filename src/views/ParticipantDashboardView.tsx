import { useState } from 'react';
import { Award, CheckCircle2, Clock, Plus, Receipt, XCircle } from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import type { EventRecord, GenderCategory } from '../types/christmas';

type EventWithGender = EventRecord & {
  genderCategory?: GenderCategory;
};

export function ParticipantDashboardView() {
  const { session, events, registrations, results, announcements, createRegistration } = usePlatform();
  const typedEvents = events as EventWithGender[];

  const [selectedEventId, setSelectedEventId] = useState(typedEvents[0]?.id || 'evt_01');
  const [participantGender, setParticipantGender] = useState<'male' | 'female' | ''>('');
  const [genderError, setGenderError] = useState('');
  const [phone, setPhone] = useState('');
  const [teamName, setTeamName] = useState('');
  const [teamMembersText, setTeamMembersText] = useState('');

  const selectedEvent = typedEvents.find((e) => e.id === selectedEventId);
  const myRegs = registrations.filter(
    (r) => r.participantEmail.toLowerCase() === (session?.email || '').toLowerCase()
  );
  const publishedResults = Object.values(results).filter((r) => r.isPublished);

  const getGenderLabel = (cat?: GenderCategory) => {
    if (cat === 'boys') return 'Boys Only';
    if (cat === 'girls') return 'Girls Only';
    return 'Open / Mixed';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setGenderError('');
    if (!session || !selectedEvent) return;

    if (!participantGender) {
      setGenderError('Please select your gender before registering.');
      return;
    }

    if (selectedEvent.genderCategory === 'boys' && participantGender !== 'male') {
      setGenderError('This event is for Boys Only.');
      return;
    }

    if (selectedEvent.genderCategory === 'girls' && participantGender !== 'female') {
      setGenderError('This event is for Girls Only.');
      return;
    }

    const members = teamMembersText
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean)
      .map((name) => ({ name }));

    const created = createRegistration({
      eventId: selectedEvent.id,
      participantName: session.name,
      participantEmail: session.email,
      phone,
      teamName: selectedEvent.participationType === 'team' ? teamName : undefined,
      teamMembers: selectedEvent.participationType === 'team' ? members : undefined,
    });
    if (created) {
      setPhone('');
      setTeamName('');
      setTeamMembersText('');
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Adaptive Registration Form */}
        <div className="festive-card rounded-2xl p-6">
          <h2 className="font-display text-lg font-bold text-gold">Register for an Event</h2>
          <p className="mt-1 text-xs text-text-secondary">
            Form adapts automatically to Individual or Team participation rules.
          </p>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs text-silver/80">Select Official Event</label>
              <select
                value={selectedEventId}
                onChange={(e) => {
                  setSelectedEventId(e.target.value);
                  setGenderError('');
                }}
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2.5 text-sm text-white"
              >
                {typedEvents.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    #{String(ev.eventNumber).padStart(2, '0')} — {ev.name} ({ev.participationType.toUpperCase()} · {getGenderLabel(ev.genderCategory)})
                  </option>
                ))}
              </select>
            </div>

            {selectedEvent && (
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/40 p-3 text-xs text-emerald-200">
                <div className="flex flex-wrap items-center gap-2">
                  <span>
                    Mode: <strong className="uppercase">{selectedEvent.participationType}</strong>
                    {selectedEvent.participationType === 'team' && ` (Max ${selectedEvent.maxTeamSize} members)`}
                  </span>
                  <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] uppercase text-gold">
                    {getGenderLabel(selectedEvent.genderCategory)}
                  </span>
                </div>
                <div className="mt-1 text-silver/75">{selectedEvent.eligibilityNote}</div>
              </div>
            )}

            <div>
              <label className="block text-xs text-silver/80">Participant Gender</label>
              <select
                required
                value={participantGender}
                onChange={(e) => {
                  setParticipantGender(e.target.value as 'male' | 'female' | '');
                  setGenderError('');
                }}
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2.5 text-sm text-white"
              >
                <option value="">-- Select Gender --</option>
                <option value="male">Male (Boys)</option>
                <option value="female">Female (Girls)</option>
              </select>
            </div>

            {genderError && (
              <div className="rounded-xl border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-300">
                {genderError}
              </div>
            )}

            <div>
              <label className="block text-xs text-silver/80">Contact Phone Number</label>
              <input
                type="tel"
                required
                placeholder="+91 98765 43210"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2.5 text-sm text-white"
              />
            </div>

            {selectedEvent?.participationType === 'team' && (
              <>
                <div>
                  <label className="block text-xs text-silver/80">Team Name</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter your team name"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2.5 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs text-silver/80">Team Members (comma-separated names)</label>
                  <input
                    type="text"
                    required
                    placeholder="Member 1, Member 2, Member 3"
                    value={teamMembersText}
                    onChange={(e) => setTeamMembersText(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2.5 text-sm text-white"
                  />
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={!selectedEvent?.registrationOpen}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              Submit Registration
            </button>
          </form>
        </div>

        {/* My Registrations & Receipts */}
        <div className="festive-card rounded-2xl p-6">
          <div className="flex items-center gap-2 text-gold">
            <Receipt className="h-5 w-5" />
            <h2 className="font-display text-lg font-bold">My Registrations &amp; Receipts</h2>
          </div>
          {myRegs.length === 0 ? (
            <p className="mt-4 text-sm text-text-secondary">
              You have not registered for any events yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {myRegs.map((reg) => {
                const evt = typedEvents.find((e) => e.id === reg.eventId);
                return (
                  <div key={reg.id} className="rounded-xl border border-white/10 bg-surface-secondary/70 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-gold">{reg.referenceId}</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                          reg.status === 'approved'
                            ? 'bg-emerald-950 text-emerald-300'
                            : reg.status === 'rejected'
                              ? 'bg-red-950 text-red-300'
                              : 'bg-amber-950 text-amber-300'
                        }`}
                      >
                        {reg.status === 'approved' && <CheckCircle2 className="h-3 w-3" />}
                        {reg.status === 'rejected' && <XCircle className="h-3 w-3" />}
                        {reg.status === 'pending' && <Clock className="h-3 w-3" />}
                        {reg.status}
                      </span>
                    </div>
                    <div className="mt-1.5 text-sm font-semibold text-white">{evt?.name}</div>
                    {reg.teamName && (
                      <div className="mt-1 text-xs text-silver/80">Team: {reg.teamName}</div>
                    )}
                    {reg.reviewNote && (
                      <div className="mt-1 text-xs text-text-secondary">Admin Note: {reg.reviewNote}</div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Announcements & Published Results */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="festive-card rounded-2xl p-6">
          <h3 className="font-display text-base font-bold text-gold">Latest Announcements</h3>
          <div className="mt-3 space-y-3">
            {announcements.map((a) => (
              <div key={a.id} className="rounded-xl bg-surface-secondary/60 p-3.5">
                <div className="text-sm font-semibold text-white">{a.title}</div>
                <p className="mt-1 text-xs text-silver/80">{a.message}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="festive-card rounded-2xl p-6">
          <div className="flex items-center gap-2 text-gold">
            <Award className="h-5 w-5" />
            <h3 className="font-display text-base font-bold">Published Results</h3>
          </div>
          {publishedResults.length === 0 ? (
            <p className="mt-3 text-xs text-text-secondary">
              Results will appear here once approved and published by the Admin.
            </p>
          ) : (
            <div className="mt-3 space-y-3">
              {publishedResults.map((res) => {
                const evt = typedEvents.find((e) => e.id === res.eventId);
                return (
                  <div key={res.eventId} className="rounded-xl bg-surface-secondary/60 p-3.5">
                    <div className="text-sm font-semibold text-white">{evt?.name}</div>
                    <div className="mt-2 space-y-1 text-xs">
                      {res.rankings.slice(0, 3).map((r) => (
                        <div key={r.registrationId} className="flex justify-between text-silver">
                          <span>#{r.rank} {r.displayName}</span>
                          <span className="font-mono text-emerald-400">{r.averageScore}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}