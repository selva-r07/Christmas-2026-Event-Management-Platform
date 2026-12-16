import { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Lock,
  Search,
} from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { formatScore } from '../utils/scoring';

export function FacultyDashboardView() {
  const {
    activeBatch,
    matchedFaculty,
    students,
    reviews,
    submissions,
    evaluations,
    selectedReviewId,
    setSelectedReviewId,
    setSelectedStudentId,
    navigate,
  } = usePortal();

  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'pending' | 'submitted_form' | 'graded'>('all');

  const selectedReview = useMemo(
    () => reviews.find((r) => r.id === selectedReviewId) ?? reviews[0] ?? null,
    [reviews, selectedReviewId]
  );

  const activeStudents = useMemo(
    () => students.filter((s) => s.active),
    [students]
  );

  const myEvalsByStudent = useMemo(() => {
    const map = new Map<string, (typeof evaluations)[number]>();
    if (!selectedReview || !matchedFaculty) return map;
    for (const ev of evaluations) {
      if (ev.reviewId === selectedReview.id && ev.facultyId === matchedFaculty.id) {
        map.set(ev.studentId, ev);
      }
    }
    return map;
  }, [evaluations, matchedFaculty, selectedReview]);

  const submissionsByStudent = useMemo(() => {
    const map = new Map<string, (typeof submissions)[number]>();
    if (!selectedReview) return map;
    for (const sub of submissions) {
      if (sub.reviewId === selectedReview.id) {
        map.set(sub.studentId, sub);
      }
    }
    return map;
  }, [submissions, selectedReview]);

  const stats = useMemo(() => {
    let submittedForms = 0;
    let mySubmitted = 0;
    let myDrafts = 0;
    let totalAwarded = 0;

    for (const st of activeStudents) {
      if (submissionsByStudent.has(st.id)) submittedForms += 1;
      const ev = myEvalsByStudent.get(st.id);
      if (ev) {
        if (ev.status === 'Submitted') {
          mySubmitted += 1;
          totalAwarded += ev.totalMarks;
        } else {
          myDrafts += 1;
        }
      }
    }

    const avg =
      mySubmitted > 0 ? Math.round((totalAwarded / mySubmitted) * 100) / 100 : null;

    return {
      totalStudents: activeStudents.length,
      submittedForms,
      mySubmitted,
      myDrafts,
      remaining: Math.max(0, activeStudents.length - mySubmitted),
      avg,
    };
  }, [activeStudents, myEvalsByStudent, submissionsByStudent]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeStudents.filter((st) => {
      const hasSub = submissionsByStudent.has(st.id);
      const ev = myEvalsByStudent.get(st.id);
      if (filterMode === 'pending' && ev?.status === 'Submitted') return false;
      if (filterMode === 'submitted_form' && !hasSub) return false;
      if (filterMode === 'graded' && ev?.status !== 'Submitted') return false;
      if (!q) return true;
      return (
        st.regNo.toLowerCase().includes(q) ||
        st.name.toLowerCase().includes(q) ||
        st.projectTitle.toLowerCase().includes(q) ||
        st.projectDomain.toLowerCase().includes(q) ||
        st.guideName.toLowerCase().includes(q)
      );
    });
  }, [activeStudents, filterMode, myEvalsByStudent, search, submissionsByStudent]);

  if (!activeBatch) {
    return (
      <div className="apple-card rounded-[20px] p-8 text-center">
        <p className="text-[14px] text-text-secondary">
          Select an academic batch from the top bar to inspect students and evaluate marks.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-[12.5px] font-medium text-[#0A84FF]">
            {matchedFaculty ? `${matchedFaculty.name} · ${matchedFaculty.designation}` : 'Staff Evaluator'}
          </span>
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-on-surface mt-0.5">
            {activeBatch.name} · Student Details &amp; Submissions
          </h1>
          <p className="text-[13.5px] text-text-secondary">
            Inspect student profiles, submitted review documents, and enter evaluation marks when Evaluation is turned ON.
          </p>
        </div>

        {reviews.length > 0 && (
          <select
            value={selectedReview?.id || ''}
            onChange={(e) => setSelectedReviewId(e.target.value)}
            className="rounded-[10px] bg-black/50 border border-white/[0.12] px-3.5 py-2 text-[13.5px] text-on-surface min-h-[40px]"
          >
            {reviews.map((rev) => (
              <option key={rev.id} value={rev.id}>
                {rev.title} ({rev.totalMaxMarks} marks)
              </option>
            ))}
          </select>
        )}
      </div>

      {!activeBatch.evaluationOpen && (
        <div
          role="status"
          className="rounded-[16px] bg-warning/10 border border-warning/30 px-4 py-3.5 flex items-start gap-3 text-[13.5px] text-warning"
        >
          <Lock className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            Evaluation is currently turned <strong>OFF</strong> by the Batch Administrator. You can inspect student details, review answers, and uploaded PPT/PDF/DOC files; mark entry is locked until the Admin turns Evaluation ON.
          </span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="apple-card rounded-[16px] p-5">
          <span className="text-[12px] text-text-secondary">Batch Students</span>
          <p className="text-[28px] font-semibold font-mono tabular-nums text-on-surface mt-1">
            {stats.totalStudents}
          </p>
        </div>
        <div className="apple-card rounded-[16px] p-5">
          <span className="text-[12px] text-text-secondary">Review Forms Submitted</span>
          <p className="text-[28px] font-semibold font-mono tabular-nums text-on-surface mt-1">
            {stats.submittedForms}
          </p>
        </div>
        <div className="apple-card rounded-[16px] p-5">
          <span className="text-[12px] text-text-secondary">Your Submitted Grades</span>
          <p className="text-[28px] font-semibold font-mono tabular-nums text-success mt-1">
            {stats.mySubmitted}
          </p>
          {stats.myDrafts > 0 && (
            <span className="text-[11.5px] text-warning">{stats.myDrafts} draft saved</span>
          )}
        </div>
        <div className="apple-card rounded-[16px] p-5">
          <span className="text-[12px] text-text-secondary">Your Average Awarded</span>
          <p className="text-[28px] font-semibold font-mono tabular-nums text-[#0A84FF] mt-1">
            {stats.avg !== null ? formatScore(stats.avg) : '—'}
          </p>
          {selectedReview && (
            <span className="text-[11.5px] text-text-secondary font-mono">
              out of {selectedReview.totalMaxMarks}
            </span>
          )}
        </div>
      </div>

      {/* Student Queue */}
      {!selectedReview ? (
        <div className="apple-card rounded-[20px] p-8 text-center text-[14px] text-text-secondary">
          No reviews have been created for {activeBatch.name} yet.
        </div>
      ) : (
        <section className="apple-card rounded-[20px] p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-text-secondary absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by Reg. No., name, project, domain, or guide..."
                className="w-full rounded-[10px] bg-black/45 border border-white/[0.12] pl-9 pr-3.5 py-2 text-[13.5px] text-on-surface"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'pending', label: 'Needs Grading' },
                  { id: 'submitted_form', label: 'Form Submitted' },
                  { id: 'graded', label: 'Graded' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterMode(tab.id)}
                  className={`min-h-[34px] px-3 rounded-[9px] text-[12.5px] font-medium transition-colors ${
                    filterMode === tab.id
                      ? 'bg-[#0A84FF] text-white'
                      : 'bg-white/[0.05] text-text-secondary hover:text-on-surface'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {filteredStudents.length === 0 ? (
            <div className="apple-surface-inset rounded-[14px] p-6 text-center text-[13.5px] text-text-secondary">
              No students match the current filter.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.07]">
              {filteredStudents.map((student) => {
                const sub = submissionsByStudent.get(student.id);
                const myEval = myEvalsByStudent.get(student.id);

                return (
                  <div
                    key={student.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex flex-col gap-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[12.5px] font-mono text-[#0A84FF]">
                          {student.regNo}
                        </span>
                        <span className="text-white/20">·</span>
                        <span className="text-[15px] font-semibold text-on-surface">
                          {student.name}
                        </span>
                        <span className="text-white/20">·</span>
                        <span className="text-[12px] font-mono text-text-secondary">
                          {student.email}
                        </span>
                      </div>
                      <span className="text-[13px] text-text-secondary truncate">
                        {student.projectTitle || 'Project title pending'}
                        {student.projectDomain ? ` · ${student.projectDomain}` : ''}
                        {student.guideName ? ` · Guide: ${student.guideName}` : ''}
                        {student.mobile ? ` · ${student.mobile}` : ''}
                      </span>
                      <div className="flex items-center gap-3 text-[12px] pt-0.5">
                        <span
                          className={`inline-flex items-center gap-1 ${
                            sub ? 'text-success' : 'text-text-secondary'
                          }`}
                        >
                          <FileText className="w-3 h-3" />
                          <span>
                            {sub
                              ? `Form submitted (${sub.uploadedFiles.length} files)`
                              : 'Form not submitted'}
                          </span>
                        </span>
                        <span className="text-white/20">·</span>
                        {myEval ? (
                          <span
                            className={`inline-flex items-center gap-1 font-mono ${
                              myEval.status === 'Submitted'
                                ? 'text-[#0A84FF]'
                                : 'text-warning'
                            }`}
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            <span>
                              {myEval.status}: {formatScore(myEval.totalMarks)} /{' '}
                              {selectedReview.totalMaxMarks}
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-text-secondary">
                            <Clock className="w-3 h-3" />
                            <span>Awaiting your evaluation</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedStudentId(student.id);
                        navigate('faculty-evaluate');
                      }}
                      className={`${
                        activeBatch.evaluationOpen && myEval?.status !== 'Submitted'
                          ? 'apple-btn-primary'
                          : 'apple-btn-secondary'
                      } min-h-[38px] px-4 rounded-[10px] text-[13px] font-semibold inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto`}
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      <span>
                        {!activeBatch.evaluationOpen || myEval?.status === 'Submitted'
                          ? 'View Details'
                          : 'Evaluate Marks'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
