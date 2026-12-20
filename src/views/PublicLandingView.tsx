import { useState } from 'react';
import {
  Award,
  Calendar,
  Eye,
  EyeOff,
  FileImage,
  KeyRound,
  LogIn,
  Megaphone,
  MonitorPlay,
  Shield,
  Sparkles,
  Users,
} from 'lucide-react';
import { usePlatform } from '../context/PlatformContext';
import type { UserRole } from '../types/christmas';

export function PublicLandingView() {
  const {
    events,
    announcements,
    results,
    judges,
    systemControls,
    loginWithRole,
    loginWithGoogle,
    setProjectorMode,
  } = usePlatform();

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [selectedRole, setSelectedRole] = useState<Exclude<UserRole, 'public'>>('participant');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [invitationAvailable, setInvitationAvailable] = useState(true);

  const publishedResults = Object.values(results).filter((r) => r.isPublished);
  const publicAnnouncements = announcements.filter((a) => a.isPublic);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    const cleanEmail = email.trim().toLowerCase();
    const cleanName = name.trim();
    const cleanPassword = password.trim();

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError('Please enter a valid email address.');
      return;
    }

    if (selectedRole === 'participant') {
      if (!cleanName) {
        setAuthError('Please enter your full name.');
        return;
      }
      loginWithRole('participant', cleanEmail, cleanName);
      setAuthModalOpen(false);
      return;
    }

    if (selectedRole === 'judge') {
      const matchedJudge = judges.find((j) => j.email.toLowerCase() === cleanEmail);
      if (!matchedJudge) {
        setAuthError('This email is not registered as an assigned Judge.');
        return;
      }
      if (!matchedJudge.password) {
        setAuthError('No password set for this Judge yet. Ask Admin to set one in Judge Management.');
        return;
      }
      if (cleanPassword !== matchedJudge.password.trim()) {
        setAuthError('Incorrect Judge password. Please check with the Admin.');
        return;
      }
      loginWithRole('judge', cleanEmail, matchedJudge.name, matchedJudge.id);
      setPassword('');
      setAuthModalOpen(false);
      return;
    }

    loginWithRole('admin', cleanEmail, cleanName || 'Programme Admin');
    setAuthModalOpen(false);
  };

  return (
    <div className="relative z-10 min-h-screen">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-gold/20 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-gold/40 bg-emerald-950/80 text-gold">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-display text-base font-bold tracking-wider text-gold sm:text-lg">
                CHRISTMAS 2026
              </h1>
              <p className="text-[11px] uppercase tracking-widest text-silver/75">
                Event Management &amp; Judging Platform
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setProjectorMode(true)}
              className="flex items-center gap-2 rounded-lg border border-gold/35 bg-surface-secondary px-3 py-2 text-xs font-medium text-gold-soft hover:bg-surface-elevated"
            >
              <MonitorPlay className="h-4 w-4" />
              <span className="hidden sm:inline">Projector Display</span>
            </button>
            <button
              onClick={() => {
                setAuthError('');
                setPassword('');
                setAuthModalOpen(true);
              }}
              className="flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-lg hover:bg-emerald-500"
            >
              <LogIn className="h-4 w-4" />
              Sign In
            </button>
          </div>
        </div>
      </header>

      {systemControls.fullPlatformPause && (
        <div className="border-b border-amber-500/40 bg-amber-950/80 px-4 py-2.5 text-center text-xs font-medium text-amber-200">
          Platform Notice: Operations are temporarily paused by Admin ({systemControls.pauseReason || 'Maintenance'}). Public viewing remains available.
        </div>
      )}

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-4 pb-10 pt-12 sm:px-6">
        <div className="festive-card festive-gold-border rounded-3xl p-8 text-center sm:p-12">
          <span className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-emerald-950/70 px-3.5 py-1 text-xs font-medium uppercase tracking-widest text-gold-soft">
            <Sparkles className="h-3.5 w-3.5" /> Official 23-Event Programme
          </span>
          <h2 className="festive-shimmer-text mt-4 font-display text-3xl font-bold tracking-wide sm:text-5xl">
            Christmas 2026 Celebrations
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-silver/80 sm:text-base">
            Register individually or as a team, receive your instant Attendance ID, and view official results live.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => {
                setSelectedRole('participant');
                setAuthError('');
                setPassword('');
                setAuthModalOpen(true);
              }}
              className="rounded-xl bg-gold px-6 py-3 text-sm font-bold text-background shadow-lg hover:bg-gold-soft"
            >
              Participant Sign In &amp; Register
            </button>
            <button
              onClick={() => setProjectorMode(true)}
              className="rounded-xl border border-silver/30 bg-surface-secondary/80 px-6 py-3 text-sm font-semibold text-silver hover:border-gold/50"
            >
              Open Live Projector Screen
            </button>
          </div>
        </div>
      </section>

      {/* Official Invitation — Auto-hides if public/invitation.jpg is not uploaded yet */}
      {invitationAvailable && (
        <section className="mx-auto max-w-5xl px-4 pb-10 sm:px-6">
          <div className="mb-4 flex items-center gap-2 text-gold">
            <FileImage className="h-5 w-5" />
            <h3 className="font-display text-xl font-semibold">Official Event Invitation</h3>
          </div>
          <div className="festive-card festive-gold-border overflow-hidden rounded-3xl p-3 sm:p-4">
            <img
              src="/invitation.jpg"
              alt="Christmas 2026 Official Invitation"
              onError={() => setInvitationAvailable(false)}
              className="mx-auto max-h-[680px] w-full rounded-2xl object-contain"
            />
          </div>
        </section>
      )}

      {/* Admin Public Announcements (Only shown when Admin posts one) */}
      {publicAnnouncements.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-10 sm:px-6">
          <div className="mb-4 flex items-center gap-2 text-gold">
            <Megaphone className="h-5 w-5" />
            <h3 className="font-display text-xl font-semibold">Official Announcements</h3>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {publicAnnouncements.map((ann) => (
              <div key={ann.id} className="festive-card rounded-2xl p-5">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-semibold text-white">{ann.title}</h4>
                  <span className="font-mono text-[11px] text-text-secondary">
                    {new Date(ann.createdAtIso).toLocaleDateString()}
                  </span>
                </div>
                <p className="mt-2 text-sm text-silver/85">{ann.message}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Approved Public Results */}
      <section className="mx-auto max-w-7xl px-4 pb-10 sm:px-6">
        <div className="mb-4 flex items-center gap-2 text-gold">
          <Award className="h-5 w-5" />
          <h3 className="font-display text-xl font-semibold">Published Official Results</h3>
        </div>
        {publishedResults.length === 0 ? (
          <div className="festive-card rounded-2xl p-6 text-center text-sm text-text-secondary">
            No results have been officially published yet.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {publishedResults.map((res) => {
              const evt = events.find((e) => e.id === res.eventId);
              return (
                <div key={res.eventId} className="festive-card festive-gold-border rounded-2xl p-5">
                  <div className="font-mono text-xs text-gold">EVENT #{evt?.eventNumber}</div>
                  <h4 className="mt-1 font-display text-lg font-bold text-white">{evt?.name}</h4>
                  <div className="mt-3 space-y-2">
                    {res.rankings.slice(0, 3).map((r) => (
                      <div
                        key={r.registrationId}
                        className="flex items-center justify-between rounded-lg bg-surface-secondary/70 px-3 py-2 text-sm"
                      >
                        <span className="font-medium text-white">
                          #{r.rank} {r.displayName}
                        </span>
                        <span className="font-mono text-xs text-emerald-400">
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

      {/* 23 Official Events Directory */}
      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-gold">
            <Calendar className="h-5 w-5" />
            <h3 className="font-display text-xl font-semibold">23 Official Events Programme</h3>
          </div>
          <span className="font-mono text-xs text-silver/70">Total: {events.length} Events</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {events.map((evt) => (
            <div key={evt.id} className="festive-card flex flex-col justify-between rounded-2xl p-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-gold">
                    EVENT {String(evt.eventNumber).padStart(2, '0')}
                  </span>
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-950/70 px-2.5 py-0.5 text-[11px] uppercase text-emerald-300">
                    {evt.participationType}
                  </span>
                </div>
                <h4 className="mt-2 font-semibold text-white">{evt.name}</h4>
                <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">{evt.description}</p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
                <span className="text-silver/80">
                  Status: <strong className="uppercase text-gold-soft">{evt.status.replace('_', ' ')}</strong>
                </span>
                <span className={evt.registrationOpen ? 'text-emerald-400' : 'text-amber-400'}>
                  {evt.registrationOpen ? 'Registration Open' : 'Closed'}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Role Sign-In Modal */}
      {authModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="festive-card festive-gold-border w-full max-w-md rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-gold">Sign In to Christmas 2026</h3>
              <button
                onClick={() => setAuthModalOpen(false)}
                className="text-xs text-text-secondary hover:text-white"
              >
                Close
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-2">
              {(['participant', 'judge', 'admin'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setSelectedRole(r);
                    setAuthError('');
                    setPassword('');
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-semibold uppercase ${
                    selectedRole === r
                      ? 'border-gold bg-gold/20 text-gold-soft'
                      : 'border-white/10 bg-surface-secondary text-silver/75'
                  }`}
                >
                  {r === 'admin' && <Shield className="h-3.5 w-3.5" />}
                  {r === 'participant' && <Users className="h-3.5 w-3.5" />}
                  {r}
                </button>
              ))}
            </div>

            <form onSubmit={handleLogin} className="mt-4 space-y-3">
              {selectedRole === 'participant' && (
                <div>
                  <label className="block text-xs text-silver/80">Full Name</label>
                  <input
                    type="text"
                    required
                    placeholder="Enter your full name"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setAuthError('');
                    }}
                    className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2.5 text-sm text-white"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs text-silver/80">
                  {selectedRole === 'judge'
                    ? 'Registered Judge Email'
                    : selectedRole === 'admin'
                    ? 'Authorized Admin Email'
                    : 'Email Address'}
                </label>
                <input
                  type="email"
                  required
                  placeholder="Enter your email address"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setAuthError('');
                  }}
                  className="mt-1 w-full rounded-xl border border-white/15 bg-surface-secondary px-3 py-2.5 text-sm text-white"
                />
              </div>

              {selectedRole === 'judge' && (
                <div>
                  <label className="block text-xs text-silver/80">Admin-Assigned Password</label>
                  <div className="relative mt-1">
                    <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gold/70" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      placeholder="Enter your judge password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setAuthError('');
                      }}
                      className="w-full rounded-xl border border-white/15 bg-surface-secondary py-2.5 pl-9 pr-10 text-sm text-white"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 text-silver/70 hover:text-white"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              )}

              {authError && (
                <div className="rounded-xl border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-300">
                  {authError}
                </div>
              )}

              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-semibold text-white hover:bg-emerald-500"
              >
                Sign In as {selectedRole.toUpperCase()}
              </button>
            </form>

            {selectedRole !== 'judge' && (
              <div className="mt-4 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => void loginWithGoogle()}
                  className="w-full rounded-xl border border-gold/30 bg-surface-secondary py-2.5 text-xs font-medium text-gold-soft hover:bg-surface-elevated"
                >
                  Sign In with Firebase Google Auth
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}