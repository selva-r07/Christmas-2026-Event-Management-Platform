export type UserRole = 'public' | 'participant' | 'judge' | 'admin';

export type JudgeSlotId = 'j1' | 'j2' | 'j3';
export const JUDGE_SLOT_IDS: readonly JudgeSlotId[] = ['j1', 'j2', 'j3'] as const;

export type ParticipationType = 'individual' | 'team';
export type EventLifecycleStatus = 'not_started' | 'active' | 'paused' | 'stopped';
export type RegistrationStatus = 'pending' | 'approved' | 'rejected';
export type AttendanceStatus = 'unmarked' | 'present' | 'absent';
export type SyncStatus = 'local-only' | 'sync-pending' | 'sync-failed' | 'server-confirmed';

export type AdminTabId =
  | 'monitoring'
  | 'events'
  | 'registrations'
  | 'judges'
  | 'results'
  | 'governance'
  | 'projector';

export interface ScoringCriterion {
  id: string;
  label: string;
  maxMarks: number;
  weight: number; // default 1.0 (unweighted unless organizers confirm weights)
  description?: string;
}

export interface EventRecord {
  id: string; // e.g., 'evt_01' .. 'evt_23'
  eventNumber: number; // 1..23
  name: string;
  description: string;
  isOfficialNameConfirmed: boolean;
  participationType: ParticipationType;
  maxTeamSize: number;
  capacity: number | null;
  eligibilityNote: string;
  registrationOpen: boolean;
  status: EventLifecycleStatus;
  criteriaConfigVersion: number;
  criteria: ScoringCriterion[];
  tieBreakRule: 'pending_confirmation' | 'highest_primary_criterion' | 'shared_rank';
  updatedAtIso: string;
}

export interface TeamMember {
  name: string;
  phone?: string;
}

export interface ParticipantRegistration {
  id: string;
  referenceId: string; // Unique registration receipt ID e.g., XMAS26-E01-4821
  eventId: string;
  participantUid: string;
  participantName: string;
  participantEmail: string;
  phone: string;
  participationType: ParticipationType;
  teamName?: string;
  teamMembers?: TeamMember[];
  status: RegistrationStatus;
  reviewedBy?: string;
  reviewedAtIso?: string;
  reviewNote?: string;
  createdAtIso: string;
}

export interface JudgeProfile {
  id: JudgeSlotId;
  name: string;
  email: string;
  password?: string; // Admin-assigned password for Judge login
  assignedEventIds: string[];
  attendanceByEvent: Record<string, AttendanceStatus>;
  active: boolean;
  updatedAtIso: string;
}

export interface JudgeEvaluation {
  id: string; // `${eventId}_${registrationId}_${judgeId}`
  idempotencyKey: string; // stable UUID for duplicate-submission protection
  eventId: string;
  registrationId: string;
  judgeId: JudgeSlotId;
  judgeEmail: string;
  judgeName: string;
  configVersion: number;
  scores: Record<string, number>;
  totalScore: number;
  maxPossibleScore: number;
  remarks: string;
  submitted: boolean;
  locked: boolean;
  syncStatus: SyncStatus;
  syncError?: string;
  localSavedAtIso: string;
  serverSyncedAtIso?: string;
}

export interface RankedEntry {
  rank: number;
  registrationId: string;
  referenceId: string;
  displayName: string; // Participant or Team name (never private phone/email)
  averageScore: number;
  maxPossibleScore: number;
  judgeCount: number;
  isTie: boolean;
}

export interface EventResultRecord {
  eventId: string;
  rankings: RankedEntry[];
  approvedBy?: string;
  approvedAtIso?: string;
  isApproved: boolean;
  isPublished: boolean;
  publishedAtIso?: string;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  createdBy: string;
  createdAtIso: string;
  isPublic: boolean;
}

export type AuditAction =
  | 'auth_login'
  | 'auth_logout'
  | 'event_update'
  | 'registration_create'
  | 'registration_approve'
  | 'registration_reject'
  | 'judge_assign'
  | 'judge_attendance'
  | 'evaluation_local_save'
  | 'evaluation_submit'
  | 'evaluation_reopen'
  | 'result_approve'
  | 'result_publish'
  | 'announcement_create'
  | 'emergency_function_stop'
  | 'emergency_platform_pause'
  | 'backup_export';

export interface AuditLogEntry {
  id: string;
  actorEmail: string;
  actorRole: UserRole;
  action: AuditAction;
  target: string;
  reason?: string;
  metadata?: string;
  timestampIso: string;
}

export type EmergencyFunctionKey = 'registrations' | 'judging' | 'results_publication';

export interface SystemControls {
  fullPlatformPause: boolean;
  pauseReason?: string;
  pausedBy?: string;
  pausedAtIso?: string;
  stoppedFunctions: Record<EmergencyFunctionKey, boolean>;
  functionStopReasons: Partial<Record<EmergencyFunctionKey, string>>;
  updatedAtIso: string;
}

export interface SessionUser {
  uid: string;
  name: string;
  email: string;
  role: UserRole;
  judgeSlotId?: JudgeSlotId;
}

export interface ToastMessage {
  id: number;
  tone: 'success' | 'warning' | 'info';
  message: string;
}

export type GenderCategory = 'boys' | 'girls' | 'open';
export type EventRound = 'prelims' | 'finals';

export interface EventItem {
  id: string;
  name: string;
  category?: string;
  genderCategory: GenderCategory;
  hasPrelims: boolean;
  activeRound: EventRound;
  manualResults?: {
    firstPlaceId?: string;
    secondPlaceId?: string;
    thirdPlaceId?: string;
    updatedBy: 'admin';
    updatedAt: number;
  };
}

export interface Registration {
  id: string;
  eventId: string;
  participantName: string;
  email: string;
  gender: 'male' | 'female';
  qualifiedForFinals?: boolean;
}

export interface JudgeScore {
  id: string; // Format: `${eventId}_${round}_${registrationId}_${judgeId}`
  eventId: string;
  registrationId: string;
  judgeId: string;
  round: EventRound;
  criteriaScores: Record<string, number>;
  totalScore: number;
  enteredBy: 'judge' | 'admin';
  updatedAt: number;
}