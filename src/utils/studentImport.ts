import { isValidRegNo, normalizeRegNo, regNoEmailLocalPart } from './regNo';

export interface ImportedStudentDraft {
  regNo: string;
  name: string;
  email: string;
  mobile: string;
  projectTitle: string;
  projectDomain: string;
  guideName: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidInstitutionalEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim().toLowerCase());
}

export function normalizeStudentHeaderKey(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');
}

const MAX_ROSTER_BYTES = 10 * 1024 * 1024;
const MAX_ROSTER_ROWS = 2000;

export async function parseStudentRosterFile(file: File): Promise<{
  students: ImportedStudentDraft[];
  skippedRows: number;
}> {
  if (file.size > MAX_ROSTER_BYTES) {
    throw new Error('Roster spreadsheet exceeds the 10 MB size limit.');
  }
  const buffer = await file.arrayBuffer();
  const XLSX = await import('xlsx');
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    return { students: [], skippedRows: 0 };
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils
    .sheet_to_json<Record<string, unknown>>(sheet, {
      defval: '',
    })
    .slice(0, MAX_ROSTER_ROWS);

  const students: ImportedStudentDraft[] = [];
  let skippedRows = 0;
  const seenEmails = new Set<string>();

  for (const row of rawRows) {
    const normalized: Record<string, string> = {};
    for (const [key, val] of Object.entries(row)) {
      normalized[normalizeStudentHeaderKey(key)] = String(val ?? '').trim();
    }

    const rawRegNo = (
      normalized.regno ||
      normalized.regnumber ||
      normalized.registrationnumber ||
      normalized.deptno ||
      normalized.departmentnumber ||
      normalized.rollno ||
      normalized.id ||
      ''
    )
      .trim()
      .toUpperCase();
    // Canonical department register number: YY-PDS-NNN (e.g. 26-PDS-017).
    const regNo = normalizeRegNo(rawRegNo);

    const name = (
      normalized.name ||
      normalized.studentname ||
      normalized.fullname ||
      ''
    ).trim();

    let email = (
      normalized.email ||
      normalized.collegeemail ||
      normalized.officialemail ||
      normalized.mail ||
      ''
    )
      .trim()
      .toLowerCase();

    if (!email && regNo) {
      email = `${regNoEmailLocalPart(regNo)}@loyolacollege.edu`;
    }

    if (
      !regNo ||
      !isValidRegNo(regNo) ||
      !name ||
      !isValidInstitutionalEmail(email) ||
      seenEmails.has(email)
    ) {
      skippedRows += 1;
      continue;
    }

    seenEmails.add(email);

    students.push({
      regNo,
      name,
      email,
      mobile: (normalized.mobile || normalized.phone || normalized.contact || '').trim(),
      projectTitle: (normalized.projecttitle || normalized.title || normalized.project || '').trim(),
      projectDomain: (normalized.domain || normalized.projectdomain || normalized.area || '').trim(),
      guideName: (normalized.guide || normalized.guidename || normalized.mentor || '').trim() || 'None',
    });
  }

  return { students, skippedRows };
}
