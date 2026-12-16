import {
  AllowedUploadFormat,
  FormFieldDef,
  MarkingCriterionDef,
  PortalPublicConfig,
} from '../types/portal';

// 🔒 Root admin (hardcoded, immutable from the app).
// Keep EXACTLY in sync with isRootAdminEmail() in firestore.rules.
export const PRIMARY_ADMIN_EMAIL = 'sylvesterjones557@gmail.com';

// Root admins. Companion admins are NOT listed here — they live in
// Firestore at adminSettings/allowlist and are managed from Admin Settings.
export const PRODUCTION_ADMIN_EMAILS: readonly string[] = [PRIMARY_ADMIN_EMAIL];

// Security: must stay false in production. When true, ANY verified Google
// account that clicks "Admin Sign In" is granted admin access.
export const ADMIN_TEST_MODE_ALLOW_ANY_GOOGLE = false;
export const DEFAULT_FACULTY_DESIGNATION = 'Assistant Professor';
export const DEFAULT_DEPARTMENT_NAME = 'Department of Data Science';
export const DEFAULT_INSTITUTION_NAME = 'Loyola College, Chennai';
export const MAX_FACULTY_SLOTS = 7;

export const ALLOWED_UPLOAD_FORMATS: readonly AllowedUploadFormat[] = [
  'pdf',
  'ppt',
  'pptx',
  'doc',
  'docx',
] as const;

export const UPLOAD_FORMAT_ACCEPT_STRING =
  '.pdf,.ppt,.pptx,.doc,.docx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document';

// Absolute per-file ceiling. No review, field, or environment setting can raise
// it: the review builder, the student form, and the API all clamp to this.
export const HARD_MAX_UPLOAD_MB = 3;

// Per-file limit. Mirrors the server's MAX_UPLOAD_MB. Vercel caps request bodies
// at ~4.5 MB, so the hosted deployment sets VITE_MAX_UPLOAD_MB=3. An environment
// value may lower the limit but never raise it above HARD_MAX_UPLOAD_MB.
export const MAX_UPLOAD_MB = Math.max(
  1,
  Math.min(
    HARD_MAX_UPLOAD_MB,
    Number(import.meta.env.VITE_MAX_UPLOAD_MB) || HARD_MAX_UPLOAD_MB
  )
);

// Hard storage quota per student **per review** - every document submitted for
// one review, combined. The API rejects any upload that would push the student
// over this total, so a student can never occupy more than this for one review.
export const STUDENT_QUOTA_MB = Math.max(
  1,
  Number(import.meta.env.VITE_STUDENT_QUOTA_MB) || 4
);

export const DEFAULT_PORTAL_CONFIG: PortalPublicConfig = {
  portalTitle: 'Project Evaluation Management Portal',
  departmentName: DEFAULT_DEPARTMENT_NAME,
  institutionName: DEFAULT_INSTITUTION_NAME,
  description:
    'Continuous academic project evaluation, student dossier tracking, configurable monthly review forms, and multi-faculty grading for the Department of Data Science.',
  academicTermLabel: 'Academic Year 2025–2028',
  activeBatchCount: 0,
  activeFacultyCount: 0,
};

export const DEFAULT_MARKING_SCHEME: MarkingCriterionDef[] = [
  {
    id: 'crit_problem',
    label: 'Problem Formulation & Literature Clarity',
    shortLabel: 'Problem',
    maxMarks: 10,
    description: 'Clarity of problem statement, objectives, and dataset scope.',
  },
  {
    id: 'crit_methodology',
    label: 'Methodology & Data Science Architecture',
    shortLabel: 'Method.',
    maxMarks: 15,
    description: 'Suitability of models, feature pipeline, and analytical rigor.',
  },
  {
    id: 'crit_progress',
    label: 'Implementation Progress & Results',
    shortLabel: 'Impl.',
    maxMarks: 15,
    description: 'Working experiments, metrics, and milestone completion.',
  },
  {
    id: 'crit_presentation',
    label: 'Documentation & Oral Defense',
    shortLabel: 'Defense',
    maxMarks: 10,
    description: 'Quality of submitted slides/report and clarity of viva responses.',
  },
];

