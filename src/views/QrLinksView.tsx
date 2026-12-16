import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  Power,
  QrCode,
  RefreshCw,
} from 'lucide-react';
import { AppleModal } from '../components/AppleModal';
import { usePortal } from '../context/PortalContext';

export function QrLinksView() {
  const {
    activeBatch,
    reviews,
    toggleBatchRegistrationLink,
    toggleReviewSubmissionLink,
    showToast,
  } = usePortal();

  const [qrModal, setQrModal] = useState<{ title: string; url: string; isOpen: boolean } | null>(
    null
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!activeBatch) return null;

  const buildUrl = (token: string) => {
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}?link=${encodeURIComponent(token)}`;
  };

  const handleCopy = (key: string, token: string) => {
    const url = buildUrl(token);
    void navigator.clipboard.writeText(url);
    setCopiedKey(key);
    showToast('Temporary link copied to clipboard', 'success');
    window.setTimeout(() => setCopiedKey(null), 2000);
  };

  const regUrl = buildUrl(activeBatch.registrationLinkToken);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <span className="text-[12.5px] font-medium text-[#0A84FF]">
          {activeBatch.name} · Temporary Student Access
        </span>
        <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-on-surface mt-0.5">
          QR &amp; Temporary Link Control
        </h1>
        <p className="text-[13.5px] text-text-secondary max-w-3xl">
          QR self-registration is <strong className="text-on-surface">optional</strong> — you can also add students manually from the Students roster. Turn links ON only during scheduled registration or review submission windows, then turn them OFF immediately afterward.
        </p>
      </div>

      {/* Batch Registration Link Card */}
      <section className="apple-card rounded-[20px] p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex flex-col gap-2 max-w-2xl">
          <div className="flex items-center gap-2.5">
            <span className="text-[17px] font-semibold text-on-surface">
              Batch Student Registration Link
            </span>
            <span
              className={`text-[12px] font-semibold ${
                activeBatch.registrationLinkOpen ? 'text-success' : 'text-text-secondary'
              }`}
            >
              · {activeBatch.registrationLinkOpen ? 'OPEN (ON)' : 'CLOSED (OFF)'}
            </span>
          </div>
          <p className="text-[13.5px] text-text-secondary">
            Students sign in with their official Loyola College Google account. Their Name and Registration Number are prefilled and locked read-only while they confirm contact and project details.
          </p>
          <code className="text-[12px] font-mono text-text-secondary bg-black/45 border border-white/[0.08] px-3 py-2 rounded-[10px] truncate">
            {regUrl}
          </code>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              void toggleBatchRegistrationLink(
                activeBatch.id,
                !activeBatch.registrationLinkOpen
              )
            }
            className={`inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-[10px] text-[13px] font-semibold transition-colors ${
              activeBatch.registrationLinkOpen
                ? 'bg-danger/20 text-danger border border-danger/30 hover:bg-danger/30'
                : 'apple-btn-primary'
            }`}
          >
            <Power className="w-4 h-4" />
            <span>
              {activeBatch.registrationLinkOpen ? 'Turn OFF Link' : 'Turn ON Link'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleCopy('reg', activeBatch.registrationLinkToken)}
            className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-[10px] text-[13px] font-medium"
          >
            {copiedKey === 'reg' ? (
              <Check className="w-4 h-4 text-success" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            <span>Copy Link</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setQrModal({
                title: `${activeBatch.name} · Registration QR`,
                url: regUrl,
                isOpen: activeBatch.registrationLinkOpen,
              })
            }
            className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-[10px] text-[13px] font-medium"
          >
            <QrCode className="w-4 h-4" />
            <span>View QR</span>
          </button>

          <button
            type="button"
            onClick={() =>
              void toggleBatchRegistrationLink(
                activeBatch.id,
                activeBatch.registrationLinkOpen,
                true
              )
            }
            title="Regenerate temporary link token"
            className="apple-btn-secondary inline-flex items-center justify-center min-h-[40px] px-3 rounded-[10px]"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Per-Review Submission Links */}
      <section className="flex flex-col gap-3">
        <h2 className="text-[17px] font-semibold text-on-surface">
          Review Submission Links ({reviews.length})
        </h2>

        {reviews.length === 0 ? (
          <div className="apple-card rounded-[16px] p-6 text-[13.5px] text-text-secondary">
            Create reviews in Reviews &amp; Forms to generate temporary review submission QR links.
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {reviews.map((rev) => {
              const revUrl = buildUrl(rev.submissionLinkToken);
              return (
                <article
                  key={rev.id}
                  className="apple-card rounded-[18px] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-[16px] font-semibold text-on-surface">
                        {rev.title}
                      </span>
                      <span className="text-[12px] font-mono text-text-secondary">
                        {rev.scheduledDate || 'Unscheduled'}
                      </span>
                      <span
                        className={`text-[12px] font-semibold ${
                          rev.submissionLinkOpen ? 'text-success' : 'text-text-secondary'
                        }`}
                      >
                        · {rev.submissionLinkOpen ? 'OPEN (ON)' : 'CLOSED (OFF)'}
                      </span>
                    </div>
                    <code className="text-[11.5px] font-mono text-text-secondary truncate">
                      {revUrl}
                    </code>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void toggleReviewSubmissionLink(
                          activeBatch.id,
                          rev.id,
                          !rev.submissionLinkOpen
                        )
                      }
                      className={`inline-flex items-center gap-1.5 min-h-[38px] px-3.5 rounded-[10px] text-[12.5px] font-semibold ${
                        rev.submissionLinkOpen
                          ? 'bg-danger/20 text-danger border border-danger/30'
                          : 'apple-btn-primary'
                      }`}
                    >
                      <Power className="w-3.5 h-3.5" />
                      <span>{rev.submissionLinkOpen ? 'Turn OFF' : 'Turn ON'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(rev.id, rev.submissionLinkToken)}
                      className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-[10px] text-[12.5px] font-medium"
                    >
                      {copiedKey === rev.id ? (
                        <Check className="w-3.5 h-3.5 text-success" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      <span>Copy</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setQrModal({
                          title: `${activeBatch.name} · ${rev.title} QR`,
                          url: revUrl,
                          isOpen: rev.submissionLinkOpen,
                        })
                      }
                      className="apple-btn-secondary inline-flex items-center gap-1.5 min-h-[38px] px-3 rounded-[10px] text-[12.5px] font-medium"
                    >
                      <QrCode className="w-3.5 h-3.5" />
                      <span>QR</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void toggleReviewSubmissionLink(
                          activeBatch.id,
                          rev.id,
                          rev.submissionLinkOpen,
                          true
                        )
                      }
                      title="Regenerate token"
                      className="apple-btn-secondary inline-flex items-center justify-center min-h-[38px] px-2.5 rounded-[10px]"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <AppleModal
        open={Boolean(qrModal)}
        onClose={() => setQrModal(null)}
        labelledBy="qr-modal-title"
      >
        {qrModal && (
          <div className="flex flex-col items-center text-center gap-4">
            <h2 id="qr-modal-title" className="text-[18px] font-semibold text-on-surface">
              {qrModal.title}
            </h2>
            <span
              className={`text-[12.5px] font-semibold ${
                qrModal.isOpen ? 'text-success' : 'text-warning'
              }`}
            >
              {qrModal.isOpen
                ? 'Link is currently ON and accepting student sign-ins'
                : 'Link is currently OFF — turn ON before sharing with students'}
            </span>
            <div className="p-4 rounded-[18px] bg-white">
              <QRCodeSVG value={qrModal.url} size={220} includeMargin />
            </div>
            <code className="text-[11px] font-mono text-text-secondary break-all">
              {qrModal.url}
            </code>
          </div>
        )}
      </AppleModal>
    </div>
  );
}
