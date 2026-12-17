import jsPDF from 'jspdf';
import autoTable, { type Styles } from 'jspdf-autotable';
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

const A4_LANDSCAPE_WIDTH_PT = 841.89;
const A4_LANDSCAPE_HEIGHT_PT = 595.28;
const PDF_MARGIN_X = 24;
const PDF_USABLE_WIDTH_PT = A4_LANDSCAPE_WIDTH_PT - PDF_MARGIN_X * 2; // 793.89 pt
const PDF_CONTINUATION_TOP_PT = 56;
const PDF_BOTTOM_MARGIN_PT = 34;

interface ColumnSpec {
  minWidth: number;
  preferredWidth: number;
  flexWeight: number;
  halign: 'left' | 'center' | 'right';
}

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

function compactPdfText(value: string | undefined | null, maxChars: number): string {
  const normalized = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (!normalized) return '-';
  if (normalized.length <= maxChars) return normalized;
  return `${normalized.slice(0, Math.max(1, maxChars - 3)).trimEnd()}...`;
}

function compactStaffName(fullName: string, maxChars = 11): string {
  const cleaned = fullName.replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Staff';
  const parts = cleaned.split(' ').filter((p) => p.length > 0);
  // Skip common honorifics when picking a crisp short name for tight multi-staff headers
  const withoutHonorific =
    parts.length > 1 && /^(dr|prof|mr|ms|mrs|shri)\.?$/i.test(parts[0])
      ? parts.slice(1)
      : parts;
  const candidate = withoutHonorific[0] || parts[0];
  if (candidate.length <= maxChars) return candidate;
  return `${candidate.slice(0, maxChars - 2)}.`;
}

function compactReviewLabel(review: Review, index: number): string {
  const match = review.title.match(/review\s*([0-9]+|[a-z])/i);
  if (match) {
    return `R${match[1]}`;
  }
  const short = review.title.replace(/\s+/g, ' ').trim();
  if (short.length <= 8) return short;
  return `R${index + 1}`;
}

/**
 * Guarantees that every column fits strictly within A4 Landscape printable width
 * (793.89 pt) without clipping, horizontal overflow, or squished numeric marks.
 */
function solveA4ColumnWidths(specs: ColumnSpec[], usableWidth = PDF_USABLE_WIDTH_PT): number[] {
  const totalPref = specs.reduce((s, c) => s + c.preferredWidth, 0);
  const totalMin = specs.reduce((s, c) => s + c.minWidth, 0);

  if (totalPref <= usableWidth) {
    const surplus = usableWidth - totalPref;
    const totalWeight = specs.reduce((s, c) => s + c.flexWeight, 0);
    if (totalWeight <= 0) {
      const perCol = surplus / specs.length;
      return specs.map((c) => Number((c.preferredWidth + perCol).toFixed(2)));
    }
    return specs.map((c) =>
      Number((c.preferredWidth + (surplus * c.flexWeight) / totalWeight).toFixed(2))
    );
  }

  if (totalMin <= usableWidth) {
    const availableShrink = totalPref - totalMin;
    const neededShrink = totalPref - usableWidth;
    const ratio = availableShrink > 0 ? neededShrink / availableShrink : 0;
    return specs.map((c) =>
      Number((c.preferredWidth - (c.preferredWidth - c.minWidth) * ratio).toFixed(2))
    );
  }

  // Extreme column count fallback: keep proportions from minWidth so sum === usableWidth
  const scale = usableWidth / totalMin;
  return specs.map((c) => Number((c.minWidth * scale).toFixed(2)));
}

function resolveAdaptiveTypography(columnCount: number) {
  if (columnCount <= 10) {
    return { fontSize: 8.2, headFontSize: 7.8, cellPadding: 4.5 };
  }
  if (columnCount <= 13) {
    return { fontSize: 7.5, headFontSize: 7.1, cellPadding: 3.5 };
  }
  if (columnCount <= 16) {
    return { fontSize: 7.0, headFontSize: 6.6, cellPadding: 3.0 };
  }
  return { fontSize: 6.4, headFontSize: 6.1, cellPadding: 2.5 };
}

