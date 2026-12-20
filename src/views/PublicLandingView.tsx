import { useMemo, useState } from 'react';
import {
  Award,
  Ban,
  Calendar,
  Eye,
  EyeOff,
  FileImage,
  Globe,
  KeyRound,
  Lock,
  LogIn,
  Megaphone,
  MonitorPlay,
  Play,
  Search,
  Shield,
  Sparkles,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import type { GenderCategory, UserRole } from '../types/christmas';
import {
  eventMatchesSearch,
  formatEventDescription,
  formatEventName,
  getCommonUiText,
  getLangButtonLabel,
  getModeLabel,
  getNextLanguage,
  getPublicUiText,
  getStatusLabel,
} from '../utils/i18n';

type EventFilter = 'all' | 'open' | 'blocked' | 'individual' | 'team';

export function PublicLandingView() {
  const {
    events,
    registrations,
    announcements,
    results,
    systemControls,
    language,
    setLanguage,
    loginWithRole,
    loginJudgeWithCredentials,
    loginWithGoogle,
    setProjectorMode,
  } = usePlatform();

  const t = getPublicUiText(language, events.length);
  const common = getCommonUiText(language, events.length);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Exclude<UserRole, 'public'>>('participant');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [judgeUserId, setJudgeUserId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [invitationAvailable, setInvitationAvailable] = useState(true);
  const [eventSearch, setEventSearch] = useState('');
  const [eventFilter, setEventFilter] = useState<EventFilter>('all');

  const globalRegBlocked =
    systemControls.fullPlatformPause || systemControls.stoppedFunctions.registrations;

  const globalRegReason = systemControls.fullPlatformPause
    ? systemControls.pauseReason || t.defaultPauseReason
    : systemControls.functionStopReasons.registrations || t.defaultRegClosedReason;

  const eventCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of registrations) {
      if (r.status === 'rejected') continue;
      map.set(r.eventId, (map.get(r.eventId) || 0) + 1);
    }
    return map;
  }, [registrations]);

  const publishedResults = useMemo(
    () => Object.values(results).filter((r) => r.isPublished),
    [results]
  );
  const publicAnnouncements = useMemo(
    () => announcements.filter((a) => a.isPublic),
    [announcements]
  );
  const openEventsCount = useMemo(
    () =>
      globalRegBlocked
        ? 0
        : events.filter((e) => {
            const count = eventCounts.get(e.id) || 0;
            const isFull = e.capacity !== null && count >= e.capacity;
            return e.registrationOpen && !isFull;
          }).length,
    [events, globalRegBlocked, eventCounts]
  );
  const totalParticipants = useMemo(
    () => registrations.filter((r) => r.status !== 'rejected').length,
    [registrations]
  );

  const filteredEvents = useMemo(() => {
    return [...events]
      .sort((a, b) => a.eventNumber - b.eventNumber)
      .filter((evt) => {
        const count = eventCounts.get(evt.id) || 0;
        const isClosed = globalRegBlocked || !evt.registrationOpen;
        const isFull = evt.capacity !== null && count >= evt.capacity;
        if (eventFilter === 'open' && (isClosed || isFull)) return false;
        if (eventFilter === 'blocked' && !isClosed && !isFull) return false;
        if (eventFilter === 'individual' && evt.participationType !== 'individual') return false;
        if (eventFilter === 'team' && evt.participationType !== 'team') return false;
        return eventMatchesSearch(evt, eventSearch);
      });
  }, [events, eventFilter, eventSearch, globalRegBlocked, eventCounts]);

  const handleSpotlightMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  const openAuth = (role: Exclude<UserRole, 'public'> = 'participant') => {
    setSelectedRole(role);
    setAuthError('');
    setPassword('');
    setAuthModalOpen(true);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    if (selectedRole === 'judge') {
      if (!judgeUserId.trim() || !password.trim()) {
        setAuthError(t.errJudgeMissing);
        return;
      }
      const ok = loginJudgeWithCredentials(judgeUserId, password);
      if (ok) {
        setPassword('');
        setAuthModalOpen(false);
      } else {
        setAuthError(t.errJudgeInvalid);
      }
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError(t.errEmailInvalid);
      return;
    }

    if (selectedRole === 'participant') {
      if (!cleanName) {
        setAuthError(t.errNameMissing);
        return;
      }
      loginWithRole('participant', cleanEmail, cleanName);
      setAuthModalOpen(false);
      return;
    }

    loginWithRole('admin', cleanEmail, cleanName || 'Programme Admin');
    setAuthModalOpen(false);
  };

  const statusTone = (status: string) => {
    if (status === 'active') return 'bg-emerald-400';
    if (status === 'paused') return 'bg-amber-400';
    if (status === 'stopped') return 'bg-rose-400';
    return 'bg-silver/45';
  };

  const getGenderLabel = (cat?: GenderCategory) => {
    const isTa = language === 'ta';
    if (cat === 'boys') return isTa ? 'ஆண்கள் மட்டும்' : 'Boys / Men Only';
    if (cat === 'girls') return isTa ? 'பெண்கள் மட்டும்' : 'Girls / Women Only';
    return isTa ? 'அனைவருக்கும்' : 'Open / All';
  };

  const getGenderChipClass = (cat?: GenderCategory) => {
    if (cat === 'boys') return 'border-sky-500/35 bg-sky-950/75 text-sky-300';
    if (cat === 'girls') return 'border-pink-500/35 bg-pink-950/75 text-pink-300';
    return 'border-white/12 bg-white/5 text-silver/75';
  };

  const roleLabel = (r: Exclude<UserRole, 'public'>) => {
    if (r === 'admin') return common.roleAdmin;
    if (r === 'judge') return common.roleJudge;
    return common.roleParticipant;
  };

  const filterLabel = (f: EventFilter) => {
    if (f === 'open') return t.filterOpen;
    if (f === 'blocked') return t.filterBlocked;
    if (f === 'individual') return t.filterIndividual;
    if (f === 'team') return t.filterTeam;
    return t.filterAll;
  };

  return (
    <div className="relative z-10 min-h-screen">
      <header className="sticky top-0 z-30 border-b border-gold/18 bg-[#030908]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl border border-gold/45 bg-gradient-to-br from-emerald-900/90 to-[#051410] text-gold shadow-[0_0_24px_rgba(226,190,90,0.2)] sm:h-10 sm:w-10">
              <Sparkles className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="festive-shimmer-text truncate font-display text-sm font-bold tracking-[0.12em] sm:text-lg">
                {common.brandTitle}
              </h1>
              <p className="hidden text-[11px] tracking-[0.12em] text-silver/70 sm:block">
                {t.subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setLanguage(getNextLanguage(language))}
              title={common.langToggleTitle}
              className="flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-gold/40 bg-gold/15 px-3 py-1.5 text-xs font-bold text-gold-soft transition hover:bg-gold hover:text-[#04100c] active:scale-95"
            >
              <Globe className="h-3.5 w-3.5" />
              <span>{getLangButtonLabel(language)}</span>
            </button>

            <button
              type="button"
              onClick={() => window.dispatchEvent(new Event('xmas26:replay-intro'))}
              title={t.introTitle}
              className="hidden items-center gap-1.5 rounded-xl border border-white/10 bg-surface-secondary/75 px-3 py-2 text-xs font-medium text-silver transition hover:border-gold/40 hover:text-gold-soft md:flex"
            >
              <Play className="h-3.5 w-3.5" /> {t.introBtn}
            </button>
            <button
              type="button"
              onClick={() => setProjectorMode(true)}
              className="hidden items-center gap-1.5 rounded-xl border border-gold/35 bg-surface-secondary/80 px-3 py-2 text-xs font-medium text-gold-soft transition hover:bg-surface-elevated sm:flex"
            >
              <MonitorPlay className="h-4 w-4" />
              <span>{t.projector}</span>
            </button>
            <button
              type="button"
              onClick={() => openAuth('participant')}
              className="flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 px-3.5 py-2 text-xs font-semibold text-white shadow-[0_0_24px_rgba(16,185,129,0.3)] transition hover:brightness-110"
            >
              <LogIn className="h-4 w-4" />
              <span>{t.signIn}</span>
            </button>
          </div>
        </div>
      </header>

      {globalRegBlocked && (
        <div className="border-b border-rose-500/45 bg-rose-950/90 px-4 py-2.5 text-center text-xs font-semibold text-rose-100">
          <span className="inline-flex items-center gap-1.5">
            <Ban className="h-3.5 w-3.5 text-rose-300" />
            {t.allStoppedPrefix} {globalRegReason}
          </span>
        </div>
      )}

      <section className="mx-auto max-w-7xl px-4 pb-10 pt-10 sm:px-6 sm:pt-14">
        <div
          onMouseMove={handleSpotlightMove}
          className="festive-card spotlight-card festive-gold-border rounded-3xl px-6 py-12 text-center sm:px-12 sm:py-16"
        >
          <span
            className={`inline-flex items-center gap-2 rounded-full border px-4 py-1 text-[11px] font-semibold tracking-[0.12em] ${
              globalRegBlocked
                ? 'border-rose-500/40 bg-rose-950/80 text-rose-200'
                : 'border-gold/35 bg-emerald-950/80 text-gold-soft'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                globalRegBlocked ? 'bg-rose-400' : 'animate-pulse bg-emerald-400'
              }`}
            />
            {globalRegBlocked ? t.heroBadgeClosed : t.heroBadgeOpen}
          </span>

          <h2 className="festive-shimmer-text mt-5 font-display text-4xl font-bold tracking-[0.04em] sm:text-6xl">
            {t.heroTitle}
          </h2>

          <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-silver/85 sm:text-base">
            {t.heroDesc}
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => openAuth('participant')}
              className={`rounded-2xl px-7 py-3.5 text-sm font-bold shadow-lg transition hover:scale-[1.02] ${
                globalRegBlocked
                  ? 'border border-rose-500/45 bg-rose-950/80 text-rose-200'
                  : 'bg-gradient-to-r from-gold to-gold-soft text-[#05110d] shadow-[0_12px_30px_-8px_rgba(226,190,90,0.5)]'
              }`}
            >
              {globalRegBlocked ? t.ctaViewRegs : t.ctaRegister}
            </button>
            <button
              type="button"
              onClick={() => openAuth('judge')}
              className="flex items-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-950/60 px-6 py-3.5 text-sm font-semibold text-emerald-200 transition hover:border-emerald-400 hover:bg-emerald-900/60"
            >
              <UserCheck className="h-4 w-4" /> {t.ctaJudge}
            </button>
            <button
              type="button"
              onClick={() => setProjectorMode(true)}
              className="rounded-2xl border border-white/15 bg-surface-secondary/75 px-6 py-3.5 text-sm font-semibold text-silver transition hover:border-gold/45 hover:text-white"
            >
              {t.ctaProjector}
            </button>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-3 border-t border-white/10 pt-8 sm:grid-cols-4">
            <div className="rounded-2xl border border-white/8 bg-[#05130f]/75 p-4">
              <div className="tabular-nums font-display text-2xl font-bold text-gold sm:text-3xl">
                {events.length}
              </div>
              <div className="mt-1 text-[11px] tracking-wider text-silver/65">{t.statEvents}</div>
            </div>
            <div className="rounded-2xl border border-white/8 bg-[#05130f]/75 p-4">
              <div
                className={`tabular-nums font-display text-2xl font-bold sm:text-3xl ${
                  openEventsCount === 0 ? 'text-rose-400' : 'text-emerald-400'
                }`}
              >
                {openEventsCount}
              </div>
              <div className="mt-1 text-[11px] tracking-wider text-silver/65">{t.statOpen}</div>
            </div>
            <div className="rounded-2xl border border-white/8 bg-[#05130f]/75 p-4">
              <div className="tabular-nums font-display text-2xl font-bold text-white sm:text-3xl">
                {totalParticipants}
              </div>
              <div className="mt-1 text-[11px] tracking-wider text-silver/65">
                {t.statRegistered}
              </div>
            </div>
            <div className="rounded-2xl border border-white/8 bg-[#05130f]/75 p-4">
              <div className="tabular-nums font-display text-2xl font-bold text-gold-soft sm:text-3xl">
                {publishedResults.length}
              </div>
              <div className="mt-1 text-[11px] tracking-wider text-silver/65">{t.statResults}</div>
            </div>
          </div>
        </div>
      </section>

      {invitationAvailable && (
        <section className="mx-auto max-w-5xl px-4 pb-10 sm:px-6">
          <div className="mb-4 flex items-center gap-2 text-gold">
            <FileImage className="h-5 w-5" />
            <h3 className="font-display text-xl font-semibold">{t.invitationHeading}</h3>
          </div>
          <div className="festive-card festive-gold-border overflow-hidden rounded-3xl p-3 sm:p-4">
            <img
              src="/invitation.jpg"
              alt={t.invitationAlt}
              onError={() => setInvitationAvailable(false)}
              className="mx-auto max-h-[680px] w-full rounded-2xl object-contain"
            />
          </div>
        </section>
      )}

      {publicAnnouncements.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-10 sm:px-6">
          <div className="mb-4 flex items-center gap-2 text-gold">
            <Megaphone className="h-5 w-5" />
            <h3 className="font-display text-xl font-semibold">{t.announcementsHeading}</h3>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {publicAnnouncements.map((ann) => (
              <div
                key={ann.id}
                onMouseMove={handleSpotlightMove}
                className="festive-card spotlight-card rounded-2xl p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-semibold text-white">{ann.title}</h4>
                  <span className="font-mono text-[11px] text-text-secondary">
                    {new Date(ann.createdAtIso).toLocaleDateString()}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-silver/85">{ann.message}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6">
        <div className="mb-4 flex items-center gap-2 text-gold">
          <Award className="h-5 w-5" />
          <h3 className="font-display text-xl font-semibold">{t.resultsHeading}</h3>
        </div>
        {publishedResults.length === 0 ? (
          <div className="festive-card rounded-2xl p-8 text-center text-sm text-text-secondary">
            {t.noResults}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {publishedResults.map((res) => {
              const evt = events.find((e) => e.id === res.eventId);
              const title = evt ? formatEventName(evt, language) : res.eventId;
              return (
                <div
                  key={res.eventId}
                  onMouseMove={handleSpotlightMove}
                  className="festive-card spotlight-card festive-gold-border rounded-2xl p-5"
                >
                  <div className="font-mono text-xs font-semibold text-gold">
                    {t.eventTag} #{String(evt?.eventNumber ?? '').padStart(2, '0')}
                  </div>
                  <h4 className="mt-1 font-display text-lg font-bold leading-snug text-white">
                    {title}
                  </h4>
                  <div className="mt-4 space-y-2">
                    {res.rankings.slice(0, 3).map((r) => (
                      <div
                        key={r.registrationId}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-sm ${
                          r.rank === 1
                            ? 'border-gold/40 bg-gold/12'
                            : r.rank === 2
                            ? 'border-white/15 bg-white/5'
                            : 'border-amber-700/35 bg-amber-950/25'
                        }`}
                      >
                        <span className="font-semibold text-white">
                          <span className="mr-2 font-mono text-xs text-gold">#{r.rank}</span>
                          {r.displayName}
                        </span>
                        <span className="tabular-nums font-mono text-xs font-semibold text-emerald-300">
                          {r.averageScore} / {r.maxPossibleScore}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-gold">
            <Calendar className="h-5 w-5" />
            <h3 className="font-display text-xl font-semibold">{t.eventsHeading}</h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-silver/50" />
              <input
                type="text"
                value={eventSearch}
                onChange={(e) => setEventSearch(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-44 rounded-xl border border-white/12 bg-surface-secondary/80 py-2 pl-8 pr-3 text-xs text-white placeholder:text-silver/45 sm:w-56"
              />
            </div>

            {(['all', 'open', 'blocked', 'individual', 'team'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setEventFilter(f)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                  eventFilter === f
                    ? 'bg-gold text-[#04100c]'
                    : 'border border-white/10 bg-surface-secondary/70 text-silver/75 hover:text-white'
                }`}
              >
                {filterLabel(f)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredEvents.map((evt) => {
            const count = eventCounts.get(evt.id) || 0;
            const isClosed = globalRegBlocked || !evt.registrationOpen;
            const isFull = evt.capacity !== null && count >= evt.capacity;

            return (
              <div
                key={evt.id}
                onMouseMove={handleSpotlightMove}
                className="festive-card spotlight-card flex flex-col justify-between rounded-2xl p-5 hover:-translate-y-0.5"
              >
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold tracking-wider text-gold">
                      {t.eventTag} {String(evt.eventNumber).padStart(2, '0')}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${getGenderChipClass(
                          evt.genderCategory
                        )}`}
                      >
                        {getGenderLabel(evt.genderCategory)}
                      </span>
                      <span className="rounded-full border border-emerald-500/30 bg-emerald-950/75 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-emerald-300">
                        {getModeLabel(evt.participationType, language)}
                        {evt.participationType === 'team' ? ` · ${t.max} ${evt.maxTeamSize}` : ''}
                      </span>
                    </div>
                  </div>
                  <h4 className="mt-2.5 text-base font-semibold leading-snug text-white">
                    {formatEventName(evt, language)}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">
                    {formatEventDescription(evt, language)}
                  </p>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-white/8 pt-3 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-silver/80">
                    <span className={`h-2 w-2 rounded-full ${statusTone(evt.status)}`} />
                    <span>{getStatusLabel(evt.status, language)}</span>
                  </span>
                  {isClosed ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-rose-950/85 px-2.5 py-0.5 text-[10px] font-bold text-rose-300">
                      <Lock className="h-3 w-3" /> {t.regBlocked}
                    </span>
                  ) : isFull ? (
                    <span className="rounded-full bg-amber-950/85 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                      {t.full}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openAuth('participant')}
                      className="font-semibold text-emerald-300 transition hover:text-emerald-200"
                    >
                      {t.registerLink}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {filteredEvents.length === 0 && (
          <div className="festive-card mt-4 rounded-2xl p-8 text-center text-sm text-text-secondary">
            {t.noMatch}
          </div>
        )}
      </section>

      {authModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
          <div className="festive-card festive-gold-border festive-fade-up w-full max-w-md rounded-3xl p-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-lg font-bold text-gold">{t.modalTitle}</h3>
                <p className="text-[11px] text-silver/65">{t.modalSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                className="rounded-xl border border-white/10 bg-white/5 p-1.5 text-silver hover:text-white"
                aria-label={t.closeLabel}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2">
              {(['participant', 'judge', 'admin'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setSelectedRole(r);
                    setAuthError('');
                    setPassword('');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 text-[11px] font-bold tracking-wide transition ${
                    selectedRole === r
                      ? 'border-gold bg-gold/20 text-gold-soft shadow'
                      : 'border-white/10 bg-surface-secondary/70 text-silver/70 hover:text-white'
                  }`}
                >
                  {r === 'admin' && <Shield className="h-3.5 w-3.5 shrink-0" />}
                  {r === 'judge' && <UserCheck className="h-3.5 w-3.5 shrink-0" />}
                  {r === 'participant' && <Users className="h-3.5 w-3.5 shrink-0" />}
                  <span className="truncate">{roleLabel(r)}</span>
                </button>
              ))}
            </div>

            <form onSubmit={handleLogin} className="mt-5 space-y-3.5">
              {selectedRole === 'judge' ? (
                <>
                  <div>
                    <label className="block text-xs font-medium text-silver/85">
                      {t.judgeUserId}
                    </label>
                    <input
                      type="text"
                      required
                      autoComplete="username"
                      placeholder={t.judgeUserIdPlaceholder}
                      value={judgeUserId}
                      onChange={(e) => {
                        setJudgeUserId(e.target.value);
                        setAuthError('');
                      }}
                      className="mt-1.5 w-full rounded-xl border border-white/15 bg-surface-secondary px-3.5 py-2.5 font-mono text-sm uppercase text-white placeholder:normal-case placeholder:text-silver/40"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-silver/85">{t.password}</label>
                    <div className="relative mt-1.5">
                      <KeyRound className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gold/70" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        placeholder={t.passwordPlaceholder}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          setAuthError('');
                        }}
                        className="w-full rounded-xl border border-white/15 bg-surface-secondary py-2.5 pl-10 pr-10 text-sm text-white placeholder:text-silver/40"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-3 text-silver/70 hover:text-white"
                        aria-label={t.togglePassword}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] leading-relaxed text-emerald-300/85">{t.judgeHelp}</p>
                </>
              ) : (
                <>
                  {selectedRole === 'participant' && (
                    <div>
                      <label className="block text-xs font-medium text-silver/85">
                        {t.fullName}
                      </label>
                      <input
                        type="text"
                        required
                        placeholder={t.fullNamePlaceholder}
                        value={name}
                        onChange={(e) => {
                          setName(e.target.value);
                          setAuthError('');
                        }}
                        className="mt-1.5 w-full rounded-xl border border-white/15 bg-surface-secondary px-3.5 py-2.5 text-sm text-white"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-silver/85">
                      {selectedRole === 'admin' ? t.adminEmail : t.email}
                    </label>
                    <input
                      type="email"
                      required
                      placeholder={t.emailPlaceholder}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setAuthError('');
                      }}
                      className="mt-1.5 w-full rounded-xl border border-white/15 bg-surface-secondary px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>
                </>
              )}

              {authError && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-950/45 px-3.5 py-2.5 text-xs text-rose-200">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-500 py-3 text-sm font-semibold text-white shadow-lg transition hover:brightness-110"
              >
                {t.continueBtn} {roleLabel(selectedRole)}
              </button>
            </form>

            {selectedRole !== 'judge' && (
              <div className="mt-4 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => void loginWithGoogle()}
                  className="w-full rounded-xl border border-gold/30 bg-surface-secondary/80 py-2.5 text-xs font-medium text-gold-soft transition hover:bg-surface-elevated"
                >
                  {t.googleSignIn}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}