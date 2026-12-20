import type { AppLanguage, EventRecord, ScoringCriterion } from '../types/christmas';

export const LANG_OPTIONS: readonly { id: AppLanguage; label: string }[] = [
  { id: 'en', label: 'EN' },
  { id: 'ta', label: 'தமிழ்' },
  { id: 'both', label: 'Both' },
];

export function formatEventName(
  event: Pick<EventRecord, 'name' | 'nameTa'>,
  lang: AppLanguage
): string {
  const ta = event.nameTa?.trim();
  if (!ta || lang === 'en') return event.name;
  if (lang === 'ta') return ta;
  return `${ta} / ${event.name}`;
}

export function formatEventDescription(
  event: Pick<EventRecord, 'description' | 'descriptionTa'>,
  lang: AppLanguage
): string {
  const ta = event.descriptionTa?.trim();
  if (!ta || lang === 'en') return event.description;
  if (lang === 'ta') return ta;
  return `${ta} — ${event.description}`;
}

export function formatEligibilityNote(
  event: Pick<EventRecord, 'eligibilityNote' | 'eligibilityNoteTa'>,
  lang: AppLanguage
): string {
  const ta = event.eligibilityNoteTa?.trim();
  if (!ta || lang === 'en') return event.eligibilityNote;
  if (lang === 'ta') return ta;
  return `${ta} / ${event.eligibilityNote}`;
}

export function formatCriterionLabel(
  criterion: Pick<ScoringCriterion, 'label' | 'labelTa'>,
  lang: AppLanguage
): string {
  const ta = criterion.labelTa?.trim();
  if (!ta || lang === 'en') return criterion.label;
  if (lang === 'ta') return ta;
  return `${ta} (${criterion.label})`;
}

export function formatCriterionDescription(
  criterion: Pick<ScoringCriterion, 'description' | 'descriptionTa'>,
  lang: AppLanguage
): string {
  const en = criterion.description?.trim() || '';
  const ta = criterion.descriptionTa?.trim() || '';
  if (!ta) return en;
  if (!en) return ta;
  if (lang === 'en') return en;
  if (lang === 'ta') return ta;
  return `${ta} / ${en}`;
}

export function eventMatchesSearch(
  event: Pick<EventRecord, 'name' | 'nameTa' | 'description' | 'descriptionTa' | 'eventNumber'>,
  rawQuery: string
): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  return (
    event.name.toLowerCase().includes(q) ||
    (event.nameTa || '').toLowerCase().includes(q) ||
    event.description.toLowerCase().includes(q) ||
    (event.descriptionTa || '').toLowerCase().includes(q) ||
    String(event.eventNumber).includes(q)
  );
}

const JUDGE_TEXT_EN = {
  languageLabel: 'Language',
  cloudLive: 'Cloud Live',
  offlineSafe: 'Offline Safe',
  sync: 'Sync',
  syncNow: 'Sync Now',
  exportBackup: 'Export Backup',
  exportTooltip: 'Export backup file for offline phone swap',
  importTooltip: 'Restore backup file from previous phone',
  lowBatteryPrefix: 'Low battery',
  lowBatteryHint: 'Tap Sync Now so you can safely switch to another phone!',
  assignedEvent: 'Assigned Event',
  yourCheckIn: 'Your Check-In:',
  judgePresent: 'Present',
  judgeAbsent: 'Absent',
  present: 'Present',
  absent: 'Absent',
  unmarked: 'Unmarked',
  all: 'All',
  scored: 'Scored',
  done: 'Done',
  tabAttendance: '1. Attendance',
  tabEvaluation: '2. Evaluation',
  searchAttendance: 'Search Receipt ID (XMAS26-...) or name',
  searchEntries: 'Search ID or name...',
  scoreJump: 'Score',
  lead: 'Lead',
  entries: 'Entries',
  pending: 'Pending',
  draft: 'Draft',
  markedAbsent: 'Marked Absent',
  totalScore: 'Total Score',
  syncedBadge: 'Synced',
  localBadge: 'Local',
  lockedNotice: 'Final score submitted and locked. Contact Admin if a reopen is required.',
  remarksLabel: 'Confidential Remarks (Optional)',
  remarksPlaceholder: 'Private evaluation notes (never shown publicly)...',
  saveDraft: 'Save Draft',
  submitFinal: 'Submit Final Score',
  confirmSubmit: 'Tap Again to Lock & Submit',
  judgeMissing: 'Judge profile not found. Please sign out and log in again.',
  noAssignedEvents: 'No events are assigned to your account yet. Ask the Admin to assign events in Judge Management.',
  noParticipantsPrefix: 'No participants have registered for',
  noParticipantsSuffix: 'yet.',
  noFilterMatch: 'No participants match the current filter.',
};