function drawFirstPageBanner(
  doc: jsPDF,
  params: {
    reportTitle: string;
    batchLabel: string;
    modeLabel: string;
    scaleLabel: string;
    recordsLabel: string;
    filterText: string;
    keyLine?: string;
  }
): number {
  const { reportTitle, batchLabel, modeLabel, scaleLabel, recordsLabel, filterText, keyLine } =
    params;

  // Deep institutional header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, A4_LANDSCAPE_WIDTH_PT, 54, 'F');
  doc.setFillColor(10, 132, 255);
  doc.rect(0, 54, A4_LANDSCAPE_WIDTH_PT, 2.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    'LOYOLA COLLEGE (AUTONOMOUS), CHENNAI  |  DEPARTMENT OF DATA SCIENCE',
    PDF_MARGIN_X,
    18
  );

  doc.setFontSize(13.5);
  doc.setTextColor(255, 255, 255);
  doc.text(reportTitle, PDF_MARGIN_X, 34);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  doc.setTextColor(203, 213, 225);
  doc.text('LOYOLA PEMP - Project Evaluation Management Portal', PDF_MARGIN_X, 46);

  // Right-side A4 sheet tag
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(147, 197, 253);
  doc.text('OFFICIAL MARKSHEET (A4 LANDSCAPE)', A4_LANDSCAPE_WIDTH_PT - PDF_MARGIN_X, 24, {
    align: 'right',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `Generated: ${new Date().toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })}`,
    A4_LANDSCAPE_WIDTH_PT - PDF_MARGIN_X,
    38,
    { align: 'right' }
  );

  // Metadata summary box
  const metaY = 64;
  const metaH = filterText ? 34 : 24;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.7);
  doc.roundedRect(PDF_MARGIN_X, metaY, PDF_USABLE_WIDTH_PT, metaH, 4, 4, 'FD');

  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  const colW = PDF_USABLE_WIDTH_PT / 4;

  const drawMetaCell = (idx: number, label: string, val: string) => {
    const x = PDF_MARGIN_X + 10 + idx * colW;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(100, 116, 139);
    doc.text(label, x, metaY + 14.5);
    const labelWidth = doc.getTextWidth(`${label} `);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    const maxValChars = Math.max(12, Math.floor((colW - labelWidth - 18) / 4.2));
    doc.text(compactPdfText(val, maxValChars), x + labelWidth, metaY + 14.5);
  };

  drawMetaCell(0, 'Batch:', batchLabel);
  drawMetaCell(1, 'Scope:', modeLabel);
  drawMetaCell(2, 'Scoring:', scaleLabel);
  drawMetaCell(3, 'Summary:', recordsLabel);

  if (filterText) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(71, 85, 105);
    doc.text(
      compactPdfText(`Active Filters: ${filterText}`, 145),
      PDF_MARGIN_X + 10,
      metaY + 27.5
    );
  }

  let nextY = metaY + metaH + 8;

  if (keyLine) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(51, 65, 85);
    const wrapped = doc.splitTextToSize(keyLine, PDF_USABLE_WIDTH_PT) as string[];
    const limited = wrapped.slice(0, 2);
    doc.text(limited, PDF_MARGIN_X, nextY + 6);
    nextY += limited.length * 9.5 + 4;
  }

  return nextY;
}

