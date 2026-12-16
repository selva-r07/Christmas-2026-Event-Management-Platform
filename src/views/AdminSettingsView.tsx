import { FormEvent, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function AdminSettingsView() {
  const {
    firebaseUser,
    adminEmail,
    pendingAdminInviteEmail,
    adminAccessLoading,
    sendAdminInvite,
    cancelAdminInvite,
  } = usePortal();

  const [inviteEmail, setInviteEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const signedInEmail = (firebaseUser?.email ?? '').trim().toLowerCase();
  const currentAdminEmail = adminEmail.trim().toLowerCase();
  const isCurrentAdmin = !!signedInEmail && signedInEmail === currentAdminEmail;

  const handleSendInvite = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    const email = inviteEmail.trim().toLowerCase();
    if (!EMAIL_RE.test(email)) {
      setError('Enter a valid Google email address.');
      return;
    }
    if (email === currentAdminEmail) {
      setError('That email is already the current admin.');
      return;
    }
    setSending(true);
    try {
      await sendAdminInvite(email);
      setInviteEmail('');
      setNotice(
        `Invitation recorded for ${email}. They become the only admin the moment they sign in with Google.`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to send the invitation. Try again.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleCancelInvite = async () => {
    setError(null);
    setNotice(null);
    setCancelling(true);
    try {
      await cancelAdminInvite();
      setNotice('Pending invitation cancelled. Nothing changed.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to cancel the invitation. Try again.'
      );
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <div>
        <span className="text-[12.5px] font-medium text-[#0A84FF]">
          Department · Access Control
        </span>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-on-surface mt-0.5">
          Admin Access
        </h1>
        <p className="text-[13.5px] text-text-secondary max-w-2xl">
          There is one admin at a time. To hand over the admin seat, invite a Google account —
          once they sign in with Google they become the only admin and your account loses admin
          access.
        </p>
      </div>

      {/* Current single admin */}
      <section className="apple-card rounded-[20px] p-5 sm:p-6 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#0A84FF]" />
          <h2 className="text-[16px] font-semibold text-on-surface">Current Admin</h2>
          <span className="ml-1 inline-flex items-center gap-1 rounded-[6px] bg-[#0A84FF]/10 border border-[#0A84FF]/25 px-2 py-0.5 text-[10.5px] font-semibold text-[#0A84FF]">
            <Lock className="w-3 h-3" />
            ONLY ADMIN
          </span>
        </div>
        <p className="text-[13px] text-text-secondary">
          This is the single Google account allowed to enter the admin space. Any other account
          that tries to sign in through the admin login is rejected. The staff login of a batch
          only works while this admin is active.
        </p>
        <div className="apple-surface-inset rounded-[12px] px-3.5 py-2.5 font-mono text-[13px] text-on-surface truncate">
          {adminAccessLoading ? '…' : adminEmail}
        </div>
      </section>

      {/* Verification */}
      <section className="apple-card rounded-[20px] p-5 sm:p-6 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#0A84FF]" />
          <h2 className="text-[16px] font-semibold text-on-surface">Verify Admin Identity</h2>
        </div>
        <p className="text-[12.5px] text-text-secondary">
          Admin access is checked against your verified Google identity, not a sign-in button or a
          local flag. These are the two values the portal compares.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="apple-surface-inset rounded-[12px] px-3.5 py-2.5">
            <span className="block text-[11px] uppercase tracking-wide text-text-secondary">
              Signed in with Google
            </span>
            <span className="block font-mono text-[12.5px] text-on-surface truncate">
              {signedInEmail || '—'}
            </span>
          </div>
          <div className="apple-surface-inset rounded-[12px] px-3.5 py-2.5">
            <span className="block text-[11px] uppercase tracking-wide text-text-secondary">
              Admin in security rules
            </span>
            <span className="block font-mono text-[12.5px] text-on-surface truncate">
              {adminAccessLoading ? '…' : currentAdminEmail}
            </span>
          </div>
        </div>
        <div
          className={`text-[12.5px] inline-flex items-center gap-1.5 ${
            isCurrentAdmin ? 'text-success' : 'text-warning'
          }`}
        >
          {isCurrentAdmin ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>
            {isCurrentAdmin
              ? 'Verified: you are the single admin.'
              : 'Not the current admin — this page is read-only.'}
          </span>
        </div>
        <div className="text-[12px] text-text-secondary">
          Pending invitation:{' '}
          <span className="font-mono text-on-surface">
            {pendingAdminInviteEmail || 'none'}
          </span>
        </div>
      </section>

      {/* Transfer / invite */}
      <section className="apple-card rounded-[20px] p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Send className="w-4 h-4 text-[#0A84FF]" />
            <div>
              <h2 className="text-[16px] font-semibold text-on-surface">Transfer Admin Seat</h2>
              <p className="text-[12.5px] text-text-secondary">
                Invite the next admin with a valid Google email address. Only that exact Google
                account can accept the seat.
              </p>
            </div>
          </div>
        </div>

        {adminAccessLoading ? (
          <div className="apple-surface-inset rounded-[14px] p-6 flex items-center justify-center gap-2 text-[13px] text-text-secondary">
            <Loader2 className="w-4 h-4 motion-safe:animate-spin" />
            <span>Loading admin access…</span>
          </div>
        ) : !isCurrentAdmin ? (
          <p className="text-[12.5px] text-warning inline-flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            Only the current admin can transfer the admin seat.
          </p>
        ) : pendingAdminInviteEmail ? (
          <div className="apple-surface-inset rounded-[14px] px-3.5 py-3.5 flex flex-col gap-3 border border-[#0A84FF]/25">
            <div className="flex items-start justify-between gap-3">
              <span className="min-w-0 inline-flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#0A84FF] shrink-0" />
                <span className="min-w-0">
                  <span className="block font-mono text-[13.5px] text-on-surface truncate">
                    {pendingAdminInviteEmail}
                  </span>
                  <span className="block text-[11.5px] text-text-secondary">
                    Invited · waiting for their Google sign-in
                  </span>
                </span>
              </span>
              <button
                type="button"
                onClick={() => void handleCancelInvite()}
                disabled={cancelling}
                className="apple-btn-secondary min-h-[38px] px-3.5 rounded-[10px] text-[12.5px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-40"
              >
                {cancelling ? (
                  <Loader2 className="w-3.5 h-3.5 motion-safe:animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>Cancel Invitation</span>
              </button>
            </div>
            <p className="text-[12.5px] text-text-secondary">
              The moment{' '}
              <span className="font-mono text-on-surface">{pendingAdminInviteEmail}</span> signs in
              with Google, they become the only admin and your account loses admin access
              immediately.
            </p>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSendInvite(e)} className="flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="new.admin@gmail.com"
                autoComplete="off"
                spellCheck={false}
                className="flex-1 w-full rounded-[11px] bg-black/45 border border-white/[0.12] px-3.5 py-2.5 text-[13.5px] font-mono text-on-surface"
              />
              <button
                type="submit"
                disabled={sending}
                className="apple-btn-primary min-h-[42px] px-5 rounded-[11px] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-40"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 motion-safe:animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>Send Admin Invite</span>
              </button>
            </div>
            <p className="text-[12px] text-text-secondary">
              No email is sent from the portal — the invitation is recorded securely against that
              email address. Tell the person to sign in through the Admin login with this exact
              Google account.
            </p>
          </form>
        )}

        {error && (
          <div className="rounded-[10px] bg-danger/10 border border-danger/30 p-3 text-[12.5px] text-danger">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-[10px] bg-success/10 border border-success/30 p-3 text-[12.5px] text-success inline-flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{notice}</span>
          </div>
        )}
      </section>

      <section className="rounded-[16px] bg-[#0A84FF]/[0.06] border border-[#0A84FF]/20 p-4 text-[12.5px] text-text-secondary flex flex-col gap-1.5">
        <span className="font-semibold text-on-surface">How this works</span>
        <span>
          The single admin email lives in Firestore at{' '}
          <code className="font-mono">adminSettings/access</code> and is enforced by security rules
          on every read and write — not just hidden in the UI.
        </span>
        <span>
          An invited account becomes admin only by signing in with the exact invited Google
          address. Once accepted, the previous admin is locked out instantly.
        </span>
        <span>
          Staff sign-in still works only for the staff the admin assigned to a batch, and only
          while that admin is active.
        </span>
        <span>
          Signed in as <span className="font-mono">{firebaseUser?.email ?? '—'}</span>.
        </span>
      </section>
    </div>
  );
}
