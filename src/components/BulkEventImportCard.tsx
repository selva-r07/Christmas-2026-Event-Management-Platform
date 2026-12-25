import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  LogIn,
  Trash2,
  Upload,
} from 'lucide-react';
import { auth, isFirebaseConfigured } from '../firebase';
import { PRIMARY_ADMIN_EMAIL } from '../data/defaults';
import { usePlatform } from '../context/PlatformContext';
import {
  buildBulkImportPlan,
  buildCurrentExportJson,
  commitBulkImport,
  CSV_TEMPLATE,
  parseBulkImportText,
  type BulkImportPlan,
} from '../utils/bulkEventImport';

function downloadTextFile(filename: string, content: string, mime: string) {
  const payload =
    filename.toLowerCase().endsWith('.csv') && !content.startsWith('\uFEFF')
      ? `\uFEFF${content}`
      : content;
  const blob = new Blob([payload], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function BulkEventImportCard() {
  const { events, registrations, results, session, loginWithGoogle, showToast } = usePlatform();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(() => auth?.currentUser ?? null);
  const [rawText, setRawText] = useState('');
  const [detectedFormat, setDetectedFormat] = useState<'json' | 'csv' | null>(null);
  const [publishToResults, setPublishToResults] = useState(true);
  const [plan, setPlan] = useState<BulkImportPlan | null>(null);
  const [error, setError] = useState('');
  const [pushing, setPushing] = useState(false);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (u) => setFirebaseUser(u));
  }, []);

  const isRealAdmin =
    !isFirebaseConfigured ||
    firebaseUser?.email?.toLowerCase() === PRIMARY_ADMIN_EMAIL.toLowerCase();

  const handlePreview = () => {
    setError('');
    try {
      const { format, inputs } = parseBulkImportText(rawText);
      const nextPlan = buildBulkImportPlan({
        inputs,
        existingEvents: events,
        existingRegistrations: registrations,
        existingResults: results,
        adminEmail: session?.email,
        publishToResults,
      });
      setDetectedFormat(format);
      setPlan(nextPlan);
    } catch (err) {
      setDetectedFormat(null);
      setPlan(null);
      setError(err instanceof Error ? err.message : 'Could not parse input.');
    }
  };

  const handlePush = async () => {
    if (!plan || pushing || !isRealAdmin) return;
    setPushing(true);
    setError('');
    try {
      await commitBulkImport(plan);
      showToast(
        `Pushed: ${plan.totalNewEvents} new event(s), ${plan.totalUpdatedEvents} updated, ${plan.totalNewRegistrations} participant(s) added.`,
        'success'
      );
      setPlan(null);
      setDetectedFormat(null);
      setRawText('');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Push failed. Sign in with Google as Admin and try again.';
      setError(msg);
      showToast(`Import failed: ${msg}`, 'warning');
    } finally {
      setPushing(false);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawText(text);
    setPlan(null);
    setDetectedFormat(null);
    setError('');
    e.target.value = '';
  };

  const handleDownloadTemplate = () => {
    try {
      downloadTextFile('event_import_template.csv', CSV_TEMPLATE, 'text/csv;charset=utf-8');
      showToast('Downloaded CSV template.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? `Template download failed: ${err.message}` : 'Template download failed.',
        'warning'
      );
    }
  };

  const handleExportCurrent = () => {
    try {
      const content = buildCurrentExportJson(events, registrations);
      const stamp = new Date().toISOString().slice(0, 10);
      downloadTextFile(`events_backup_${stamp}.json`, content, 'application/json');
      showToast(`Exported ${events.length} event(s) as reusable JSON.`, 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? `JSON export failed: ${err.message}` : 'JSON export failed.',
        'warning'
      );
    }
  };

  return (
    <div className="festive-card space-y-4 rounded-2xl p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-bold text-gold">
            Bulk Import / Upsert (JSON or CSV)
          </h3>
          <p className="text-xs text-silver/75">
            Creates missing events automatically, skips duplicate participants, and links 1st/2nd/3rd winners. Reusable for any future event.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-surface-secondary px-3 py-1.5 text-xs text-silver hover:border-gold/40 hover:text-white"
          >
            <Download className="h-3.5 w-3.5" /> CSV Template
          </button>
          <button
            type="button"
            onClick={handleExportCurrent}
            className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-surface-secondary px-3 py-1.5 text-xs text-silver hover:border-emerald-400/40 hover:text-emerald-300"
          >
            <Download className="h-3.5 w-3.5" /> Export Current JSON
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg border border-gold/35 bg-gold/10 px-3 py-1.5 text-xs font-semibold text-gold-soft hover:bg-gold/20"
          >
            <Upload className="h-3.5 w-3.5" /> Upload JSON / CSV
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,.csv,application/json,text/csv"
            onChange={(e) => void handleFile(e)}
            className="hidden"
          />
        </div>
      </div>

      {!isRealAdmin && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-950/45 p-3 text-xs text-amber-100">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
            <span>
              Firestore writes require a Google Admin sign-in ({PRIMARY_ADMIN_EMAIL}).
            </span>
          </div>
          <button
            type="button"
            onClick={() => void loginWithGoogle()}
            className="flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1 font-bold text-[#05110d] hover:bg-amber-300"
          >
            <LogIn className="h-3.5 w-3.5" /> Sign in with Google
          </button>
        </div>
      )}

      <textarea
        rows={8}
        value={rawText}
        onChange={(e) => {
          setRawText(e.target.value);
          setPlan(null);
          setDetectedFormat(null);
          setError('');
        }}
        placeholder="Paste JSON ({ ... } or [ ... ]) or CSV rows (with header: Event Name,Tamil Name,Gender,Type,Team Name,Participant,Phone,Email,Attendance,Place,Status)"
        className="w-full rounded-xl border border-white/15 bg-surface-secondary p-3 font-mono text-xs text-white placeholder:text-silver/45"
      />

      <label className="flex items-center gap-2 text-xs text-silver/85">
        <input
          type="checkbox"
          checked={publishToResults}
          onChange={(e) => {
            setPublishToResults(e.target.checked);
            setPlan(null);
          }}
        />
        Publish imported winners live to Public, Projector &amp; Excel exports
      </label>

      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/50 p-3 text-xs text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={handlePreview}
          disabled={!rawText.trim() || pushing}
          className="flex items-center gap-1.5 rounded-xl border border-gold/40 bg-surface-secondary px-4 py-2 text-xs font-semibold text-gold-soft hover:bg-surface-elevated disabled:opacity-50"
        >
          <Eye className="h-4 w-4" /> Preview Changes
        </button>

        {plan && (
          <button
            type="button"
            onClick={() => void handlePush()}
            disabled={pushing || !isRealAdmin}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            {pushing ? 'Pushing...' : 'Push to Firestore'}
          </button>
        )}

        {(rawText || plan) && (
          <button
            type="button"
            disabled={pushing}
            onClick={() => {
              setRawText('');
              setPlan(null);
              setDetectedFormat(null);
              setError('');
            }}
            className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-surface-secondary px-3 py-2 text-xs text-silver hover:text-white disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </button>
        )}
      </div>

      {plan && (
        <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-950/25 p-4 text-xs">
          <div className="font-semibold text-emerald-300">
            [{detectedFormat?.toUpperCase()}] Ready: {plan.totalNewEvents} new event(s) ·{' '}
            {plan.totalUpdatedEvents} updated · {plan.totalNewRegistrations} new registration(s) ·{' '}
            {plan.totalSkippedDuplicates} duplicate(s) skipped
          </div>
          <div className="space-y-1.5">
            {plan.previews.map((item) => (
              <div
                key={item.eventId}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface-secondary/70 px-3 py-2"
              >
                <div>
                  <span
                    className={`mr-2 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase ${
                      item.action === 'create'
                        ? 'bg-emerald-600 text-white'
                        : 'bg-gold/20 text-gold-soft'
                    }`}
                  >
                    {item.action === 'create' ? 'CREATE' : 'UPDATE'}
                  </span>
                  <strong className="text-white">
                    #{String(item.eventNumber).padStart(2, '0')} {item.eventName}
                  </strong>
                </div>
                <div className="text-silver/80">
                  +{item.newParticipants} participant(s)
                  {item.autoCreatedWinners > 0 && ` (+${item.autoCreatedWinners} winner auto-added)`}
                  {item.skippedDuplicates > 0 && ` · ${item.skippedDuplicates} skipped`}
                  {item.winnersSummary.length > 0 && (
                    <span className="ml-2 text-gold-soft">[{item.winnersSummary.join(' | ')}]</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}