import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  Lock,
  Mail,
  Plus,
  Save,
  ShieldCheck,
  Trash2,
  Users,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function AdminSettingsView() {
  const {
    firebaseUser,
    rootAdminEmail,
    isRootAdminAccount,
    companionAdminEmails,
    adminEmailsLoading,
    saveCompanionAdminEmails,
  } = usePortal();

  const [draft, setDraft] = useState<string[]>([]);
  const [newEmail, setNewEmail] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(companionAdminEmails);
    setDirty(false);
  }, [companionAdminEmails]);

  const addEmail = () => {
    const email = newEmail.trim().toLowerCase();
    setError(null);
    if (!email) return;
    if (!EMAIL_RE.test(email)) {
      setError('Enter a valid Google email address.');
      return;
    }
    if (email === rootAdminEmail.toLowerCase()) {
      setError('The root admin is always included and cannot be added again.');
      return;
    }
    if (draft.includes(email)) {
      setError('That email is already a companion admin.');
      return;
    }
    setDraft((prev) => [...prev, email]);
    setNewEmail('');
    setDirty(true);
  };

  const removeEmail = (email: string) => {
    setDraft((prev) => prev.filter((e) => e !== email));
    setDirty(true);
    setError(null);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!isRootAdminAccount || !dirty) return;
    setSaving(true);
    setError(null);
    try {
      await saveCompanionAdminEmails(draft);
      setDirty(false);
    } catch {
      setError('Unable to save the admin list. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <div>
        <span className="text-[12.5px] font-medium text-[#0A84FF]">
          Department · Access Control
        </span>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-on-surface mt-0.5">
          Admin Settings
        </h1>
        <p className="text-[13.5px] text-text-secondary max-w-2xl">
          Control who can enter the admin space. Companion admins share the same powers as the
          root admin across every batch.
        </p>
      </div>

      {/* Root admin */}
      <section className="apple-card rounded-[20px] p-5 sm:p-6 flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-[#0A84FF]" />
          <h2 className="text-[16px] font-semibold text-on-surface">Root Admin</h2>
          <span className="ml-1 inline-flex items-center gap-1 rounded-[6px] bg-[#0A84FF]/10 border border-[#0A84FF]/25 px-2 py-0.5 text-[10.5px] font-semibold text-[#0A84FF]">
            <Lock className="w-3 h-3" />
            LOCKED
          </span>
        </div>
        <p className="text-[13px] text-text-secondary">
          This account is fixed in the security rules and cannot be changed from the app. It is
          the only account allowed to edit the companion list.
        </p>
        <div className="apple-surface-inset rounded-[12px] px-3.5 py-2.5 font-mono text-[13px] text-on-surface">
          {rootAdminEmail}
        </div>
        {!isRootAdminAccount && (
          <p className="text-[12.5px] text-warning inline-flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5" />
            You are signed in as a companion admin. Only the root admin can change this list.
          </p>
        )}
      </section>

      {/* Companion admins */}
      <section className="apple-card rounded-[20px] p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-[#0A84FF]" />
            <div>
              <h2 className="text-[16px] font-semibold text-on-surface">Companion Admins</h2>
              <p className="text-[12.5px] text-text-secondary">
                Google accounts that get full admin access, identical to the root admin.
              </p>
            </div>
          </div>
          <span className="shrink-0 text-[12px] font-mono text-text-secondary">
            {adminEmailsLoading ? '…' : `${draft.length} added`}
          </span>
        </div>

        {adminEmailsLoading ? (
          <div className="apple-surface-inset rounded-[14px] p-6 flex items-center justify-center gap-2 text-[13px] text-text-secondary">
            <Loader2 className="w-4 h-4 motion-safe:animate-spin" />
            <span>Loading admin list…</span>
          </div>
        ) : draft.length === 0 ? (
          <div className="apple-surface-inset rounded-[14px] p-6 text-center text-[13px] text-text-secondary">
            No companion admins yet. Only {rootAdminEmail} can enter admin.
          </div>
        ) : (
          <ul className="flex flex-col gap-2">
            {draft.map((email) => (
              <li
                key={email}
                className="apple-surface-inset rounded-[12px] px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <span className="min-w-0 inline-flex items-center gap-2">
                  <Mail className="w-3.5 h-3.5 text-[#0A84FF] shrink-0" />
                  <span className="font-mono text-[13px] text-on-surface truncate">{email}</span>
                </span>
                {isRootAdminAccount && (
                  <button
                    type="button"
                    onClick={() => removeEmail(email)}
                    className="p-1.5 rounded-[8px] text-text-secondary hover:text-danger hover:bg-white/[0.07] shrink-0"
                    aria-label={`Remove ${email}`}
                    title="Remove companion admin"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}

        {isRootAdminAccount ? (
          <form onSubmit={(e) => void handleSave(e)} className="flex flex-col gap-3 pt-1">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <input
                type="email"
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="companion.admin@loyolacollege.edu"
                className="flex-1 w-full rounded-[11px] bg-black/45 border border-white/[0.12] px-3.5 py-2.5 text-[13.5px] font-mono text-on-surface"
              />
              <button
                type="button"
                onClick={addEmail}
                className="apple-btn-secondary min-h-[42px] px-4 rounded-[11px] text-[13px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </div>

            {error && (
              <div className="rounded-[10px] bg-danger/10 border border-danger/30 p-3 text-[12.5px] text-danger">
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
              <span className="text-[12px] text-text-secondary">
                {dirty ? 'Unsaved changes to the admin list.' : 'Admin list synced.'}
              </span>
              <button
                type="submit"
                disabled={saving || !dirty}
                className="apple-btn-primary min-h-[42px] px-5 rounded-[11px] text-[13.5px] font-semibold inline-flex items-center gap-2 disabled:opacity-40"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 motion-safe:animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>Save Admin List</span>
              </button>
            </div>
          </form>
        ) : (
          <p className="text-[12.5px] text-text-secondary inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            Read-only. Ask the root admin to add or remove companion admins.
          </p>
        )}
      </section>

      <section className="rounded-[16px] bg-[#0A84FF]/[0.06] border border-[#0A84FF]/20 p-4 text-[12.5px] text-text-secondary flex flex-col gap-1.5">
        <span className="font-semibold text-on-surface">How this works</span>
        <span>
          The list is stored in Firestore at <code className="font-mono">adminSettings/allowlist</code>{' '}
          and enforced by security rules — not just hidden in the UI.
        </span>
        <span>
          A newly added admin must <strong className="text-on-surface">sign out and sign back in</strong>{' '}
          before the admin space opens for them.
        </span>
        <span>
          Signed in as <span className="font-mono">{firebaseUser?.email ?? '—'}</span>.
        </span>
      </section>
    </div>
  );
}
