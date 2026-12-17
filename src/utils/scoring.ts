import {
  Batch,
  CumulativeReviewCell,
  CumulativeStudentResultRow,
  FACULTY_SLOT_IDS,
  FacultyCumulativeStat,
  FacultyEvaluation,
  FacultyProfile,
  FacultySlotId,
  MarkingCriterionDef,
  Review,
  ReviewSubmission,
  Student,
  StudentResultRow,
} from '../types/portal';

export function computeMarkingSchemeTotal(scheme: MarkingCriterionDef[]): number {
  return scheme.reduce((sum, item) => sum + (Number(item.maxMarks) || 0), 0);
}

export function computeEvaluationTotal(
  criterionScores: Record<string, number>,
  scheme: MarkingCriterionDef[]
): number {
  let total = 0;
  for (const crit of scheme) {
    const raw = Number(criterionScores[crit.id] ?? 0);
    const clamped = Math.max(0, Math.min(crit.maxMarks, Number.isFinite(raw) ? raw : 0));
    total += clamped;
  }
  return Math.round(total * 100) / 100;
}

export function formatScore(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '-';
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/\.?0+$/, '');
}

/** Formats Firestore timestamps (Timestamp / ISO string / epoch) for display. */
export function formatSubmissionTime(value: unknown): string {
  if (value == null || value === '') return '—';
  let date: Date | null = null;
  if (value instanceof Date) {
    date = value;
  } else if (typeof value === 'string' || typeof value === 'number') {
    date = new Date(value);
  } else if (typeof value === 'object') {
    const v = value as { toDate?: unknown; seconds?: unknown };
    if (typeof v.toDate === 'function') {
      try {
        date = (v.toDate as () => Date)();
      } catch {
        date = null;
      }
    } else if (typeof v.seconds === 'number') {
      date = new Date(v.seconds * 1000);
    }
  }
  if (!date || Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Pending';

/**
 * Attendance-style outcome for one student in one review:
 * Present = submitted the review form; Absent = evaluation has started and
 * no submission exists; otherwise Pending (still awaiting submission).
 */
export function getAttendanceStatus(
  hasSubmission: boolean,
  evaluationStarted: boolean
): AttendanceStatus {
  if (hasSubmission) return 'Present';
  return evaluationStarted ? 'Absent' : 'Pending';
}

export function sanitizeFirestoreId(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned.slice(0, 64) || `id_${Date.now()}`;
}

export function createRandomToken(length = 28): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => chars[byte % chars.length]).join('');
}

export function buildStudentResultRows(params: {
  students: Student[];
  review: Review;
  submissions: ReviewSubmission[];
  evaluations: FacultyEvaluation[];
}): StudentResultRow[] {
  const { students, review, submissions, evaluations } = params;

  const submissionByStudent = new Map<string, ReviewSubmission>();
  for (const sub of submissions) {
    if (sub.reviewId === review.id) {
      submissionByStudent.set(sub.studentId, sub);
    }
  }

  const evalsByStudent = new Map<string, Partial<Record<FacultySlotId, FacultyEvaluation>>>();
  for (const ev of evaluations) {
    if (ev.reviewId !== review.id) continue;
    const current = evalsByStudent.get(ev.studentId) ?? {};
    current[ev.facultyId] = ev;
    evalsByStudent.set(ev.studentId, current);
  }

  const maxMarks = computeMarkingSchemeTotal(review.markingScheme);

  return students
    .slice()
    .sort((a, b) => a.regNo.localeCompare(b.regNo, undefined, { numeric: true }))
    .map((student) => {
      const evaluationsByFaculty = evalsByStudent.get(student.id) ?? {};
      const submittedScores: number[] = [];
      let draftCount = 0;

      for (const slot of FACULTY_SLOT_IDS) {
        const ev = evaluationsByFaculty[slot];
        if (!ev) continue;
        if (ev.status === 'Submitted') {
          submittedScores.push(ev.totalMarks);
        } else {
          draftCount += 1;
        }
      }

      const averageScore =
        submittedScores.length > 0
          ? Math.round(
              (submittedScores.reduce((acc, s) => acc + s, 0) / submittedScores.length) * 100
            ) / 100
          : null;

      const percentage =
        averageScore !== null && maxMarks > 0
          ? Math.round((averageScore / maxMarks) * 1000) / 10
          : null;

      return {
        student,
        review,
        submission: submissionByStudent.get(student.id) ?? null,
        evaluationsByFaculty,
        submittedCount: submittedScores.length,
        draftCount,
        averageScore,
        maxMarks,
        percentage,
      };
    });
}