export const DEFAULT_REVIEW_0_FIELDS: FormFieldDef[] = [
  {
    id: 'fld_heading_overview',
    type: 'heading',
    label: 'Project Synopsis & Problem Definition',
    helperText: 'Provide your approved research or applied Data Science project details.',
    required: false,
  },
  {
    id: 'fld_project_title',
    type: 'text',
    label: 'Project Title',
    helperText: 'Concise academic title for your capstone or mini project.',
    required: true,
    placeholder: 'e.g., Predictive Clinical Triage Using Tabular Transformers',
  },
  {
    id: 'fld_domain',
    type: 'select',
    label: 'Primary Domain',
    helperText: 'Select the core specialization area.',
    required: true,
    options: [
      'Machine Learning & Deep Learning',
      'Natural Language Processing',
      'Computer Vision',
      'Data Engineering & Analytics',
      'Healthcare & Bioinformatics',
      'FinTech & Operations Research',
    ],
  },
  {
    id: 'fld_project_description',
    type: 'textarea',
    label: 'Project Description (few lines)',
    helperText: 'Summarize the problem, dataset sources, objectives, and planned evaluation approach.',
    required: true,
    placeholder: 'Describe problem motivation, dataset details, and modeling approach...',
  },
  {
    id: 'fld_synopsis_file',
    type: 'file',
    label: 'Synopsis / Presentation Upload',
    helperText: `Upload PPT, PPTX, PDF, DOC, or DOCX (max ${MAX_UPLOAD_MB} MB).`,
    required: true,
    acceptedFormats: ['pdf', 'ppt', 'pptx', 'doc', 'docx'],
    maxFileSizeMb: MAX_UPLOAD_MB,
  },
];

/**
 * Project identity block reused by every review after the first. The field ids
 * are deliberately stable: whatever the student typed in an earlier review is
 * carried forward into the matching field of later reviews
 * (see utils/carryForward.ts), and documents already uploaded show as a badge
 * instead of being requested again.
 */
export const DEFAULT_PROJECT_DETAIL_FIELDS: FormFieldDef[] = [
  {
    id: 'fld_heading_project',
    type: 'heading',
    label: 'Project Details',
    helperText: 'Prefilled from your earlier submission. Update only if the project has changed.',
    required: false,
  },
  {
    id: 'fld_project_title',
    type: 'text',
    label: 'Project Title',
    helperText: 'Carried forward from your previous review submission.',
    required: true,
    placeholder: 'e.g., Predictive Clinical Triage Using Tabular Transformers',
  },
  {
    id: 'fld_project_description',
    type: 'textarea',
    label: 'Project Description (few lines)',
    helperText: 'Carried forward from your previous review submission.',
    required: true,
    placeholder: 'Summarize the problem, dataset, objectives and approach in a few lines...',
  },
];

export const SAMPLE_STUDENT_ROSTER: Array<{
  regNo: string;
  name: string;
  email: string;
  projectTitle: string;
  projectDomain: string;
  guideName: string;
}> = [
  {
    regNo: '25PDS001',
    name: 'Ananya Krishnan',
    email: '25pds001@loyolacollege.edu',
    projectTitle: 'Early Sepsis Risk Stratification via Temporal Attention',
    projectDomain: 'Healthcare & Bioinformatics',
    guideName: 'Dr. Kavitha S',
  },
  {
    regNo: '25PDS002',
    name: 'Bharathwaj R',
    email: '25pds002@loyolacollege.edu',
    projectTitle: 'Multilingual Tamil-English Academic Summarizer',
    projectDomain: 'Natural Language Processing',
    guideName: 'Prof. Arvind M',
  },
  {
    regNo: '25PDS003',
    name: 'Divya Bharathi S',
    email: '25pds003@loyolacollege.edu',
    projectTitle: 'Automated Solar Panel Micro-Crack Inspection',
    projectDomain: 'Computer Vision',
    guideName: 'Dr. Meenakshi V',
  },
  {
    regNo: '25PDS004',
    name: 'Gokulnath P',
    email: '25pds004@loyolacollege.edu',
    projectTitle: 'UPI Fraud Graph Anomaly Detection Pipeline',
    projectDomain: 'FinTech & Operations Research',
    guideName: 'Prof. Rajesh K',
  },
];
