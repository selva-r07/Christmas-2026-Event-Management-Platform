import { FormFieldDef, Review, ReviewSubmission, Student, UploadedFileMeta } from '../types/portal';

/**
 * Cross-review field carry-forward.
 *
 * Students submit the same logical information across several reviews (project
 * title, project description, uploaded synopsis, ...). This module indexes the
 * values they already submitted in earlier reviews so later review forms can be
 * prefilled and already-submitted documents can be shown as a badge instead of
 * being requested again.
 */

export type ProjectFieldGroup = 'title' | 'description' | 'domain' | null;

export interface PriorEntry {
  reviewId: string;
  reviewTitle: string;
  reviewOrder: number;
  fieldId: string;
  label: string;
  value?: string;
  file?: UploadedFileMeta;
}

const TITLE_ALIASES = [
  'project title',
  'title of project',
  'project name',
  'project topic',
  'title',
];

const DOMAIN_ALIASES = [
  'primary domain',
  'project domain',
  'domain',
  'specialization',
  'project domain specialization',
];

const DESCRIPTION_ALIASES = [
  'project description',
  'project description few lines',
  'project abstract',
  'abstract',
  'problem statement and proposed methodology',
  'problem statement proposed methodology',
  'problem statement',
  'project synopsis',
  'synopsis',
  'description',
];

/** Field ids used by earlier releases / the seeded review 0 form. */
const ID_GROUPS: Record<string, ProjectFieldGroup> = {
  fld_project_title: 'title',
  fld_domain: 'domain',
  fld_abstract: 'description',
  fld_project_description: 'description',
};

export function normalizeLabel(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function groupForLabel(label: string): ProjectFieldGroup {
  const key = normalizeLabel(label);
  if (!key) return null;
  if (DESCRIPTION_ALIASES.includes(key)) return 'description';
  if (TITLE_ALIASES.includes(key)) return 'title';
  if (DOMAIN_ALIASES.includes(key)) return 'domain';
  return null;
}

export function groupForField(field: Pick<FormFieldDef, 'id' | 'label'>): ProjectFieldGroup {
  return groupForLabel(field.label) ?? ID_GROUPS[field.id] ?? null;
}

function groupForEntry(entry: PriorEntry): ProjectFieldGroup {
  return groupForLabel(entry.label) ?? ID_GROUPS[entry.fieldId] ?? null;
}

export function reviewMeta(reviews: Review[]): {
  titleById: Record<string, string>;
  orderById: Record<string, number>;
} {
  const titleById: Record<string, string> = {};
  const orderById: Record<string, number> = {};
  for (const review of reviews) {
    titleById[review.id] = review.title;
    orderById[review.id] = review.order;
  }
  return { titleById, orderById };
}

/**
 * Flattens earlier submissions into per-field entries, oldest review first.
 * `titleById` / `orderById` may be partial (review documents the student is not
 * allowed to read are simply missing) - entries then fall back to the labels
 * stored on the submission itself.
 */
export function buildPriorEntries(
  submissions: ReviewSubmission[],
  titleById: Record<string, string> = {},
  orderById: Record<string, number> = {}
): PriorEntry[] {
  const entries: PriorEntry[] = [];

  for (const sub of submissions) {
    const reviewTitle = titleById[sub.reviewId] || 'Earlier review';
    const reviewOrder = orderById[sub.reviewId] ?? 0;
    const labels = sub.answerLabels ?? {};

    for (const [fieldId, raw] of Object.entries(sub.answers ?? {})) {
      const value = raw === null || raw === undefined ? '' : String(raw).trim();
      if (!value) continue;
      entries.push({
        reviewId: sub.reviewId,
        reviewTitle,
        reviewOrder,
        fieldId,
        label: labels[fieldId] || fieldId,
        value,
      });
    }

    for (const file of sub.uploadedFiles ?? []) {
      entries.push({
        reviewId: sub.reviewId,
        reviewTitle,
        reviewOrder,
        fieldId: file.fieldId,
        label: labels[file.fieldId] || file.fieldLabel || file.fileName,
        file,
      });
    }
  }

  return entries.sort((a, b) => a.reviewOrder - b.reviewOrder);
}

function matchesField(field: FormFieldDef, entry: PriorEntry): boolean {
  if (entry.fieldId === field.id) return true;
  const fieldKey = normalizeLabel(field.label);
  if (fieldKey && normalizeLabel(entry.label) === fieldKey) return true;
  const group = groupForField(field);
  return group !== null && groupForEntry(entry) === group;
}

/** Most recent non-empty text value already submitted for this field. */
export function findPriorValue(
  field: FormFieldDef,
  entries: PriorEntry[]
): PriorEntry | undefined {
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    const entry = entries[i];
    if (entry.file) continue;
    if (!entry.value) continue;
    if (matchesField(field, entry)) return entry;
  }
  return undefined;
}