export function buildCumulativeResultRows(params: {
  students: Student[];
  reviews: Review[];
  submissions: ReviewSubmission[];
  evaluations: FacultyEvaluation[];
}): CumulativeStudentResultRow[] {
  const { students, reviews, submissions, evaluations } = params;
  const sortedReviews = reviews.slice().sort((a, b) => a.order - b.order);

  const subMap = new Map<string, ReviewSubmission>();
  for (const sub of submissions) {
    subMap.set(`${sub.reviewId}::${sub.studentId}`, sub);
  }

  const evalMap = new Map<string, FacultyEvaluation[]>();
  for (const ev of evaluations) {
    const key = `${ev.reviewId}::${ev.studentId}`;
    const list = evalMap.get(key) ?? [];
    list.push(ev);
    evalMap.set(key, list);
  }

  const reviewMaxById = new Map<string, number>();
  let totalMaxMarks = 0;
  for (const rev of sortedReviews) {
    const max = computeMarkingSchemeTotal(rev.markingScheme);
    reviewMaxById.set(rev.id, max);
    totalMaxMarks += max;
  }

  return students
    .slice()
    .sort((a, b) => a.regNo.localeCompare(b.regNo, undefined, { numeric: true }))
    .map((student) => {
      const perReview: Record<string, CumulativeReviewCell> = {};
      const anyEvaluatedByFaculty: Partial<Record<FacultySlotId, boolean>> = {};
      let submittedReviewsCount = 0;
      let gradedReviewsCount = 0;
      let rawCumulativeSum = 0;
      let gradedMaxMarks = 0;
      let totalDocsCount = 0;

      for (const rev of sortedReviews) {
        const key = `${rev.id}::${student.id}`;
        const submission = subMap.get(key) ?? null;
        const docsCount = submission?.uploadedFiles?.length ?? 0;
        if (submission) submittedReviewsCount += 1;
        totalDocsCount += docsCount;

        const evList = evalMap.get(key) ?? [];
        const submittedScores: number[] = [];
        for (const ev of evList) {
          if (ev.status === 'Submitted') {
            submittedScores.push(ev.totalMarks);
            anyEvaluatedByFaculty[ev.facultyId] = true;
          }
        }

        const averageScore =
          submittedScores.length > 0
            ? Math.round(
                (submittedScores.reduce((acc, s) => acc + s, 0) / submittedScores.length) * 100
              ) / 100
            : null;
        const maxMarks = reviewMaxById.get(rev.id) ?? 0;

        if (averageScore !== null) {
          gradedReviewsCount += 1;
          rawCumulativeSum += averageScore;
          gradedMaxMarks += maxMarks;
        }

        perReview[rev.id] = {
          reviewId: rev.id,
          submission,
          submittedCount: submittedScores.length,
          averageScore,
          maxMarks,
          docsCount,
        };
      }

      const rawCumulativeTotal =
        gradedReviewsCount > 0 ? Math.round(rawCumulativeSum * 100) / 100 : null;
      const cumulativePercentage =
        rawCumulativeTotal !== null && totalMaxMarks > 0
          ? Math.round((rawCumulativeTotal / totalMaxMarks) * 1000) / 10
          : null;

      return {
        student,
        perReview,
        submittedReviewsCount,
        gradedReviewsCount,
        totalReviewsCount: sortedReviews.length,
        rawCumulativeTotal,
        totalMaxMarks,
        gradedMaxMarks,
        cumulativePercentage,
        totalDocsCount,
        anyEvaluatedByFaculty,
      };
    });
}

export function computeDaysBetweenDates(isoDateA: string, isoDateB: string): number | null {
  if (!isoDateA || !isoDateB) return null;
  const a = Date.parse(isoDateA);
  const b = Date.parse(isoDateB);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round(Math.abs(b - a) / (1000 * 60 * 60 * 24));
}

export function computeCumulativeFacultyStats(params: {
  facultyList: FacultyProfile[];
  batches: Batch[];
  reviewsByBatch: Record<string, Review[]>;
  evaluationsByBatch: Record<string, FacultyEvaluation[]>;
}): FacultyCumulativeStat[] {
  const { facultyList, batches, reviewsByBatch, evaluationsByBatch } = params;

  const batchMap = new Map(batches.map((b) => [b.id, b]));

  return facultyList
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((faculty) => {
      let submittedCount = 0;
      let draftCount = 0;
      let totalMarksAwarded = 0;
      const breakdownMap = new Map<
        string,
        {
          batchId: string;
          batchName: string;
          reviewId: string;
          reviewTitle: string;
          submittedCount: number;
          draftCount: number;
          marksSum: number;
        }
      >();

      for (const batch of batches) {
        const evals = evaluationsByBatch[batch.id] ?? [];
        const reviews = reviewsByBatch[batch.id] ?? [];
        const reviewMap = new Map(reviews.map((r) => [r.id, r]));

        for (const ev of evals) {
          if (ev.facultyId !== faculty.id && ev.facultyEmail.toLowerCase() !== faculty.email.toLowerCase()) {
            continue;
          }
          const key = `${batch.id}::${ev.reviewId}`;
          const rev = reviewMap.get(ev.reviewId);
          const entry = breakdownMap.get(key) ?? {
            batchId: batch.id,
            batchName: batchMap.get(batch.id)?.name || batch.id,
            reviewId: ev.reviewId,
            reviewTitle: rev?.title || ev.reviewId,
            submittedCount: 0,
            draftCount: 0,
            marksSum: 0,
          };

          if (ev.status === 'Submitted') {
            submittedCount += 1;
            totalMarksAwarded += ev.totalMarks;
            entry.submittedCount += 1;
            entry.marksSum += ev.totalMarks;
          } else {
            draftCount += 1;
            entry.draftCount += 1;
          }

          breakdownMap.set(key, entry);
        }
      }

      const averageMarksAwarded =
        submittedCount > 0 ? Math.round((totalMarksAwarded / submittedCount) * 100) / 100 : null;

      return {
        faculty,
        submittedCount,
        draftCount,
        totalMarksAwarded: Math.round(totalMarksAwarded * 100) / 100,
        averageMarksAwarded,
        reviewBreakdown: Array.from(breakdownMap.values()).map((item) => ({
          batchId: item.batchId,
          batchName: item.batchName,
          reviewId: item.reviewId,
          reviewTitle: item.reviewTitle,
          submittedCount: item.submittedCount,
          draftCount: item.draftCount,
          averageMarks:
            item.submittedCount > 0
              ? Math.round((item.marksSum / item.submittedCount) * 100) / 100
              : null,
        })),
      };
    });
}
