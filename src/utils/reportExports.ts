import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  Batch,
  CumulativeStudentResultRow,
  FacultyProfile,
  Review,
  StudentResultRow,
} from '../types/portal';
import { displayRegNo } from './regNo';
import { formatScore, getAttendanceStatus } from './scoring';

function safeExcelText(value: string): string {
  const str = String(value ?? '');
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

function computeScaledScore(
  score: number | null,
  maxMarks: number,
  roundTotal: number
): number | null {
  if (score === null || maxMarks <= 0 || roundTotal <= 0) return null;
  return Math.round((score / maxMarks) * roundTotal * 10) / 10;
}

export function exportFilteredResultsExcel(params: {
  batch: Batch;
  review: Review;
  rows: StudentResultRow[];
  facultyList: FacultyProfile[];
  roundTotal?: number;
  filterSummary: string;
}) {
  const { batch, review, rows, facultyList, filterSummary } = params;
  const effectiveRoundTotal =
    params.roundTotal && params.roundTotal > 0 ? params.roundTotal : review.totalMaxMarks;
  const activeFaculty = facultyList.slice().sort((a, b) => a.id.localeCompare(b.id));
  const activeFacultyCount = activeFaculty.filter((f) => f.active).length;

  const sheetRows = rows.map((row) => {
    const docs = row.submission?.uploadedFiles ?? [];
    const base: Record<string, string | number> = {
      'Reg. No.': safeExcelText(displayRegNo(row.student.regNo)),
      'Student Name': safeExcelText(row.student.name),
      'College Email': safeExcelText(row.student.email),
      'Project Title': safeExcelText(row.student.projectTitle || '—'),
      'Project Domain': safeExcelText(row.student.projectDomain || '—'),
      'Submission Status': getAttendanceStatus(
        Boolean(row.submission),
        review.evaluationOpen === true ||
          rows.some((r) => Object.values(r.evaluationsByFaculty).some(Boolean))
      ),
      Docs: docs.length,
      'Submitted Files': safeExcelText(
        docs.length > 0 ? docs.map((d) => d.fileName).join(', ') : '—'
      ),
      'Evaluations Submitted': `${row.submittedCount}/${activeFacultyCount}`,
    };

    for (const fac of activeFaculty) {
      const ev = row.evaluationsByFaculty[fac.id];
      base[`${safeExcelText(fac.name)} (${fac.id.toUpperCase()})`] = ev
        ? ev.status === 'Submitted'
          ? ev.totalMarks
          : `${ev.totalMarks} (Draft)`
        : '—';
    }

    const scaled = computeScaledScore(row.averageScore, row.maxMarks, effectiveRoundTotal);
    base['Average Score'] = row.averageScore !== null ? row.averageScore : '—';
    base['Max Marks'] = row.maxMarks;
    base['Percentage (%)'] = row.percentage !== null ? `${row.percentage}%` : '—';
    base[`Final / ${formatScore(effectiveRoundTotal)}`] = scaled !== null ? scaled : '—';

    return base;
  });

  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(sheetRows);

  const metaSheet = XLSX.utils.aoa_to_sheet([
    ['LOYOLA PEMP · Department of Data Science · Loyola College, Chennai'],
    ['Project Evaluation Management Portal — Evaluation Sheet'],
    ['Batch', `${batch.name} (${batch.program})`],
    ['Review', review.title],
    ['Max Marks', review.totalMaxMarks],
    ['Round Total Target', effectiveRoundTotal],
    ['Applied Filters', filterSummary || 'None (All records)'],
    ['Exported Rows', rows.length],
    ['Generated At', new Date().toLocaleString()],
  ]);

  XLSX.utils.book_append_sheet(workbook, worksheet, 'Evaluation_Results');
  XLSX.utils.book_append_sheet(workbook, metaSheet, 'Report_Summary');

  const safeBatch = batch.name.replace(/[^a-zA-Z0-9_-]+/g, '_');
  const safeReview = review.title.replace(/[^a-zA-Z0-9_-]+/g, '_');
  XLSX.writeFile(workbook, `${safeBatch}_${safeReview}_Evaluations.xlsx`);
}

export function exportFilteredResultsPdf(params: {
  batch: Batch;
  review: Review;
  rows: StudentResultRow[];
  facultyList: FacultyProfile[];
  roundTotal?: number;
  filterSummary: string;
}) {
  const { batch, review, rows, facultyList, filterSummary } = params;
  const effectiveRoundTotal =
    params.roundTotal && params.roundTotal > 0 ? params.roundTotal : review.totalMaxMarks;
  const activeFaculty = facultyList.slice().sort((a, b) => a.id.localeCompare(b.id));

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  doc.setFontSize(14);
  doc.setTextColor(20, 20, 25);
  doc.text('LOYOLA PEMP · Department of Data Science · Loyola College, Chennai', 40, 38);

  doc.setFontSize(10);
  doc.setTextColor(90, 95, 105);
  doc.text(
    `${batch.name} (${batch.program}) · ${review.title} · Max: ${review.totalMaxMarks} · Final: /${formatScore(effectiveRoundTotal)}`,
    40,
    56
  );
  doc.text(`Filters: ${filterSummary || 'None'} · Records: ${rows.length}`, 40, 72);

  const headers = [
    'Reg. No.',
    'Student Name',
    'Project Title',
    'Form',
    'Docs',
    ...activeFaculty.map((f) => f.name.split(' ').slice(0, 2).join(' ')),
    `Avg / ${review.totalMaxMarks}`,
    '%',
    `Final / ${formatScore(effectiveRoundTotal)}`,
  ];

  const body = rows.map((row) => {
    const docsCount = row.submission?.uploadedFiles?.length ?? 0;
    const scaled = computeScaledScore(row.averageScore, row.maxMarks, effectiveRoundTotal);
    return [
      displayRegNo(row.student.regNo),
      row.student.name,
      row.student.projectTitle || '—',
      getAttendanceStatus(
        Boolean(row.submission),
        review.evaluationOpen === true ||
          rows.some((r) => Object.values(r.evaluationsByFaculty).some(Boolean))
      ),
      String(docsCount),
      ...activeFaculty.map((f) => {
        const ev = row.evaluationsByFaculty[f.id];
        if (!ev) return '—';
        return ev.status === 'Submitted'
          ? formatScore(ev.totalMarks)
          : `${formatScore(ev.totalMarks)}*`;
      }),
      row.averageScore !== null ? formatScore(row.averageScore) : '—',
      row.percentage !== null ? `${row.percentage}%` : '—',
      scaled !== null ? formatScore(scaled) : '—',
    ];
  });

  autoTable(doc, {
    startY: 88,
    head: [headers],
    body,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 4,
      textColor: [25, 25, 30],
      lineColor: [215, 220, 228],
    },
    headStyles: {
      fillColor: [28, 28, 32],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [246, 248, 252],
    },
  });

  const safeBatch = batch.name.replace(/[^a-zA-Z0-9_-]+/g, '_');
  const safeReview = review.title.replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`${safeBatch}_${safeReview}_Evaluations.pdf`);
}

