import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  FileText,
  GraduationCap,
  Power,
  QrCode,
  ShieldCheck,
  SlidersHorizontal,
  Table2,
  Users,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { MAX_FACULTY_SLOTS } from '../data/defaults';
import { computeDaysBetweenDates } from '../utils/scoring';

export function BatchOverviewView() {
  const {
    activeBatch,
    students,
    reviews,
    facultyList,
    submissions,
    evaluations,
    navigate,
    selectBatch,
    toggleBatchEvaluationOpen,
    toggleBatchAdminSession,
  } = usePortal();

  if (!activeBatch) {
    return (
      <div className="apple-card rounded-[20px] p-8 text-center">
        <p className="text-[14px] text-text-secondary">
          Select an academic batch from the Master Board to view its workspace.
        </p>
      </div>
    );
  }

  const registeredCount = students.filter((s) => s.registrationStatus === 'Registered').length;
  const submittedEvalCount = evaluations.filter((e) => e.status === 'Submitted').length;

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => {
              selectBatch(null);
              navigate('universal-board');
            }}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#0A84FF] hover:opacity-80 self-start mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to All Batches</span>
          </button>
          <h1 className="text-[26px] sm:text-[30px] font-semibold tracking-[-0.025em] text-on-surface">
            {activeBatch.name}
          </h1>
          <p className="text-[14px] text-text-secondary">
            {activeBatch.program} · {activeBatch.startYear}–{activeBatch.endYear} ·{' '}
            <span className={activeBatch.status === 'active' ? 'text-success' : 'text-warning'}>
              {activeBatch.status === 'active' ? 'Active Cohort' : 'Archived Cohort'}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate('results-table')}
          className="apple-btn-primary inline-flex items-center gap-2 min-h-[40px] px-4 rounded-[10px] text-[13.5px] font-semibold self-start sm:self-auto"
        >
          <Table2 className="w-4 h-4" />
          <span>Open Results Sheet</span>
        </button>
      </div>

      {/* Live Staff Access & Evaluation Gate Controls */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="apple-card rounded-[18px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Power
                className={`w-4 h-4 ${
                  activeBatch.evaluationOpen ? 'text-success' : 'text-text-secondary'
                }`}
              />
              <h2 className="text-[16px] font-semibold text-on-surface">
                Staff Mark Evaluation
              </h2>
              <span
                className={`text-[12px] font-semibold ${
                  activeBatch.evaluationOpen ? 'text-success' : 'text-text-secondary'
                }`}
              >
                · {activeBatch.evaluationOpen ? 'ON' : 'OFF'}
              </span>
            </div>
            <p className="text-[12.5px] text-text-secondary">
              {activeBatch.evaluationOpen
                ? 'Staff evaluators can currently enter, save, and submit student marks.'
                : 'Evaluation is locked. Staff can inspect student details and uploaded files only.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              void toggleBatchEvaluationOpen(activeBatch.id, !activeBatch.evaluationOpen)
            }
            className={`min-h-[40px] px-4 rounded-[10px] text-[13px] font-semibold shrink-0 transition-colors ${
              activeBatch.evaluationOpen
                ? 'bg-danger/20 text-danger border border-danger/30 hover:bg-danger/30'
                : 'apple-btn-primary'
            }`}
          >
            {activeBatch.evaluationOpen ? 'Turn Evaluation OFF' : 'Turn Evaluation ON'}
          </button>
        </div>

        <div className="apple-card rounded-[18px] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className={`w-4 h-4 ${
                  activeBatch.adminSessionActive ? 'text-success' : 'text-warning'
                }`}
              />
              <h2 className="text-[16px] font-semibold text-on-surface">
                Staff Google Sign-In Gate
              </h2>
              <span
                className={`text-[12px] font-semibold ${
                  activeBatch.adminSessionActive ? 'text-success' : 'text-warning'
                }`}
              >
                · {activeBatch.adminSessionActive ? 'Admin Active' : 'Paused'}
              </span>
            </div>
            <p className="text-[12.5px] text-text-secondary">
              {activeBatch.adminSessionActive
                ? 'Assigned batch staff can sign in while your Admin session is active.'
                : 'Staff sign-in is paused for this batch until you re-activate it.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              void toggleBatchAdminSession(activeBatch.id, !activeBatch.adminSessionActive)
            }
            className="apple-btn-secondary min-h-[40px] px-4 rounded-[10px] text-[13px] font-medium shrink-0"
          >
            {activeBatch.adminSessionActive ? 'Pause Staff Login' : 'Allow Staff Login'}
          </button>
        </div>
      </section>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="apple-card rounded-[16px] p-5">
          <span className="text-[12px] text-text-secondary">Authorized Students</span>
          <p className="text-[28px] font-semibold text-on-surface font-mono tabular-nums mt-1">
            {students.length}
          </p>
          <span className="text-[11.5px] text-success font-mono">
            {registeredCount} registered
          </span>
        </div>
        <div className="apple-card rounded-[16px] p-5">
          <span className="text-[12px] text-text-secondary">Batch Staff Evaluators</span>
          <p className="text-[28px] font-semibold text-on-surface font-mono tabular-nums mt-1">
            {facultyList.length} / {MAX_FACULTY_SLOTS}
          </p>
          <span className="text-[11.5px] text-text-secondary">
            {facultyList.filter((f) => f.active).length} active
          </span>
        </div>
        <div className="apple-card rounded-[16px] p-5">
          <span className="text-[12px] text-text-secondary">Configured Reviews</span>
          <p className="text-[28px] font-semibold text-on-surface font-mono tabular-nums mt-1">
            {reviews.length}
          </p>
        </div>
        <div className="apple-card rounded-[16px] p-5">
          <span className="text-[12px] text-text-secondary">Submitted Grades</span>
          <p className="text-[28px] font-semibold text-[#0A84FF] font-mono tabular-nums mt-1">
            {submittedEvalCount}
          </p>
        </div>
      </div>

      {/* Quick Actions (Including Per-Batch Staff Panel) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <button
          type="button"
          onClick={() => navigate('students')}
          className="apple-card rounded-[16px] p-5 text-left hover:border-white/[0.2] transition-colors flex flex-col gap-2"
        >
          <Users className="w-5 h-5 text-[#0A84FF]" />
          <span className="text-[15px] font-semibold text-on-surface">Students</span>
          <span className="text-[12.5px] text-text-secondary">
            Roster CSV import, profiles &amp; review history
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate('faculty-panel')}
          className="apple-card rounded-[16px] p-5 text-left hover:border-white/[0.2] transition-colors flex flex-col gap-2"
        >
          <GraduationCap className="w-5 h-5 text-[#0A84FF]" />
          <span className="text-[15px] font-semibold text-on-surface">
            Batch Staff ({facultyList.length}/7)
          </span>
          <span className="text-[12.5px] text-text-secondary">
            Add &amp; manage staff evaluators for this batch
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate('qr-links')}
          className="apple-card rounded-[16px] p-5 text-left hover:border-white/[0.2] transition-colors flex flex-col gap-2"
        >
          <QrCode className="w-5 h-5 text-[#0A84FF]" />
          <span className="text-[15px] font-semibold text-on-surface">QR &amp; Temp Links</span>
          <span className="text-[12.5px] text-text-secondary">
            Toggle student registration &amp; review links ON/OFF
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate('reviews-builder')}
          className="apple-card rounded-[16px] p-5 text-left hover:border-white/[0.2] transition-colors flex flex-col gap-2"
        >
          <FileText className="w-5 h-5 text-[#0A84FF]" />
          <span className="text-[15px] font-semibold text-on-surface">Reviews &amp; Forms</span>
          <span className="text-[12.5px] text-text-secondary">
            Dynamic fields, PPT/PDF/DOC uploads &amp; carry-forward
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate('marking-schemes')}
          className="apple-card rounded-[16px] p-5 text-left hover:border-white/[0.2] transition-colors flex flex-col gap-2"
        >
          <SlidersHorizontal className="w-5 h-5 text-[#0A84FF]" />
          <span className="text-[15px] font-semibold text-on-surface">Marking Schemes</span>
          <span className="text-[12.5px] text-text-secondary">
            Configure criterion-wise marks per review
          </span>
        </button>
      </div>

      {/* Review Cadence & Status */}
      <section className="apple-card rounded-[20px] p-5 sm:p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold text-on-surface">
              Review Timeline &amp; Cadence
            </h2>
            <p className="text-[13px] text-text-secondary">
              Recommended monthly cadence with a minimum two-week (14-day) interval between reviews.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('reviews-builder')}
            className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0A84FF] hover:opacity-80"
          >
            <span>Configure Reviews</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {reviews.length === 0 ? (
          <div className="apple-surface-inset rounded-[14px] p-6 text-center text-[13.5px] text-text-secondary">
            No reviews created yet for this batch. Create Review 0 in Reviews &amp; Forms.
          </div>
        ) : (
          <div className="divide-y divide-white/[0.07]">
            {reviews.map((rev, idx) => {
              const prevRev = idx > 0 ? reviews[idx - 1] : null;
              const intervalDays = prevRev
                ? computeDaysBetweenDates(prevRev.scheduledDate, rev.scheduledDate)
                : null;
              const subCount = submissions.filter((s) => s.reviewId === rev.id).length;
              const evalCount = evaluations.filter(
                (e) => e.reviewId === rev.id && e.status === 'Submitted'
              ).length;

              return (
                <div
                  key={rev.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-[15px] font-semibold text-on-surface">
                        {rev.title}
                      </span>
                      <span className="text-[12px] font-mono text-text-secondary">
                        {rev.scheduledDate || 'Unscheduled'} · {rev.totalMaxMarks} marks
                      </span>
                      {intervalDays !== null && intervalDays < rev.minIntervalDays && (
                        <span className="inline-flex items-center gap-1 text-[11.5px] text-warning">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>{intervalDays}d gap (&lt;{rev.minIntervalDays}d min)</span>
                        </span>
                      )}
                    </div>
                    <span className="text-[12.5px] text-text-secondary">
                      {rev.formFields.length} fields · {rev.carryForwardFields.length} carried forward · {rev.markingScheme.length} criteria
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-[12.5px] font-mono tabular-nums shrink-0">
                    <span className="text-text-secondary">{subCount} submissions</span>
                    <span className="text-[#0A84FF]">{evalCount} grades</span>
                    <span
                      className={
                        rev.submissionLinkOpen ? 'text-success font-semibold' : 'text-text-secondary'
                      }
                    >
                      Link {rev.submissionLinkOpen ? 'ON' : 'OFF'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