/** Earliest document already uploaded for this field. */
export function findPriorFile(
  field: FormFieldDef,
  entries: PriorEntry[]
): PriorEntry | undefined {
  for (const entry of entries) {
    if (entry.file && matchesField(field, entry)) return entry;
  }
  return undefined;
}

export interface ProjectSnapshot {
  title: string;
  description: string;
  titleSource?: string;
  descriptionSource?: string;
}

/** Project identity carried from the earliest/latest submissions or the roster. */
export function projectSnapshot(
  entries: PriorEntry[],
  student: Student | null
): ProjectSnapshot {
  let title = (student?.projectTitle ?? '').trim();
  let titleSource: string | undefined;
  let description = '';
  let descriptionSource: string | undefined;

  for (const entry of entries) {
    if (entry.file || !entry.value) continue;
    const group = groupForEntry(entry);
    if (group === 'title' && entry.value) {
      title = entry.value;
      titleSource = entry.reviewTitle;
    }
    if (group === 'description' && entry.value.length > description.length) {
      description = entry.value;
      descriptionSource = entry.reviewTitle;
    }
  }

  return { title, description, titleSource, descriptionSource };
}

export interface StudentDocument {
  file: UploadedFileMeta;
  reviewId: string;
  reviewTitle: string;
  reviewOrder: number;
}

/** Every document a student submitted, across all reviews, oldest review first. */
export function collectStudentDocuments(
  submissions: ReviewSubmission[],
  studentId: string,
  titleById: Record<string, string> = {},
  orderById: Record<string, number> = {}
): StudentDocument[] {
  const docs: StudentDocument[] = [];
  for (const sub of submissions) {
    if (sub.studentId !== studentId) continue;
    for (const file of sub.uploadedFiles ?? []) {
      docs.push({
        file,
        reviewId: sub.reviewId,
        reviewTitle: titleById[sub.reviewId] || 'Review',
        reviewOrder: orderById[sub.reviewId] ?? 0,
      });
    }
  }
  return docs.sort(
    (a, b) => a.reviewOrder - b.reviewOrder || a.file.fileName.localeCompare(b.file.fileName)
  );
}

/** Extracts projectTitle and projectDomain from a review form submission for student record sync. */
export function extractProjectMetadataFromAnswers(
  formFields: FormFieldDef[],
  answers: Record<string, string | number>
): { projectTitle?: string; projectDomain?: string } {
  let projectTitle: string | undefined;
  let projectDomain: string | undefined;

  for (const field of formFields) {
    if (field.type === 'heading' || field.type === 'file') continue;
    const raw = answers[field.id];
    if (raw === undefined || raw === null) continue;
    const val = String(raw).trim();
    if (!val) continue;
    const group = groupForField(field);
    if (group === 'title' && !projectTitle) {
      projectTitle = val.slice(0, 240);
    } else if (group === 'domain' && !projectDomain) {
      projectDomain = val.slice(0, 120);
    }
  }

  return { projectTitle, projectDomain };
}