export function exportCumulativeResultsExcel(params: {
  batch: Batch;
  reviews: Review[];
  rows: CumulativeStudentResultRow[];
  roundTotal: number;
  filterSummary: string;
}) {
  const { batch, reviews, rows, roundTotal, filterSummary } = params;
  const sortedReviews = reviews.slice().sort((a, b) => a.order - b.order);
  const totalMaxMarks = sortedReviews.reduce((s, r) => s + (r.totalMaxMarks || 0), 0);
  const effectiveRoundTotal = roundTotal > 0 ? roundTotal : totalMaxMarks;

  const sheetRows = rows.map((row) => {
    const base: Record<string, string | number> = {
      'Reg. No.': safeExcelText(displayRegNo(row.student.regNo)),
      'Student Name': safeExcelText(row.student.name),
      'College Email': safeExcelText(row.student.email),
      'Project Title': safeExcelText(row.student.projectTitle || '—'),
      'Project Domain': safeExcelText(row.student.projectDomain || '—'),
      'Forms Submitted': `${row.submittedReviewsCount}/${row.totalReviewsCount}`,
      Docs: row.totalDocsCount,
    };

    for (const rev of sortedReviews) {
      const cell = row.perReview[rev.id];
      base[`${safeExcelText(rev.title)} (/${rev.totalMaxMarks})`] =
        cell && cell.averageScore !== null ? cell.averageScore : '—';
    }

    const scaled = computeScaledScore(
      row.rawCumulativeTotal,
      row.totalMaxMarks,
      effectiveRoundTotal
    );
    base[`Cumulative / ${totalMaxMarks}`] =
      row.rawCumulativeTotal !== null ? row.rawCumulativeTotal : '—';
    base['Percentage (%)'] =
      row.cumulativePercentage !== null ? `${row.cumulativePercentage}%` : '—';
    base[`Final / ${formatScore(effectiveRoundTotal)}`] = scaled !== null ? scaled : '—';

    return base;
  });

  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(sheetRows);

  const metaSheet = XLSX.utils.aoa_to_sheet([
    ['LOYOLA PEMP · Department of Data Science · Loyola College, Chennai'],
    ['Project Evaluation Management Portal — Cumulative All-Reviews Sheet'],
    ['Batch', `${batch.name} (${batch.program})`],
    ['Reviews Included', sortedReviews.map((r) => `${r.title} (${r.totalMaxMarks}m)`).join(', ')],
    ['Total Cumulative Max Marks', totalMaxMarks],
    ['Round Total Target', effectiveRoundTotal],
    ['Applied Filters', filterSummary || 'None (All records)'],
    ['Exported Rows', rows.length],
    ['Generated At', new Date().toLocaleString()],
  ]);

  XLSX.utils.book_append_sheet(workbook, worksheet, 'Cumulative_Results');
  XLSX.utils.book_append_sheet(workbook, metaSheet, 'Report_Summary');

  const safeBatch = batch.name.replace(/[^a-zA-Z0-9_-]+/g, '_');
  XLSX.writeFile(workbook, `${safeBatch}_Cumulative_All_Reviews.xlsx`);
}

