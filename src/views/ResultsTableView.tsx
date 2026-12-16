import { FormEvent, useMemo, useState } from 'react';
import {
  Calculator,
  Download,
  FileSpreadsheet,
  Filter,
  Loader2,
  RotateCcw,
  Search,
  Table2,
  Users,
  X,
} from 'lucide-react';
import { AppleModal } from '../components/AppleModal';
import { usePortal } from '../context/PortalContext';
import { FacultyEvaluation, FacultySlotId } from '../types/portal';
import {
  exportFilteredResultsExcel,
  exportFilteredResultsPdf,
} from '../utils/reportExports';
import { buildStudentResultRows, formatScore } from '../utils/scoring';
import { displayRegNo, regNoMatches } from '../utils/regNo';

export function ResultsTableView() {
  const {
    activeBatch,
    students,
    reviews,
    submissions,
    evaluations,
    facultyList,
    selectedReviewId,
    setSelectedReviewId,
    reopenEvaluation,
    logExportAudit,
    showToast,
  } = usePortal();

  const [search, setSearch] = useState('');
  const [submissionFilter, setSubmissionFilter] = useState<'all' | 'submitted' | 'pending'>('all');
  const [gradingFilter, setGradingFilter] = useState<
    'all' | 'fully_graded' | 'partially_graded' | 'ungraded'
  >('all');
  const [facultyFilter, setFacultyFilter] = useState<'all' | FacultySlotId>('all');
  const [minAvg, setMinAvg] = useState('');
  const [maxAvg, setMaxAvg] = useState('');
  const [roundTotalInput, setRoundTotalInput] = useState('');

  // Reopen confirmation modal
  const [reopenTarget, setReopenTarget] = useState<{
    evalRecord: FacultyEvaluation;
    studentName: string;
  } | null>(null);
  const [reopenReason, setReopenReason] = useState('');
  const [reopening, setReopening] = useState(false);

  const selectedReview = useMemo(
    () => reviews.find((r) => r.id === selectedReviewId) ?? reviews[0] ?? null,
    [reviews, selectedReviewId]
  );

  const activeFaculty = useMemo(
    () =>
      facultyList
        .filter((f) => f.active)
        .slice()
        .sort((a, b) => a.id.localeCompare(b.id)),
    [facultyList]
  );

  // Admin-chosen round total used to convert each student's average.
  const roundTotal = useMemo(() => {
    const n = Number(roundTotalInput);
    if (Number.isFinite(n) && n > 0) return n;
    return selectedReview?.totalMaxMarks ?? 0;
  }, [roundTotalInput, selectedReview]);

  const allRows = useMemo(() => {
    if (!selectedReview) return [];
    return buildStudentResultRows({
      students: students.filter((s) => s.active),
      review: selectedReview,
      submissions,
      evaluations,
    });
  }, [evaluations, selectedReview, students, submissions]);

  // Per-staff totals: every staff member grades the same rubric, so the
  // "questions" column is the rubric criterion count for the selected review.
  const staffSummary = useMemo(() => {
    if (!selectedReview) return null;
    const questions = selectedReview.markingScheme.length;
    const rows = activeFaculty.map((fac) => {
      let graded = 0;
      let total = 0;
      for (const row of allRows) {
        const ev = row.evaluationsByFaculty[fac.id];
        if (ev?.status === 'Submitted') {
          graded += 1;
          total += ev.totalMarks;
        }
      }
      return {
        fac,
        graded,
        total: Math.round(total * 100) / 100,
        avg: graded > 0 ? Math.round((total / graded) * 100) / 100 : null,
      };
    });
    const combinedTotal =
      Math.round(rows.reduce((sum, r) => sum + r.total, 0) * 100) / 100;
    const gradedTotal = rows.reduce((sum, r) => sum + r.graded, 0);
    const combinedAvg =
      gradedTotal > 0
        ? Math.round((combinedTotal / gradedTotal) * 100) / 100
        : null;
    return { questions, rows, combinedTotal, gradedTotal, combinedAvg };
  }, [activeFaculty, allRows, selectedReview]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const minScore = minAvg.trim() !== '' ? Number(minAvg) : null;
    const maxScore = maxAvg.trim() !== '' ? Number(maxAvg) : null;
    const totalActiveFac = activeFaculty.length;

    return allRows.filter((row) => {
      if (submissionFilter === 'submitted' && !row.submission) return false;
      if (submissionFilter === 'pending' && row.submission) return false;

      if (gradingFilter === 'fully_graded') {
        if (totalActiveFac === 0 || row.submittedCount < totalActiveFac) return false;
      } else if (gradingFilter === 'partially_graded') {
        if (row.submittedCount === 0 || (totalActiveFac > 0 && row.submittedCount >= totalActiveFac)) {
          return false;
        }
      } else if (gradingFilter === 'ungraded') {
        if (row.submittedCount > 0) return false;
      }

      if (facultyFilter !== 'all') {
        const ev = row.evaluationsByFaculty[facultyFilter];
        if (!ev || ev.status !== 'Submitted') return false;
      }

      if (minScore !== null && Number.isFinite(minScore)) {
        if (row.averageScore === null || row.averageScore < minScore) return false;
      }

      if (maxScore !== null && Number.isFinite(maxScore)) {
        if (row.averageScore === null || row.averageScore > maxScore) return false;
      }

      if (q) {
        const hit =
          regNoMatches(row.student.regNo, q) ||
          row.student.name.toLowerCase().includes(q) ||
          row.student.projectTitle.toLowerCase().includes(q) ||
          row.student.projectDomain.toLowerCase().includes(q);
        if (!hit) return false;
      }

      return true;
    });
  }, [
    activeFaculty.length,
    allRows,
    facultyFilter,
    gradingFilter,
    maxAvg,
    minAvg,
    search,
    submissionFilter,
  ]);

  const filterSummaryText = useMemo(() => {
    const parts: string[] = [];
    if (search.trim()) parts.push(`Query="${search.trim()}"`);
    if (submissionFilter !== 'all') parts.push(`Form=${submissionFilter}`);
    if (gradingFilter !== 'all') parts.push(`Grading=${gradingFilter}`);
    if (facultyFilter !== 'all') {
      const facName = activeFaculty.find((f) => f.id === facultyFilter)?.name ?? facultyFilter;
      parts.push(`Faculty=${facName}`);
    }
    if (minAvg.trim()) parts.push(`MinAvg=${minAvg}`);
    if (maxAvg.trim()) parts.push(`MaxAvg=${maxAvg}`);
    return parts.join(', ');
  }, [activeFaculty, facultyFilter, gradingFilter, maxAvg, minAvg, search, submissionFilter]);

  if (!activeBatch) return null;

  const clearFilters = () => {
    setSearch('');
    setSubmissionFilter('all');
    setGradingFilter('all');
    setFacultyFilter('all');
    setMinAvg('');
    setMaxAvg('');
  };

  const handleExportExcel = async () => {
    if (!selectedReview) return;
    exportFilteredResultsExcel({
      batch: activeBatch,
      review: selectedReview,
      rows: filteredRows,
      facultyList: activeFaculty,
      filterSummary: filterSummaryText,
    });
    await logExportAudit(
      activeBatch.id,
      `Excel export · ${selectedReview.title} · ${filteredRows.length} rows`
    );
    showToast(`Exported ${filteredRows.length} rows to Excel`, 'success');
  };

  const handleExportPdf = async () => {
    if (!selectedReview) return;
    exportFilteredResultsPdf({
      batch: activeBatch,
      review: selectedReview,
      rows: filteredRows,
      facultyList: activeFaculty,
      filterSummary: filterSummaryText,
    });
    await logExportAudit(
      activeBatch.id,
      `PDF export · ${selectedReview.title} · ${filteredRows.length} rows`
    );
    showToast(`Exported ${filteredRows.length} rows to PDF`, 'success');
  };

  const handleConfirmReopen = async (e: FormEvent) => {
    e.preventDefault();
    if (!reopenTarget) return;
    setReopening(true);
    try {
      await reopenEvaluation(
        activeBatch.id,
        reopenTarget.evalRecord.id,
        reopenReason.trim() || `Reopened ${reopenTarget.studentName} evaluation for revision`
      );
      setReopenTarget(null);
      setReopenReason('');
    } finally {
      setReopening(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Header & Exports */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 no-print">
        <div>
          <span className="text-[12.5px] font-medium text-[#0A84FF]">
            {activeBatch.name} · Consolidated Multi-Faculty Evaluation Sheet
          </span>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-on-surface mt-0.5">
            Evaluation Results Sheet
          </h1>
          <p className="text-[13.5px] text-text-secondary">
            Filter records across submission status, faculty evaluators, and score ranges. Exports include only the currently filtered rows.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {reviews.length > 0 && (
            <select
              value={selectedReview?.id || ''}
              onChange={(e) => setSelectedReviewId(e.target.value)}
              className="rounded-[10px] bg-black/50 border border-white/[0.12] px-3.5 py-2 text-[13.5px] text-on-surface min-h-[40px]"
            >
              {reviews.map((rev) => (
                <option key={rev.id} value={rev.id}>
                  {rev.title} ({rev.totalMaxMarks}m)
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            disabled={!selectedReview || filteredRows.length === 0}
            onClick={() => void handleExportExcel()}
            className="apple-btn-secondary min-h-[40px] px-3.5 rounded-[10px] text-[13px] font-medium inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <FileSpreadsheet className="w-4 h-4 text-success" />
            <span>Export Excel</span>
          </button>

          <button
            type="button"
            disabled={!selectedReview || filteredRows.length === 0}
            onClick={() => void handleExportPdf()}
            className="apple-btn-primary min-h-[40px] px-3.5 rounded-[10px] text-[13px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40"
          >
            <Download className="w-4 h-4" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {!selectedReview ? (
        <div className="apple-card rounded-[20px] p-10 text-center flex flex-col items-center gap-3">
          <Table2 className="w-8 h-8 text-[#0A84FF]" />
          <h2 className="text-[18px] font-semibold text-on-surface">
            No Reviews Created Yet
          </h2>
          <p className="text-[13.5px] text-text-secondary max-w-md">
            Create at least one review in Reviews &amp; Forms to populate the tabular evaluation sheet.
          </p>
        </div>
      ) : (
        <>
          {/* Filter Controls */}
          <section className="apple-card rounded-[18px] p-4 sm:p-5 flex flex-col gap-3.5 no-print">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-on-surface">
                <Filter className="w-4 h-4 text-[#0A84FF]" />
                <span>Manual Spreadsheet Filters</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-[12px] font-mono tabular-nums text-text-secondary">
                  Showing {filteredRows.length} of {allRows.length} students
                </span>
                {filterSummaryText && (
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex items-center gap-1 text-[12px] text-[#0A84FF] hover:opacity-80"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
              <div className="lg:col-span-2 relative">
                <Search className="w-4 h-4 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Reg. No., Name, or Project..."
                  className="w-full rounded-[10px] bg-black/45 border border-white/[0.12] pl-9 pr-3 py-2 text-[13px] text-on-surface"
                />
              </div>

              <select
                value={submissionFilter}
                onChange={(e) =>
                  setSubmissionFilter(e.target.value as 'all' | 'submitted' | 'pending')
                }
                className="rounded-[10px] bg-black/45 border border-white/[0.12] px-3 py-2 text-[13px] text-on-surface"
              >
                <option value="all">All Submissions</option>
                <option value="submitted">Form Submitted</option>
                <option value="pending">Form Pending</option>
              </select>

              <select
                value={gradingFilter}
                onChange={(e) =>
                  setGradingFilter(
                    e.target.value as 'all' | 'fully_graded' | 'partially_graded' | 'ungraded'
                  )
                }
                className="rounded-[10px] bg-black/45 border border-white/[0.12] px-3 py-2 text-[13px] text-on-surface"
              >
                <option value="all">All Grading States</option>
                <option value="fully_graded">Fully Graded</option>
                <option value="partially_graded">Partially Graded</option>
                <option value="ungraded">Ungraded</option>
              </select>

              <select
                value={facultyFilter}
                onChange={(e) =>
                  setFacultyFilter(e.target.value as 'all' | FacultySlotId)
                }
                className="rounded-[10px] bg-black/45 border border-white/[0.12] px-3 py-2 text-[13px] text-on-surface"
              >
                <option value="all">Any Faculty</option>
                {activeFaculty.map((fac) => (
                  <option key={fac.id} value={fac.id}>
                    Graded by {fac.name}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={selectedReview.totalMaxMarks}
                  step={0.5}
                  value={minAvg}
                  onChange={(e) => setMinAvg(e.target.value)}
                  placeholder="Min"
                  className="w-full rounded-[10px] bg-black/45 border border-white/[0.12] px-2.5 py-2 text-[13px] font-mono tabular-nums text-on-surface"
                />
                <span className="text-text-secondary text-[12px]">–</span>
                <input
                  type="number"
                  min={0}
                  max={selectedReview.totalMaxMarks}
                  step={0.5}
                  value={maxAvg}
                  onChange={(e) => setMaxAvg(e.target.value)}
                  placeholder="Max"
                  className="w-full rounded-[10px] bg-black/45 border border-white/[0.12] px-2.5 py-2 text-[13px] font-mono tabular-nums text-on-surface"
                />
              </div>
            </div>
          </section>

          {/* Per-Staff Marks Summary + Combined Totals */}
          {staffSummary && (
            <section className="apple-card rounded-[18px] p-4 sm:p-5 flex flex-col gap-4 no-print">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
                <div className="flex items-start gap-2">
                  <Users className="w-4 h-4 text-[#0A84FF] mt-0.5 shrink-0" />
                  <div>
                    <h2 className="text-[15px] font-semibold text-on-surface">
                      Per-Staff Marks Summary
                    </h2>
                    <p className="text-[12.5px] text-text-secondary">
                      All staff evaluate the same {staffSummary.questions}-question rubric.
                      Totals are the marks each staff member awarded across students.
                    </p>
                  </div>
                </div>

                <label className="flex flex-wrap items-center gap-2 text-[12.5px] text-text-secondary">
                  <Calculator className="w-4 h-4 text-[#0A84FF]" />
                  <span className="whitespace-nowrap">Round final total to</span>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={roundTotalInput}
                    onChange={(e) => setRoundTotalInput(e.target.value)}
                    placeholder={String(selectedReview.totalMaxMarks || 50)}
                    className="w-24 rounded-[10px] bg-black/45 border border-white/[0.12] px-3 py-2 text-[13px] font-mono tabular-nums text-on-surface"
                  />
                  <span className="font-mono text-on-surface">
                    {formatScore(roundTotal)}
                  </span>
                </label>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[12.5px]">
                  <thead>
                    <tr className="border-b border-white/[0.1] text-text-secondary text-[11px] uppercase tracking-[0.04em]">
                      <th className="py-2 pr-3 whitespace-nowrap">Staff</th>
                      <th className="py-2 px-3 text-right whitespace-nowrap">Questions</th>
                      <th className="py-2 px-3 text-right whitespace-nowrap">Graded</th>
                      <th className="py-2 px-3 text-right whitespace-nowrap">Total Awarded</th>
                      <th className="py-2 pl-3 text-right whitespace-nowrap">Avg / Student</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {staffSummary.rows.map(({ fac, graded, total, avg }) => (
                      <tr key={fac.id}>
                        <td className="py-2 pr-3 whitespace-nowrap">
                          <span className="font-mono text-[#0A84FF] uppercase mr-1.5">
                            {fac.id}
                          </span>
                          <span className="text-on-surface">{fac.name}</span>
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-text-secondary">
                          {staffSummary.questions}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-on-surface">
                          {graded}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-on-surface">
                          {formatScore(total)}
                        </td>
                        <td className="py-2 pl-3 text-right font-mono tabular-nums text-[#0A84FF]">
                          {avg !== null ? formatScore(avg) : '—'}
                        </td>
                      </tr>
                    ))}
                    <tr className="border-t border-white/[0.14] bg-white/[0.03]">
                      <td className="py-2.5 pr-3 font-semibold text-on-surface whitespace-nowrap">
                        All Staff Combined
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-text-secondary">
                        {staffSummary.questions}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-on-surface">
                        {staffSummary.gradedTotal}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-success">
                        {formatScore(staffSummary.combinedTotal)}
                      </td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-semibold text-[#0A84FF]">
                        {staffSummary.combinedAvg !== null
                          ? formatScore(staffSummary.combinedAvg)
                          : '—'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <p className="text-[12px] text-text-secondary">
                Combined total = sum of every staff member&apos;s awarded marks. The
                &quot;Final&quot; column converts each student&apos;s average out of{' '}
                {selectedReview.totalMaxMarks} to the admin-chosen round total of{' '}
                {formatScore(roundTotal)}.
              </p>
            </section>
          )}

          {/* Excel-Like Data Grid */}
          <section className="apple-card rounded-[20px] p-4 sm:p-5 all-teams-print-table">
            {filteredRows.length === 0 ? (
              <div className="py-10 text-center text-[13.5px] text-text-secondary">
                No student records match your current spreadsheet filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[12.5px]">
                  <thead>
                    <tr className="border-b border-white/[0.1] text-text-secondary text-[11px] uppercase tracking-[0.04em]">
                      <th className="py-2.5 pr-3 whitespace-nowrap">Reg. No.</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Student Name</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Project Title</th>
                      <th className="py-2.5 px-3 whitespace-nowrap">Form</th>
                      {activeFaculty.map((fac) => (
                        <th
                          key={fac.id}
                          className="py-2.5 px-2.5 text-right whitespace-nowrap"
                          title={`${fac.name} (${fac.designation})`}
                        >
                          {fac.name.split(' ').slice(0, 2).join(' ')}
                        </th>
                      ))}
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">Eval</th>
                      <th className="py-2.5 px-3 text-right whitespace-nowrap">
                        Avg / {selectedReview.totalMaxMarks}
                      </th>
                      <th className="py-2.5 pl-3 text-right whitespace-nowrap">%</th>
                      <th className="py-2.5 pl-3 text-right whitespace-nowrap">
                        Final / {formatScore(roundTotal)}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.06]">
                    {filteredRows.map((row) => (
                      <tr
                        key={row.student.id}
                        className="hover:bg-white/[0.03] transition-colors"
                      >
                        <td className="py-2.5 pr-3 font-mono text-[#0A84FF] whitespace-nowrap">
                          {displayRegNo(row.student.regNo)}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-on-surface whitespace-nowrap">
                          {row.student.name}
                        </td>
                        <td className="py-2.5 px-3 text-text-secondary max-w-[220px] truncate">
                          {row.student.projectTitle || '—'}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={
                              row.submission ? 'text-success font-medium' : 'text-text-secondary'
                            }
                          >
                            {row.submission ? 'Submitted' : 'Pending'}
                          </span>
                        </td>

                        {activeFaculty.map((fac) => {
                          const ev = row.evaluationsByFaculty[fac.id];
                          return (
                            <td
                              key={fac.id}
                              className="py-2.5 px-2.5 text-right font-mono tabular-nums whitespace-nowrap"
                            >
                              {!ev ? (
                                <span className="text-text-secondary">—</span>
                              ) : ev.status === 'Submitted' ? (
                                <div className="inline-flex items-center gap-1 justify-end">
                                  <span className="text-on-surface font-medium">
                                    {formatScore(ev.totalMarks)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setReopenTarget({
                                        evalRecord: ev,
                                        studentName: row.student.name,
                                      })
                                    }
                                    title="Reopen submitted evaluation for revision"
                                    className="p-0.5 rounded text-text-secondary hover:text-[#0A84FF] no-print"
                                    aria-label={`Reopen ${fac.name} mark for ${row.student.name}`}
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <span className="text-warning" title="Draft (not counted in average)">
                                  {formatScore(ev.totalMarks)}*
                                </span>
                              )}
                            </td>
                          );
                        })}

                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-text-secondary whitespace-nowrap">
                          {row.submittedCount}/{activeFaculty.length}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-[#0A84FF] whitespace-nowrap">
                          {formatScore(row.averageScore)}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-on-surface whitespace-nowrap">
                          {row.percentage !== null ? `${row.percentage}%` : '—'}
                        </td>
                        <td className="py-2.5 pl-3 text-right font-mono tabular-nums font-semibold text-[#0A84FF] whitespace-nowrap">
                          {row.averageScore !== null && selectedReview.totalMaxMarks > 0
                            ? formatScore(
                                Math.round(
                                  (row.averageScore / selectedReview.totalMaxMarks) *
                                    roundTotal *
                                    10
                                ) / 10
                              )
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* Reopen Evaluation Modal */}
      <AppleModal
        open={Boolean(reopenTarget)}
        onClose={() => setReopenTarget(null)}
        labelledBy="reopen-eval-title"
      >
        <form onSubmit={(e) => void handleConfirmReopen(e)} className="flex flex-col gap-4">
          <h2 id="reopen-eval-title" className="text-[19px] font-semibold text-on-surface">
            Reopen Evaluation Record
          </h2>
          <p className="text-[13.5px] text-text-secondary">
            Return <strong className="text-on-surface">{reopenTarget?.evalRecord.facultyName}</strong>&apos;s submitted marks for{' '}
            <strong className="text-on-surface">{reopenTarget?.studentName}</strong> back to Draft status so the faculty member can revise and resubmit?
          </p>
          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-medium text-on-surface">
              Audit Reason *
            </label>
            <input
              type="text"
              required
              value={reopenReason}
              onChange={(e) => setReopenReason(e.target.value)}
              placeholder="e.g., Faculty requested mark correction after demo"
              className="w-full rounded-[11px] bg-black/45 border border-white/[0.12] px-3.5 py-2.5 text-[14px] text-on-surface"
            />
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setReopenTarget(null)}
              className="apple-btn-secondary min-h-[40px] px-4 rounded-[10px] text-[13px] font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={reopening}
              className="apple-btn-primary min-h-[40px] px-4 rounded-[10px] text-[13px] font-semibold inline-flex items-center gap-2"
            >
              {reopening && <Loader2 className="w-4 h-4 motion-safe:animate-spin" />}
              <span>Reopen to Draft</span>
            </button>
          </div>
        </form>
      </AppleModal>
    </div>
  );
}
