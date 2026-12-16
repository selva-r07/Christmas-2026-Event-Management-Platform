import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { Batch, FacultyProfile, Review, StudentResultRow } from '../types/portal';
import { displayRegNo } from './regNo';
import { formatScore } from './scoring';

function safeExcelText(value: string): string {
  const str = String(value ?? '');
  return /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
}

export function exportFilteredResultsExcel(params: {
  batch: Batch;
  review: Review;
  rows: StudentResultRow[];
  facultyList: FacultyProfile[];
  filterSummary: string;
}) {
  const { batch, review, rows, facultyList, filterSummary } = params;
  const activeFaculty = facultyList.slice().sort((a, b) => a.id.localeCompare(b.id));

  const sheetRows = rows.map((row) => {
    const base: Record<string, string | number> = {
      'Reg. No.': safeExcelText(displayRegNo(row.student.regNo)),
      'Student Name': safeExcelText(row.student.name),
      'College Email': safeExcelText(row.student.email),
      'Project Title': safeExcelText(row.student.projectTitle || '—'),
      'Project Domain': safeExcelText(row.student.projectDomain || '—'),
      'Submission Status': row.submission ? 'Submitted' : 'Pending',
      'Evaluations Submitted': `${row.submittedCount}/${activeFaculty.filter((f) => f.active).length}`,
    };

    for (const fac of activeFaculty) {
      const ev = row.evaluationsByFaculty[fac.id];
      base[`${safeExcelText(fac.name)} (${fac.id.toUpperCase()})`] = ev
        ? ev.status === 'Submitted'
          ? ev.totalMarks
          : `${ev.totalMarks} (Draft)`
        : '—';
    }

    base['Average Score'] = row.averageScore !== null ? row.averageScore : '—';
    base['Max Marks'] = row.maxMarks;
    base['Percentage (%)'] = row.percentage !== null ? `${row.percentage}%` : '—';

    return base;
  });

  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(sheetRows);

  const metaSheet = XLSX.utils.aoa_to_sheet([
    ['Department of Data Science · Loyola College, Chennai'],
    ['Project Evaluation Management Portal — Evaluation Sheet'],
    ['Batch', `${batch.name} (${batch.program})`],
    ['Review', review.title],
    ['Max Marks', review.totalMaxMarks],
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
  filterSummary: string;
}) {
  const { batch, review, rows, facultyList, filterSummary } = params;
  const activeFaculty = facultyList.slice().sort((a, b) => a.id.localeCompare(b.id));

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  doc.setFontSize(14);
  doc.setTextColor(20, 20, 25);
  doc.text('Department of Data Science · Loyola College, Chennai', 40, 38);

  doc.setFontSize(10);
  doc.setTextColor(90, 95, 105);
  doc.text(
    `${batch.name} (${batch.program}) · ${review.title} · Max Marks: ${review.totalMaxMarks}`,
    40,
    56
  );
  doc.text(`Filters: ${filterSummary || 'None'} · Records: ${rows.length}`, 40, 72);

  const headers = [
    'Reg. No.',
    'Student Name',
    'Project Title',
    'Submission',
    ...activeFaculty.map((f) => f.name.split(' ').slice(0, 2).join(' ')),
    `Avg / ${review.totalMaxMarks}`,
  ];

  const body = rows.map((row) => [
    displayRegNo(row.student.regNo),
    row.student.name,
    row.student.projectTitle || '—',
    row.submission ? 'Submitted' : 'Pending',
    ...activeFaculty.map((f) => {
      const ev = row.evaluationsByFaculty[f.id];
      if (!ev) return '—';
      return ev.status === 'Submitted' ? formatScore(ev.totalMarks) : `${formatScore(ev.totalMarks)}*`;
    }),
    row.averageScore !== null ? formatScore(row.averageScore) : '—',
  ]);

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
