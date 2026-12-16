import {
  AllowedUploadFormat,
  FormFieldDef,
  MarkingCriterionDef,
  PortalPublicConfig,
} from '../types/portal';

export const PRIMARY_ADMIN_EMAIL = 'sylvesterjones557@gmail.com';

// 🔒 Admin allowlist. ONLY these Google accounts can enter the admin space.
// Keep this list EXACTLY in sync with isProductionMainAdminEmail() in firestore.rules.
export const PRODUCTION_ADMIN_EMAILS: readonly string[] = [
  PRIMARY_ADMIN_EMAIL,
  // TODO: second admin Google email
  // 'second.admin@loyolacollege.edu',
  // TODO: third admin Google email
  // 'third.admin@loyolacollege.edu',
];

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
    id: 'fld_abstract',
    type: 'textarea',
    label: 'Problem Statement & Proposed Methodology',
    helperText: 'Summarize dataset sources, objectives, and planned evaluation metrics.',
    required: true,
    placeholder: 'Describe problem motivation, dataset details, and modeling approach...',
  },
  {
    id: 'fld_synopsis_file',
    type: 'file',
    label: 'Synopsis / Presentation Upload',
    helperText: 'Upload PPT, PPTX, PDF, DOC, or DOCX (max 25 MB).',
    required: true,
    acceptedFormats: ['pdf', 'ppt', 'pptx', 'doc', 'docx'],
    maxFileSizeMb: Number(import.meta.env.VITE_MAX_UPLOAD_MB) || 25,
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