function drawContinuationHeader(doc: jsPDF, titleText: string) {
  doc.setFillColor(248, 250, 252);
  doc.rect(0, 0, A4_LANDSCAPE_WIDTH_PT, 44, 'F');
  doc.setDrawColor(10, 132, 255);
  doc.setLineWidth(1.2);
  doc.line(PDF_MARGIN_X, 44, A4_LANDSCAPE_WIDTH_PT - PDF_MARGIN_X, 44);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(15, 23, 42);
  doc.text('LOYOLA PEMP  |  Department of Data Science', PDF_MARGIN_X, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(
    compactPdfText(titleText, 95),
    A4_LANDSCAPE_WIDTH_PT - PDF_MARGIN_X,
    22,
    { align: 'right' }
  );
  doc.setFontSize(7.2);
  doc.text('Continued from previous page', PDF_MARGIN_X, 34);
}

function drawSignatureAndFooters(
  doc: jsPDF,
  params: { legendNote: string; timestamp: string }
) {
  const docWithTable = doc as jsPDF & { lastAutoTable?: { finalY?: number } };
  let cursorY = (docWithTable.lastAutoTable?.finalY ?? 120) + 26;

  // Ensure signature strip never collides with bottom page footer
  if (cursorY + 58 > A4_LANDSCAPE_HEIGHT_PT - PDF_BOTTOM_MARGIN_PT) {
    doc.addPage('a4', 'landscape');
    drawContinuationHeader(doc, 'Verification & Signatures');
    cursorY = PDF_CONTINUATION_TOP_PT + 34;
  }

  const sigLabels = [
    'Faculty Evaluator(s)',
    'Project Coordinator',
    'Head of Department',
  ];
  const slotWidth = PDF_USABLE_WIDTH_PT / 3;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.7);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);

  sigLabels.forEach((label, idx) => {
    const centerX = PDF_MARGIN_X + slotWidth * idx + slotWidth / 2;
    const lineHalf = 78;
    doc.line(centerX - lineHalf, cursorY + 18, centerX + lineHalf, cursorY + 18);
    doc.text(label, centerX, cursorY + 30, { align: 'center' });
  });

  // Stamp consistent page numbers & notes on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    const footerY = A4_LANDSCAPE_HEIGHT_PT - 16;
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.6);
    doc.line(PDF_MARGIN_X, footerY - 10, A4_LANDSCAPE_WIDTH_PT - PDF_MARGIN_X, footerY - 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(params.legendNote, PDF_MARGIN_X, footerY);
    doc.text(
      `Generated ${params.timestamp}   |   Page ${p} of ${totalPages}`,
      A4_LANDSCAPE_WIDTH_PT - PDF_MARGIN_X,
      footerY,
      { align: 'right' }
    );
  }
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
  const activeFaculty = facultyList
    .filter((f) => f.active !== false)
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id));

  const useCompactStaffHeaders = activeFaculty.length >= 5;
  const includeEvalCol = activeFaculty.length > 0 && activeFaculty.length <= 4;
  const evaluationStarted =
    review.evaluationOpen === true ||
    rows.some((r) => Object.values(r.evaluationsByFaculty).some(Boolean));

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  const gradedStudents = rows.filter((r) => r.averageScore !== null);
  const classMeanAvg =
    gradedStudents.length > 0
      ? gradedStudents.reduce((s, r) => s + (r.averageScore ?? 0), 0) / gradedStudents.length
      : null;

  const staffKeyLine =
    useCompactStaffHeaders && activeFaculty.length > 0
      ? `Evaluators Key: ${activeFaculty
          .map((f, idx) => `S${idx + 1}: ${f.name}`)
          .join('  |  ')}`
      : undefined;

  const startY = drawFirstPageBanner(doc, {
    reportTitle: `${review.title} - Evaluation Results Sheet`,
    batchLabel: `${batch.name} (${batch.program})`,
    modeLabel: `${review.title} (${activeFaculty.length} Staff)`,
    scaleLabel: `Max ${review.totalMaxMarks}  |  Final /${formatScore(effectiveRoundTotal)}`,
    recordsLabel: `${rows.length} Students (${gradedStudents.length} Graded)`,
    filterText: filterSummary,
    keyLine: staffKeyLine,
  });

  const staffColSpecs: ColumnSpec[] = activeFaculty.map(() => ({
    minWidth: activeFaculty.length >= 6 ? 41 : 47,
    preferredWidth: activeFaculty.length <= 3 ? 68 : activeFaculty.length <= 5 ? 56 : 47,
    flexWeight: 0.35,
    halign: 'right',
  }));

  const specs: ColumnSpec[] = [
    { minWidth: 20, preferredWidth: 24, flexWeight: 0, halign: 'center' }, // #
    { minWidth: 56, preferredWidth: 66, flexWeight: 0.1, halign: 'left' }, // Reg. No.
    { minWidth: 82, preferredWidth: 118, flexWeight: 1.15, halign: 'left' }, // Name
    { minWidth: 92, preferredWidth: 155, flexWeight: 1.5, halign: 'left' }, // Project
    { minWidth: 38, preferredWidth: 44, flexWeight: 0, halign: 'center' }, // Status
    ...staffColSpecs,
    ...(includeEvalCol
      ? [{ minWidth: 30, preferredWidth: 34, flexWeight: 0, halign: 'center' as const }]
      : []),
    { minWidth: 38, preferredWidth: 44, flexWeight: 0, halign: 'right' }, // Avg
    { minWidth: 30, preferredWidth: 34, flexWeight: 0, halign: 'right' }, // %
    { minWidth: 42, preferredWidth: 48, flexWeight: 0, halign: 'right' }, // Final
  ];

  const colWidths = solveA4ColumnWidths(specs);
  const typo = resolveAdaptiveTypography(specs.length);

  const columnStyles: Record<string, Partial<Styles>> = {};
  specs.forEach((spec, idx) => {
    columnStyles[String(idx)] = {
      cellWidth: colWidths[idx],
      halign: spec.halign,
    };
  });

  const staffHeaders = activeFaculty.map((f, idx) =>
    useCompactStaffHeaders
      ? `S${idx + 1}\n${compactStaffName(f.name, 9)}`
      : f.name.split(' ').slice(0, 2).join('\n')
  );

  const headers = [
    '#',
    'Reg. No.',
    'Student Name',
    'Project Title',
    'Status',
    ...staffHeaders,
    ...(includeEvalCol ? ['Eval'] : []),
    `Avg\n/${review.totalMaxMarks}`,
    '%',
    `Final\n/${formatScore(effectiveRoundTotal)}`,
  ];

  const body = rows.map((row, idx) => {
    const scaled = computeScaledScore(row.averageScore, row.maxMarks, effectiveRoundTotal);
    const attendance = getAttendanceStatus(Boolean(row.submission), evaluationStarted);
    return [
      String(idx + 1),
      displayRegNo(row.student.regNo),
      compactPdfText(row.student.name, 34),
      compactPdfText(row.student.projectTitle, 70),
      attendance,
      ...activeFaculty.map((f) => {
        const ev = row.evaluationsByFaculty[f.id];
        if (!ev) return '-';
        return ev.status === 'Submitted'
          ? formatScore(ev.totalMarks)
          : `${formatScore(ev.totalMarks)}*`;
      }),
      ...(includeEvalCol ? [`${row.submittedCount}/${activeFaculty.length}`] : []),
      row.averageScore !== null ? formatScore(row.averageScore) : '-',
      row.percentage !== null ? `${row.percentage}%` : '-',
      scaled !== null ? formatScore(scaled) : '-',
    ];
  });

  const staffMeans = activeFaculty.map((f) => {
    const vals: number[] = [];
    for (const row of rows) {
      const ev = row.evaluationsByFaculty[f.id];
      if (ev?.status === 'Submitted') vals.push(ev.totalMarks);
    }
    if (vals.length === 0) return '-';
    return formatScore(vals.reduce((a, b) => a + b, 0) / vals.length);
  });

  const classMeanScaled = computeScaledScore(
    classMeanAvg,
    review.totalMaxMarks,
    effectiveRoundTotal
  );
  const classMeanPct =
    classMeanAvg !== null && review.totalMaxMarks > 0
      ? `${Math.round((classMeanAvg / review.totalMaxMarks) * 1000) / 10}%`
      : '-';

  const footerRow = [
    '',
    'MEAN',
    `Class Average (${gradedStudents.length}/${rows.length} graded)`,
    '',
    `${rows.filter((r) => Boolean(r.submission)).length}/${rows.length}`,
    ...staffMeans,
    ...(includeEvalCol ? ['-'] : []),
    classMeanAvg !== null ? formatScore(classMeanAvg) : '-',
    classMeanPct,
    classMeanScaled !== null ? formatScore(classMeanScaled) : '-',
  ];

  const statusColIndex = 4;
  const staffStartCol = 5;
  const staffEndCol = staffStartCol + activeFaculty.length - 1;
  const summaryStartCol = specs.length - 3; // Avg, %, Final

  autoTable(doc, {
    startY,
    margin: {
      top: PDF_CONTINUATION_TOP_PT,
      right: PDF_MARGIN_X,
      bottom: PDF_BOTTOM_MARGIN_PT,
      left: PDF_MARGIN_X,
    },
    tableWidth: PDF_USABLE_WIDTH_PT,
    horizontalPageBreak: false,
    showHead: 'everyPage',
    showFoot: 'lastPage',
    head: [headers],
    body,
    foot: [footerRow],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: typo.fontSize,
      cellPadding: typo.cellPadding,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.45,
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontSize: typo.headFontSize,
      fontStyle: 'bold',
      lineColor: [51, 65, 85],
      valign: 'middle',
    },
    footStyles: {
      fillColor: [226, 232, 240],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: typo.fontSize,
      lineColor: [148, 163, 184],
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles,
    didParseCell: (data) => {
      if (data.section === 'head') {
        if (data.column.index >= staffStartCol) {
          data.cell.styles.halign = specs[data.column.index]?.halign ?? 'center';
        } else if (data.column.index === statusColIndex || data.column.index === 0) {
          data.cell.styles.halign = 'center';
        }
      }

      if (data.section === 'body') {
        if (data.column.index === 1) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = [15, 23, 42];
        }
        if (data.column.index === statusColIndex) {
          const val = String(data.cell.raw ?? '');
          data.cell.styles.fontStyle = 'bold';
          if (val === 'Present') {
            data.cell.styles.textColor = [5, 150, 105];
          } else if (val === 'Absent') {
            data.cell.styles.textColor = [220, 38, 38];
          } else {
            data.cell.styles.textColor = [100, 116, 139];
          }
        }
        if (data.column.index >= staffStartCol && data.column.index <= staffEndCol) {
          const raw = String(data.cell.raw ?? '');
          if (raw.endsWith('*')) {
            data.cell.styles.textColor = [180, 83, 9];
            data.cell.styles.fontStyle = 'bold';
          }
        }
        if (data.column.index >= summaryStartCol) {
          data.cell.styles.fillColor = [239, 246, 255];
          data.cell.styles.textColor = [15, 23, 42];
          if (data.column.index === specs.length - 1 || data.column.index === summaryStartCol) {
            data.cell.styles.fontStyle = 'bold';
          }
        }
      }
    },
    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        drawContinuationHeader(doc, `${batch.name} - ${review.title}`);
      }
    },
  });

  drawSignatureAndFooters(doc, {
    legendNote:
      '* Draft mark (excluded from average)   |   LOYOLA PEMP Official Assessment Sheet',
    timestamp: new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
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

  const useCompactReviewHeaders = sortedReviews.length >= 5;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  const gradedStudents = rows.filter((r) => r.rawCumulativeTotal !== null);
  const classMeanCumulative =
    gradedStudents.length > 0
      ? gradedStudents.reduce((s, r) => s + (r.rawCumulativeTotal ?? 0), 0) /
        gradedStudents.length
      : null;

  const reviewsKeyLine = useCompactReviewHeaders
    ? `Reviews Key: ${sortedReviews
        .map((r, i) => `${compactReviewLabel(r, i)}: ${r.title} (/${r.totalMaxMarks})`)
        .join('  |  ')}`
    : undefined;

  const startY = drawFirstPageBanner(doc, {
    reportTitle: 'Cumulative Evaluation Results Sheet (All Reviews)',
    batchLabel: `${batch.name} (${batch.program})`,
    modeLabel: `${sortedReviews.length} Combined Reviews`,
    scaleLabel: `Total ${totalMaxMarks}  |  Final /${formatScore(effectiveRoundTotal)}`,
    recordsLabel: `${rows.length} Students (${gradedStudents.length} Graded)`,
    filterText: filterSummary,
    keyLine: reviewsKeyLine,
  });

  const reviewSpecs: ColumnSpec[] = sortedReviews.map(() => ({
    minWidth: sortedReviews.length >= 7 ? 38 : 46,
    preferredWidth: sortedReviews.length <= 3 ? 70 : sortedReviews.length <= 5 ? 58 : 46,
    flexWeight: 0.35,
    halign: 'right',
  }));

  const specs: ColumnSpec[] = [
    { minWidth: 20, preferredWidth: 24, flexWeight: 0, halign: 'center' }, // #
    { minWidth: 56, preferredWidth: 66, flexWeight: 0.1, halign: 'left' }, // Reg. No.
    { minWidth: 82, preferredWidth: 118, flexWeight: 1.15, halign: 'left' }, // Student Name
    { minWidth: 92, preferredWidth: 155, flexWeight: 1.5, halign: 'left' }, // Project Title
    { minWidth: 34, preferredWidth: 38, flexWeight: 0, halign: 'center' }, // Forms
    ...reviewSpecs,
    { minWidth: 40, preferredWidth: 46, flexWeight: 0, halign: 'right' }, // Total
    { minWidth: 30, preferredWidth: 34, flexWeight: 0, halign: 'right' }, // %
    { minWidth: 42, preferredWidth: 48, flexWeight: 0, halign: 'right' }, // Final
  ];

  const colWidths = solveA4ColumnWidths(specs);
  const typo = resolveAdaptiveTypography(specs.length);

  const columnStyles: Record<string, Partial<Styles>> = {};
  specs.forEach((spec, idx) => {
    columnStyles[String(idx)] = {
      cellWidth: colWidths[idx],
      halign: spec.halign,
    };
  });

  const headers = [
    '#',
    'Reg. No.',
    'Student Name',
    'Project Title',
    'Forms',
    ...sortedReviews.map((r, i) =>
      useCompactReviewHeaders
        ? `${compactReviewLabel(r, i)}\n/${r.totalMaxMarks}`
        : `${compactPdfText(r.title, 14)}\n/${r.totalMaxMarks}`
    ),
    `Total\n/${totalMaxMarks}`,
    '%',
    `Final\n/${formatScore(effectiveRoundTotal)}`,
  ];

  const body = rows.map((row, idx) => {
    const scaled = computeScaledScore(
      row.rawCumulativeTotal,
      row.totalMaxMarks,
      effectiveRoundTotal
    );
    return [
      String(idx + 1),
      displayRegNo(row.student.regNo),
      compactPdfText(row.student.name, 34),
      compactPdfText(row.student.projectTitle, 70),
      `${row.submittedReviewsCount}/${row.totalReviewsCount}`,
      ...sortedReviews.map((r) => {
        const cell = row.perReview[r.id];
        return cell && cell.averageScore !== null ? formatScore(cell.averageScore) : '-';
      }),
      row.rawCumulativeTotal !== null ? formatScore(row.rawCumulativeTotal) : '-',
      row.cumulativePercentage !== null ? `${row.cumulativePercentage}%` : '-',
      scaled !== null ? formatScore(scaled) : '-',
    ];
  });

  const reviewMeans = sortedReviews.map((r) => {
    const vals: number[] = [];
    for (const row of rows) {
      const cell = row.perReview[r.id];
      if (cell && cell.averageScore !== null) vals.push(cell.averageScore);
    }
    if (vals.length === 0) return '-';
    return formatScore(vals.reduce((a, b) => a + b, 0) / vals.length);
  });

  const classMeanScaled = computeScaledScore(
    classMeanCumulative,
    totalMaxMarks,
    effectiveRoundTotal
  );
  const classMeanPct =
    classMeanCumulative !== null && totalMaxMarks > 0
      ? `${Math.round((classMeanCumulative / totalMaxMarks) * 1000) / 10}%`
      : '-';

  const footerRow = [
    '',
    'MEAN',
    `Class Average (${gradedStudents.length}/${rows.length} graded)`,
    '',
    '-',
    ...reviewMeans,
    classMeanCumulative !== null ? formatScore(classMeanCumulative) : '-',
    classMeanPct,
    classMeanScaled !== null ? formatScore(classMeanScaled) : '-',
  ];

  const summaryStartCol = specs.length - 3;

  autoTable(doc, {
    startY,
    margin: {
      top: PDF_CONTINUATION_TOP_PT,
      right: PDF_MARGIN_X,
      bottom: PDF_BOTTOM_MARGIN_PT,
      left: PDF_MARGIN_X,
    },
    tableWidth: PDF_USABLE_WIDTH_PT,
    horizontalPageBreak: false,
    showHead: 'everyPage',
    showFoot: 'lastPage',
    head: [headers],
    body,
    foot: [footerRow],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: typo.fontSize,
      cellPadding: typo.cellPadding,
      textColor: [30, 41, 59],
      lineColor: [203, 213, 225],
      lineWidth: 0.45,
      valign: 'middle',
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontSize: typo.headFontSize,
      fontStyle: 'bold',
      lineColor: [51, 65, 85],
      valign: 'middle',
    },
    footStyles: {
      fillColor: [226, 232, 240],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: typo.fontSize,
      lineColor: [148, 163, 184],
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles,
    didParseCell: (data) => {
      if (data.section === 'head') {
        if (data.column.index >= 5) {
          data.cell.styles.halign = specs[data.column.index]?.halign ?? 'center';
        } else if (data.column.index === 0 || data.column.index === 4) {
          data.cell.styles.halign = 'center';
        }
      }
      if (data.section === 'body') {
        if (data.column.index === 1) {
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = [15, 23, 42];
        }
        if (data.column.index >= summaryStartCol) {
          data.cell.styles.fillColor = [239, 246, 255];
          data.cell.styles.textColor = [15, 23, 42];
          if (data.column.index === specs.length - 1 || data.column.index === summaryStartCol) {
            data.cell.styles.fontStyle = 'bold';
          }
        }
      }
    },
    didDrawPage: (data) => {
      if (data.pageNumber > 1) {
        drawContinuationHeader(doc, `${batch.name} - Cumulative All Reviews`);
      }
    },
  });

  drawSignatureAndFooters(doc, {
    legendNote: 'Cumulative average across submitted reviews   |   LOYOLA PEMP Official Assessment Sheet',
    timestamp: new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
  });

  const safeBatch = batch.name.replace(/[^a-zA-Z0-9_-]+/g, '_');
  doc.save(`${safeBatch}_Cumulative_All_Reviews.pdf`);
}
