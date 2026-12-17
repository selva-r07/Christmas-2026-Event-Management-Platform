import type {
  Announcement,
  EventRecord,
  JudgeProfile,
  ScoringCriterion,
  SystemControls,
} from '../types/christmas';

export const PRIMARY_ADMIN_EMAIL =
  import.meta.env.VITE_PRIMARY_ADMIN_EMAIL || 'admin@christmas2026.local';

export const DEFAULT_CRITERIA_TEMPLATE: ScoringCriterion[] = [
  {
    id: 'crit_1',
    label: 'Criterion 1 (Pending Organizer Confirmation)',
    maxMarks: 25,
    weight: 1,
    description: 'Configure exact criterion label, max marks, and weight once approved.',
  },
  {
    id: 'crit_2',
    label: 'Criterion 2 (Pending Organizer Confirmation)',
    maxMarks: 25,
    weight: 1,
  },
  {
    id: 'crit_3',
    label: 'Criterion 3 (Pending Organizer Confirmation)',
    maxMarks: 25,
    weight: 1,
  },
  {
    id: 'crit_4',
    label: 'Criterion 4 (Pending Organizer Confirmation)',
    maxMarks: 25,
    weight: 1,
  },
];

// Generates the 23 official event slots without inventing unconfirmed names.
export function createInitial23Events(): EventRecord[] {
  const now = new Date().toISOString();
  return Array.from({ length: 23 }, (_, idx) => {
    const num = idx + 1;
    const padded = String(num).padStart(2, '0');
    return {
      id: `evt_${padded}`,
      eventNumber: num,
      name: `Official Event #${padded} (Pending Poster Name)`,
      description:
        'Import exact event title and description from the organizer-approved Christmas Games poster.',
      isOfficialNameConfirmed: false,
      participationType: num % 3 === 0 ? 'team' : 'individual',
      maxTeamSize: num % 3 === 0 ? 4 : 1,
      capacity: null,
      eligibilityNote: 'Eligibility rules pending organizer confirmation.',
      registrationOpen: true,
      status: 'not_started',
      criteriaConfigVersion: 1,
      criteria: DEFAULT_CRITERIA_TEMPLATE.map((c) => ({ ...c })),
      tieBreakRule: 'pending_confirmation',
      updatedAtIso: now,
    };
  });
}

export function createInitialJudges(): JudgeProfile[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'j1',
      name: 'Judge 1',
      email: 'judge1@christmas2026.local',
      assignedEventIds: ['evt_01', 'evt_02', 'evt_03'],
      attendanceByEvent: {},
      active: true,
      updatedAtIso: now,
    },
    {
      id: 'j2',
      name: 'Judge 2',
      email: 'judge2@christmas2026.local',
      assignedEventIds: ['evt_01', 'evt_02', 'evt_03'],
      attendanceByEvent: {},
      active: true,
      updatedAtIso: now,
    },
    {
      id: 'j3',
      name: 'Judge 3',
      email: 'judge3@christmas2026.local',
      assignedEventIds: ['evt_01', 'evt_02', 'evt_03'],
      attendanceByEvent: {},
      active: true,
      updatedAtIso: now,
    },
  ];
}

export const INITIAL_SYSTEM_CONTROLS: SystemControls = {
  fullPlatformPause: false,
  stoppedFunctions: {
    registrations: false,
    judging: false,
    results_publication: false,
  },
  functionStopReasons: {},
  updatedAtIso: new Date().toISOString(),
};

export const INITIAL_ANNOUNCEMENTS: Announcement[] = [
  {
    id: 'ann_welcome',
    title: 'Christmas 2026 Programme Portal Live',
    message:
      'Welcome to the Christmas 2026 Event Management & Judging Platform. Official event details and approved results will appear here as confirmed by organizers.',
    createdBy: PRIMARY_ADMIN_EMAIL,
    createdAtIso: new Date().toISOString(),
    isPublic: true,
  },
];