export function exportCumulativeResultsPdf(params: {
  batch: Batch;
  reviews: Review[];
  rows: CumulativeStudentResultRow[];
  roundTotal: number;
  filterSummary: string;
}) {
  const { batch, reviews, rows, roundTotal, filterSummary } = params;
  const sortedReviews = reviews.slice().sort((a, b) => a.order - b.order);
  const totalMaxMarks = sortedReviews.reduce((s, r) => s + (r.totalMaxMarks || 0), 0);
  const effectiveRoundTotal = roundTotal > 0 ? roundTotal : totalMaxMarks;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  doc.setFontSize(14);
  doc.setTextColor(20, 20, 25);
  doc.text('LOYOLA PEMP · Department of Data Science · Loyola College, Chennai', 40, 38);

  doc.setFontSize(10);
  doc.setTextColor(90, 95, 105);
  doc.text(
    `${batch.name} (${batch.program}) · Cumulative All Reviews · Total: ${totalMaxMarks} · Final: /${formatScore(effectiveRoundTotal)}`,
    40,
    56
  );
  doc.text(`Filters: ${filterSummary || 'None'} · Records: ${rows.length}`, 40, 72);

  const headers = [
    'Reg. No.',
    'Student Name',
    'Project Title',
    'Forms',
    'Docs',
    ...sortedReviews.map((r) => `${r.title} (/${r.totalMaxMarks})`),
    `Total / ${totalMaxMarks}`,
    '%',
    `Final / ${formatScore(effectiveRoundTotal)}`,
  ];

  const body = rows.map((row) => {
    const scaled = computeScaledScore(
      row.rawCumulativeTotal,
      row.totalMaxMarks,
      effectiveRoundTotal
    );
    return [
      displayRegNo(row.student.regNo),
      row.student.name,
      row.student.projectTitle || '—',
      `${row.submittedReviewsCount}/${row.totalReviewsCount}`,
      String(row.totalDocsCount),
      ...sortedReviews.map((r) => {
        const cell = row.perReview[r.id];
        return cell && cell.averageScore !== null ? formatScore(cell.averageScore) : '—';
      }),
      row.rawCumulativeTotal !== null ? formatScore(row.rawCumulativeTotal) : '—',
      row.cumulativePercentage !== null ? `${row.cumulativePercentage}%` : '—',
      scaled !== null ? formatScore(scaled) : '—',
    ];
  });

  autoTable(doc, {
    startY: 88,
    head: [headers],
    body,
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 4,
      textColor: [25, 25, 30],
      lineColor: [215, 220, 228],
    },
    headStyles: {
      fillColor: [28, 28, 32],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [246, 248, 252],
    },
  });

  const safeBatch = batch.name.replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`${safeBatch}_Cumulative_All_Reviews.pdf`);
}