const JUDGE_TEXT_TA: typeof JUDGE_TEXT_EN = {
  languageLabel: 'மொழி',
  cloudLive: 'இணைப்பு உள்ளது',
  offlineSafe: 'ஆஃப்லைன் (பாதுகாப்பு)',
  sync: 'சிங்க்',
  syncNow: 'இப்போது சிங்க் செய்',
  exportBackup: 'பேக்கப் எடு',
  exportTooltip: 'வேறொரு போனுக்கு மாற்ற பேக்கப் ஃபைல் சேமிக்க',
  importTooltip: 'பழைய போன் பேக்கப் ஃபைலைப் பதிவேற்ற',
  lowBatteryPrefix: 'பேட்டரி குறைவு',
  lowBatteryHint: 'வேறொரு போனுக்குப் பாதுகாப்பாக மாற Sync அழுத்தவும்!',
  assignedEvent: 'ஒதுக்கப்பட்ட போட்டி',
  yourCheckIn: 'உங்கள் வருகை:',
  judgePresent: 'வந்தேன்',
  judgeAbsent: 'வரவில்லை',
  present: 'வந்தவர்',
  absent: 'வராதவர்',
  unmarked: 'குறிக்காதவர்',
  all: 'அனைத்தும்',
  scored: 'மதிப்பிடப்பட்டது',
  done: 'முடிவு',
  tabAttendance: '1. வருகைப் பதிவு',
  tabEvaluation: '2. மதிப்பீடு',
  searchAttendance: 'ரசீது எண் (XMAS26-...) அல்லது பெயர் தேடுக',
  searchEntries: 'எண் அல்லது பெயர் தேடுக...',
  scoreJump: 'மதிப்பெண்',
  lead: 'குழுத் தலைவர்',
  entries: 'பங்கேற்பாளர்கள்',
  pending: 'நிலுவை',
  draft: 'வரைவு',
  markedAbsent: 'வரவில்லை',
  totalScore: 'மொத்த மதிப்பெண்',
  syncedBadge: 'சிங்க் ஆனது',
  localBadge: 'போனில் சேமிப்பு',
  lockedNotice: 'இறுதி மதிப்பெண் சமர்ப்பிக்கப்பட்டு பூட்டப்பட்டுள்ளது. மாற்றம் தேவைப்பட்டால் அட்மினைத் தொடர்பு கொள்ளவும்.',
  remarksLabel: 'ரகசியக் குறிப்பு (விருப்பமானது)',
  remarksPlaceholder: 'உங்கள் குறிப்பை இங்கே எழுதவும் (பொதுவில் காட்டப்படாது)...',
  saveDraft: 'வரைவாக சேமி',
  submitFinal: 'இறுதி மதிப்பெண் சமர்ப்பி',
  confirmSubmit: 'உறுதிப்படுத்த மீண்டும் அழுத்தவும்',
  judgeMissing: 'நடுவர் விவரம் கிடைக்கவில்லை. வெளியேறி மீண்டும் லாகின் செய்யவும்.',
  noAssignedEvents: 'உங்களுக்கு இன்னும் எந்தப் போட்டியும் ஒதுக்கப்படவில்லை. அட்மினிடம் கேட்கவும்.',
  noParticipantsPrefix: 'இந்தப் போட்டியில் இன்னும் யாரும் பதிவு செய்யவில்லை:',
  noParticipantsSuffix: '',
  noFilterMatch: 'தேடலுக்குப் பொருந்தும் பங்கேற்பாளர்கள் இல்லை.',
};

export function getJudgeUiText(lang: AppLanguage): typeof JUDGE_TEXT_EN {
  return lang === 'ta' ? JUDGE_TEXT_TA : JUDGE_TEXT_EN;
}