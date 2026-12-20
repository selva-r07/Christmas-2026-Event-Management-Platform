import type {
  AppLanguage,
  AttendanceStatus,
  EventLifecycleStatus,
  EventRecord,
  ParticipationType,
  ScoringCriterion,
} from '../types/christmas';

export type UILang = 'en' | 'ta';

export function resolveUiLang(lang: AppLanguage): UILang {
  return lang === 'ta' ? 'ta' : 'en';
}

export function getNextLanguage(lang: AppLanguage): UILang {
  return resolveUiLang(lang) === 'ta' ? 'en' : 'ta';
}

export function getLangButtonLabel(lang: AppLanguage): string {
  return resolveUiLang(lang) === 'ta' ? 'English' : 'தமிழ்';
}

export const LANG_OPTIONS: readonly { id: UILang; label: string }[] = [
  { id: 'en', label: 'EN' },
  { id: 'ta', label: 'தமிழ்' },
];

export function formatEventName(
  event: Pick<EventRecord, 'name' | 'nameTa'>,
  lang: AppLanguage
): string {
  if (resolveUiLang(lang) === 'ta') {
    const ta = event.nameTa?.trim();
    if (ta) return ta;
  }
  return event.name;
}

export function formatEventDescription(
  event: Pick<EventRecord, 'description' | 'descriptionTa'>,
  lang: AppLanguage
): string {
  if (resolveUiLang(lang) === 'ta') {
    const ta = event.descriptionTa?.trim();
    if (ta) return ta;
  }
  return event.description;
}

export function formatEligibilityNote(
  event: Pick<EventRecord, 'eligibilityNote' | 'eligibilityNoteTa'>,
  lang: AppLanguage
): string {
  if (resolveUiLang(lang) === 'ta') {
    const ta = event.eligibilityNoteTa?.trim();
    if (ta) return ta;
  }
  return event.eligibilityNote;
}

export function formatCriterionLabel(
  criterion: Pick<ScoringCriterion, 'label' | 'labelTa'>,
  lang: AppLanguage
): string {
  if (resolveUiLang(lang) === 'ta') {
    const ta = criterion.labelTa?.trim();
    if (ta) return ta;
  }
  return criterion.label;
}

export function formatCriterionDescription(
  criterion: Pick<ScoringCriterion, 'description' | 'descriptionTa'>,
  lang: AppLanguage
): string {
  if (resolveUiLang(lang) === 'ta') {
    const ta = criterion.descriptionTa?.trim();
    if (ta) return ta;
  }
  return criterion.description?.trim() || '';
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

export function getStatusLabel(status: EventLifecycleStatus, lang: AppLanguage): string {
  const ta = resolveUiLang(lang) === 'ta';
  if (status === 'active') return ta ? 'நடைபெறுகிறது' : 'ACTIVE';
  if (status === 'paused') return ta ? 'இடைநிறுத்தம்' : 'PAUSED';
  if (status === 'stopped') return ta ? 'நிறுத்தப்பட்டது' : 'STOPPED';
  return ta ? 'தொடங்கவில்லை' : 'NOT STARTED';
}

export function getModeLabel(type: ParticipationType, lang: AppLanguage): string {
  const ta = resolveUiLang(lang) === 'ta';
  return type === 'team' ? (ta ? 'குழு' : 'TEAM') : ta ? 'தனிநபர்' : 'SOLO';
}

export function getAttendanceLabel(status: AttendanceStatus | undefined, lang: AppLanguage): string {
  const ta = resolveUiLang(lang) === 'ta';
  if (status === 'present') return ta ? 'வந்தவர்' : 'Present';
  if (status === 'absent') return ta ? 'வராதவர்' : 'Absent';
  return ta ? 'குறிக்கப்படவில்லை' : 'Unmarked';
}

export function getIntroUiText(lang: AppLanguage, eventCount = 23) {
  const isTa = resolveUiLang(lang) === 'ta';
  return {
    badge: isTa ? 'அதிகாரப்பூர்வ கொண்டாட்டத் தளம்' : 'Official Celebration Portal',
    title: isTa ? 'கிறிஸ்துமஸ் 2026' : 'CHRISTMAS 2026',
    subtitle: isTa
      ? `${eventCount} போட்டிகள் · நேரடி மதிப்பீடு · உடனடி பதிவு`
      : `${eventCount} ${eventCount === 1 ? 'Event' : 'Events'} · Live Judging · Instant Entry`,
    skip: isTa ? 'தவிர்க்கவும்' : 'Skip Intro',
  };
}

const COMMON_TEXT_EN = {
  brandTitle: 'CHRISTMAS 2026',
  langToggleTitle: 'Switch page to Tamil',
  rolePublic: 'Public',
  roleParticipant: 'Participant',
  roleJudge: 'Judge',
  roleAdmin: 'Admin',
  navMonitoring: 'Live Monitoring',
  navEvents: 'Events',
  navRegistrations: 'Registrations',
  navJudges: 'Judges',
  navResults: 'Results & Publish',
  navGovernance: 'Audit & Emergency',
  offline: 'Offline',
  syncing: 'Syncing…',
  pendingSuffix: 'Pending',
  synced: 'Synced',
  projector: 'Projector',
  signOut: 'Sign Out',
  emergencyPause: 'EMERGENCY PAUSE ACTIVE',
  emergencyDefaultReason: 'Admin Pause',
  emergencyPauseNote: 'Pending judging data stays safe on your device.',
};

const COMMON_TEXT_TA: typeof COMMON_TEXT_EN = {
  brandTitle: 'கிறிஸ்துமஸ் 2026',
  langToggleTitle: 'பக்கத்தை ஆங்கிலத்தில் மாற்றவும்',
  rolePublic: 'பொது',
  roleParticipant: 'பங்கேற்பாளர்',
  roleJudge: 'நடுவர்',
  roleAdmin: 'அட்மின்',
  navMonitoring: 'நேரடி கண்காணிப்பு',
  navEvents: 'போட்டிகள்',
  navRegistrations: 'பதிவுகள்',
  navJudges: 'நடுவர்கள்',
  navResults: 'முடிவுகள் & வெளியீடு',
  navGovernance: 'தணிக்கை & அவசர கட்டுப்பாடு',
  offline: 'ஆஃப்லைன்',
  syncing: 'சிங்க் ஆகிறது…',
  pendingSuffix: 'நிலுவை',
  synced: 'சிங்க் ஆனது',
  projector: 'புரொஜெக்டர்',
  signOut: 'வெளியேறு',
  emergencyPause: 'அவசர இடைநிறுத்தம் செயல்பாட்டில்',
  emergencyDefaultReason: 'அட்மின் இடைநிறுத்தம்',
  emergencyPauseNote: 'நிலுவையில் உள்ள மதிப்பெண்கள் உங்கள் போனில் பாதுகாப்பாக உள்ளன.',
};

export function getCommonUiText(lang: AppLanguage, eventCount = 23): typeof COMMON_TEXT_EN {
  const isTa = resolveUiLang(lang) === 'ta';
  const base = isTa ? COMMON_TEXT_TA : COMMON_TEXT_EN;
  return {
    ...base,
    navEvents: isTa
      ? `${eventCount} போட்டிகள்`
      : `${eventCount} ${eventCount === 1 ? 'Event' : 'Events'}`,
  };
}

const PUBLIC_TEXT_EN = {
  subtitle: 'Event Management & Judging Portal',
  introBtn: 'Intro',
  introTitle: 'Replay Cinematic Intro',
  projector: 'Projector',
  signIn: 'Sign In',
  allStoppedPrefix: 'All Registrations Currently Stopped -',
  defaultPauseReason: 'Platform temporarily paused by Admin.',
  defaultRegClosedReason: 'All event registrations are closed by Admin.',
  heroBadgeClosed: 'Registrations Currently Closed',
  heroBadgeOpen: 'Official Events Programme',
  heroTitle: 'Christmas 2026',
  heroDesc:
    'Direct instant registration with zero waiting, live Judge attendance & scoring synced across devices, and verified official winners on screen.',
  ctaRegister: 'Register Instantly',
  ctaViewRegs: 'View My Registrations',
  ctaJudge: 'Judge Login',
  ctaProjector: 'Live Projector',
  statEvents: 'Events',
  statOpen: 'Open Now',
  statRegistered: 'Registered',
  statResults: 'Results Live',
  invitationHeading: 'Official Event Invitation',
  invitationAlt: 'Christmas 2026 Official Invitation',
  announcementsHeading: 'Official Announcements',
  resultsHeading: 'Published Official Results',
  noResults: 'Official winners will appear here as soon as the Admin publishes each event.',
  eventTag: 'EVENT',
  eventsHeading: 'Official Events Programme',
  searchPlaceholder: 'Search events...',
  filterAll: 'All',
  filterOpen: 'Open',
  filterBlocked: 'Blocked',
  filterIndividual: 'Solo',
  filterTeam: 'Team',
  max: 'Max',
  regBlocked: 'Reg Blocked',
  full: 'Full',
  registerLink: 'Register →',
  noMatch: 'No events matched your search filter.',
  modalTitle: 'Sign In',
  modalSubtitle: 'Select your workspace role below',
  closeLabel: 'Close modal',
  judgeUserId: 'Judge User ID',
  judgeUserIdPlaceholder: 'e.g. J1 or XMAS-J01',
  password: 'Password',
  passwordPlaceholder: 'Enter Admin-assigned password',
  togglePassword: 'Toggle password visibility',
  judgeHelp:
    'Works on any phone or laptop. Switch devices anytime using the same User ID & Password.',
  fullName: 'Full Name',
  fullNamePlaceholder: 'Enter your full name',
  adminEmail: 'Authorized Admin Email',
  email: 'Email Address',
  emailPlaceholder: 'Enter your email address',
  continueBtn: 'Continue as',
  googleSignIn: 'Sign In with Google',
  errJudgeMissing: 'Please enter both your Admin-issued User ID and Password.',
  errJudgeInvalid: 'Invalid User ID, Password, or suspended account.',
  errEmailInvalid: 'Please enter a valid email address.',
  errNameMissing: 'Please enter your full name.',
};

const PUBLIC_TEXT_TA: typeof PUBLIC_TEXT_EN = {
  subtitle: 'போட்டி மேலாண்மை மற்றும் மதிப்பீட்டு தளம்',
  introBtn: 'அறிமுகம்',
  introTitle: 'அறிமுக அனிமேஷனை மீண்டும் பார்க்க',
  projector: 'புரொஜெக்டர்',
  signIn: 'உள்நுழைக',
  allStoppedPrefix: 'அனைத்துப் பதிவுகளும் தற்போது நிறுத்தப்பட்டுள்ளன -',
  defaultPauseReason: 'அட்மினால் தளம் தற்காலிகமாக நிறுத்தப்பட்டுள்ளது.',
  defaultRegClosedReason: 'அனைத்துப் போட்டிப் பதிவுகளும் அட்மினால் மூடப்பட்டுள்ளன.',
  heroBadgeClosed: 'பதிவுகள் தற்போது மூடப்பட்டுள்ளன',
  heroBadgeOpen: 'அதிகாரப்பூர்வ போட்டிகள்',
  heroTitle: 'கிறிஸ்துமஸ் 2026',
  heroDesc:
    'காத்திருப்பின்றி நேரடிப் பதிவு, அனைத்து போன்களிலும் இணைக்கப்படும் வருகை மற்றும் மதிப்பீடு, உடனுக்குடன் அதிகாரப்பூர்வ முடிவுகள்.',
  ctaRegister: 'உடனே பதிவு செய்க',
  ctaViewRegs: 'என் பதிவுகளைப் பார்க்க',
  ctaJudge: 'நடுவர் உள்நுழைவு',
  ctaProjector: 'நேரடி புரொஜெக்டர்',
  statEvents: 'போட்டிகள்',
  statOpen: 'திறந்துள்ளவை',
  statRegistered: 'பதிவு செய்தவர்கள்',
  statResults: 'வெளியான முடிவுகள்',
  invitationHeading: 'அதிகாரப்பூர்வ அழைப்பிதழ்',
  invitationAlt: 'கிறிஸ்துமஸ் 2026 அதிகாரப்பூர்வ அழைப்பிதழ்',
  announcementsHeading: 'அதிகாரப்பூர்வ அறிவிப்புகள்',
  resultsHeading: 'வெளியிடப்பட்ட முடிவுகள்',
  noResults: 'அட்மின் முடிவுகளை வெளியிட்டவுடன் வெற்றியாளர்கள் இங்கே காட்டப்படுவார்கள்.',
  eventTag: 'போட்டி',
  eventsHeading: 'அதிகாரப்பூர்வ போட்டிகள்',
  searchPlaceholder: 'போட்டிகளைத் தேடுக...',
  filterAll: 'அனைத்தும்',
  filterOpen: 'திறந்தவை',
  filterBlocked: 'மூடியவை',
  filterIndividual: 'தனிநபர்',
  filterTeam: 'குழு',
  max: 'அதிகபட்சம்',
  regBlocked: 'பதிவு நிறுத்தம்',
  full: 'நிரம்பியது',
  registerLink: 'பதிவு செய்க →',
  noMatch: 'உங்கள் தேடலுக்குப் பொருந்தும் போட்டிகள் இல்லை.',
  modalTitle: 'உள்நுழைக',
  modalSubtitle: 'உங்கள் பிரிவைத் தேர்ந்தெடுக்கவும்',
  closeLabel: 'மூடுக',
  judgeUserId: 'நடுவர் User ID',
  judgeUserIdPlaceholder: 'எ.கா. J1 அல்லது XMAS-J01',
  password: 'கடவுச்சொல் (Password)',
  passwordPlaceholder: 'அட்மின் கொடுத்த கடவுச்சொல்லை உள்ளிடவும்',
  togglePassword: 'கடவுச்சொல்லைக் காட்டு/மறை',
  judgeHelp:
    'எந்த போனிலும் லேப்டாப்பிலும் லாகின் செய்யலாம். அதே User ID மற்றும் கடவுச்சொல் மூலம் வேறொரு போனுக்கு எப்போதும் மாறலாம்.',
  fullName: 'முழுப் பெயர்',
  fullNamePlaceholder: 'உங்கள் முழுப் பெயரை உள்ளிடவும்',
  adminEmail: 'அங்கீகரிக்கப்பட்ட அட்மின் மின்னஞ்சல்',
  email: 'மின்னஞ்சல் முகவரி',
  emailPlaceholder: 'உங்கள் மின்னஞ்சலை உள்ளிடவும்',
  continueBtn: 'தொடர்க:',
  googleSignIn: 'Google மூலம் உள்நுழைக',
  errJudgeMissing: 'உங்கள் User ID மற்றும் கடவுச்சொல் இரண்டையும் உள்ளிடவும்.',
  errJudgeInvalid: 'தவறான User ID, கடவுச்சொல் அல்லது முடக்கப்பட்ட கணக்கு.',
  errEmailInvalid: 'சரியான மின்னஞ்சல் முகவரியை உள்ளிடவும்.',
  errNameMissing: 'உங்கள் முழுப் பெயரை உள்ளிடவும்.',
};

export function getPublicUiText(lang: AppLanguage, eventCount = 23): typeof PUBLIC_TEXT_EN {
  const isTa = resolveUiLang(lang) === 'ta';
  const base = isTa ? PUBLIC_TEXT_TA : PUBLIC_TEXT_EN;
  return {
    ...base,
    heroBadgeOpen: isTa
      ? `அதிகாரப்பூர்வ ${eventCount} போட்டிகள்`
      : `Official ${eventCount}-Event Programme`,
    eventsHeading: isTa
      ? `${eventCount} அதிகாரப்பூர்வ போட்டிகள்`
      : `${eventCount} Official Events Programme`,
  };
}

const PARTICIPANT_TEXT_EN = {
  allStoppedTitle: 'All Registrations Currently Stopped',
  defaultPauseReason: 'Platform temporarily paused by Admin.',
  defaultRegClosedReason: 'All registrations are currently closed by Admin.',
  badge: 'Direct Instant Registration',
  welcome: 'Welcome',
  defaultName: 'Participant',
  subtitle: 'Pick an event, submit once, and get your Attendance ID right away - no waiting for approval.',
  statOpen: 'Open',
  statRegistered: 'Registered',
  statResults: 'Results',
  formTitle: 'Event Registration',
  pillBlocked: 'Blocked / Closed',
  pillFull: 'Full',
  pillOpen: 'Open Live',
  selectEvent: 'Select Event',
  tagClosed: 'CLOSED',
  tagFull: 'FULL',
  tagRegistered: 'REGISTERED',
  max: 'Max',
  filled: 'filled',
  blockedNoticeGlobal: 'All registrations are currently stopped by Admin.',
  blockedNoticeEvent: 'Registration for this event is closed/blocked by Admin.',
  alreadyNotice: 'You are already registered directly for this event. Check your Receipt ID below.',
  fullName: 'Full Name',
  fullNamePlaceholder: 'Your full name',
  phone: 'Phone Number',
  phonePlaceholder: '10-digit mobile',
  email: 'Email Address',
  emailPlaceholder: 'name@example.com',
  teamName: 'Team Name',
  teamNamePlaceholder: 'Enter team name',
  teamMembers: 'Team Members',
  addMember: 'Add Member',
  memberNamePlaceholder: 'Member name',
  memberPhonePlaceholder: 'Phone (opt)',
  removeMember: 'Remove member',
  submitBlocked: 'Registration Closed / Blocked',
  submitFull: 'Event Full',
  submitOpen: 'Register Now (Direct Entry)',
  liveBoardTitle: 'Live Events Availability',
  searchPlaceholder: 'Search events...',
  statusRegistered: 'Registered',
  statusBlocked: 'Reg Blocked',
  statusFull: 'Full',
  statusOpen: 'Open',
  eventLabel: 'Event',
  myRegsTitle: 'My Registrations & Attendance IDs',
  confirmedSuffix: 'Confirmed',
  noRegs: 'You have not registered for any event yet. Select an open event above to register directly.',
  eventTag: 'EVENT',
  removed: 'Removed',
  receiptIdLabel: 'Attendance / Receipt ID',
  copy: 'Copy',
  attendanceLabel: 'Attendance',
  announcementsTitle: 'Official Announcements',
  resultsTitle: 'Published Official Results',
  popupStoppedTitle: 'Registrations Stopped',
  popupClosedTitle: 'Event Registration Closed',
  popupClosedMsg: 'Registration for this event has been blocked/closed by the Admin.',
  popupFullTitle: 'Event Capacity Reached',
  popupFullPrefix: 'This event has reached its maximum limit of',
  popupFullSuffix: 'registrations.',
  popupDetailsTitle: 'Check Your Details',
  popupDetailsMsg: 'Please enter your full name and a valid email address before registering.',
  popupPhoneTitle: 'Phone Number Needed',
  popupPhoneMsg: 'Please enter a valid contact phone number.',
  popupAlreadyTitle: 'Already Registered',
  popupAlreadyMsg:
    'You are already directly registered for this event. Keep your Receipt ID ready for attendance.',
  popupTeamTitle: 'Team Name Required',
  popupTeamMsg: 'This is a team event. Please enter your team name.',
  popupFailedTitle: 'Not Registered',
  popupFailedMsg: 'Registration could not be completed. Please verify the event is still open and try again.',
  popupSuccessTitle: 'Registered Successfully!',
  popupSuccessMsg: 'No admin or judge approval is required. Show this ID during event attendance.',
  popupAttendanceId: 'Attendance ID',
  popupCopyId: 'Copy ID',
  popupClose: 'Close',
};

const PARTICIPANT_TEXT_TA: typeof PARTICIPANT_TEXT_EN = {
  allStoppedTitle: 'அனைத்துப் பதிவுகளும் தற்போது நிறுத்தப்பட்டுள்ளன',
  defaultPauseReason: 'அட்மினால் தளம் தற்காலிகமாக நிறுத்தப்பட்டுள்ளது.',
  defaultRegClosedReason: 'அனைத்துப் பதிவுகளும் அட்மினால் மூடப்பட்டுள்ளன.',
  badge: 'நேரடி உடனடிப் பதிவு',
  welcome: 'வருக',
  defaultName: 'பங்கேற்பாளர்',
  subtitle: 'போட்டியைத் தேர்ந்தெடுத்துப் பதிவு செய்தவுடன் உங்கள் வருகை எண் (ID) உடனே கிடைக்கும் - அனுமதிக்காகக் காத்திருக்க வேண்டாம்.',
  statOpen: 'திறந்தவை',
  statRegistered: 'பதிவு செய்தவை',
  statResults: 'முடிவுகள்',
  formTitle: 'போட்டிப் பதிவு',
  pillBlocked: 'மூடப்பட்டது',
  pillFull: 'நிரம்பியது',
  pillOpen: 'நேரடியாகத் திறந்துள்ளது',
  selectEvent: 'போட்டியைத் தேர்ந்தெடுக்கவும்',
  tagClosed: 'மூடியது',
  tagFull: 'நிரம்பியது',
  tagRegistered: 'பதிவானது',
  max: 'அதிகபட்சம்',
  filled: 'நிரம்பியுள்ளன',
  blockedNoticeGlobal: 'அனைத்துப் பதிவுகளும் தற்போது அட்மினால் நிறுத்தப்பட்டுள்ளன.',
  blockedNoticeEvent: 'இந்தப் போட்டியின் பதிவு அட்மினால் மூடப்பட்டுள்ளது.',
  alreadyNotice: 'நீங்கள் ஏற்கனவே இந்தப் போட்டியில் பதிவு செய்துவிட்டீர்கள். கீழே உங்கள் ரசீது எண்ணைப் பார்க்கவும்.',
  fullName: 'முழுப் பெயர்',
  fullNamePlaceholder: 'உங்கள் முழுப் பெயர்',
  phone: 'தொலைபேசி எண்',
  phonePlaceholder: '10 இலக்க மொபைல் எண்',
  email: 'மின்னஞ்சல் முகவரி',
  emailPlaceholder: 'name@example.com',
  teamName: 'குழுவின் பெயர்',
  teamNamePlaceholder: 'குழுப் பெயரை உள்ளிடவும்',
  teamMembers: 'குழு உறுப்பினர்கள்',
  addMember: 'உறுப்பினர் சேர்க்க',
  memberNamePlaceholder: 'உறுப்பினர் பெயர்',
  memberPhonePlaceholder: 'மொபைல் (விருப்பம்)',
  removeMember: 'உறுப்பினரை நீக்கு',
  submitBlocked: 'பதிவு மூடப்பட்டுள்ளது',
  submitFull: 'போட்டி நிரம்பியது',
  submitOpen: 'இப்போதே பதிவு செய்க',
  liveBoardTitle: 'போட்டிகளின் நேரடி நிலை',
  searchPlaceholder: 'போட்டிகளைத் தேடுக...',
  statusRegistered: 'பதிவானது',
  statusBlocked: 'பதிவு நிறுத்தம்',
  statusFull: 'நிரம்பியது',
  statusOpen: 'திறந்துள்ளது',
  eventLabel: 'போட்டி நிலை',
  myRegsTitle: 'என் பதிவுகள் & வருகை எண்கள் (ID)',
  confirmedSuffix: 'உறுதியானது',
  noRegs: 'நீங்கள் இன்னும் எந்தப் போட்டியிலும் பதிவு செய்யவில்லை. மேலே திறந்துள்ள போட்டியைத் தேர்ந்தெடுக்கவும்.',
  eventTag: 'போட்டி',
  removed: 'நீக்கப்பட்டது',
  receiptIdLabel: 'வருகை / ரசீது எண் (ID)',
  copy: 'நகலெடு',
  attendanceLabel: 'வருகை',
  announcementsTitle: 'அதிகாரப்பூர்வ அறிவிப்புகள்',
  resultsTitle: 'வெளியிடப்பட்ட முடிவுகள்',
  popupStoppedTitle: 'பதிவுகள் நிறுத்தப்பட்டுள்ளன',
  popupClosedTitle: 'போட்டிப் பதிவு மூடப்பட்டுள்ளது',
  popupClosedMsg: 'இந்தப் போட்டியின் பதிவு அட்மினால் நிறுத்தப்பட்டுள்ளது.',
  popupFullTitle: 'இடங்கள் நிரம்பிவிட்டன',
  popupFullPrefix: 'இந்தப் போட்டியில் அதிகபட்சம்',
  popupFullSuffix: 'பதிவுகள் முடிந்துவிட்டன.',
  popupDetailsTitle: 'விவரங்களைச் சரிபார்க்கவும்',
  popupDetailsMsg: 'பதிவு செய்வதற்கு முன் உங்கள் முழுப் பெயர் மற்றும் சரியான மின்னஞ்சலை உள்ளிடவும்.',
  popupPhoneTitle: 'தொலைபேசி எண் தேவை',
  popupPhoneMsg: 'சரியான தொலைபேசி எண்ணை உள்ளிடவும்.',
  popupAlreadyTitle: 'ஏற்கனவே பதிவு செய்யப்பட்டுள்ளது',
  popupAlreadyMsg: 'நீங்கள் ஏற்கனவே இந்தப் போட்டியில் பதிவு செய்துவிட்டீர்கள். வருகையின் போது இந்த எண்ணைக் காட்டவும்.',
  popupTeamTitle: 'குழுப் பெயர் தேவை',
  popupTeamMsg: 'இது குழுப் போட்டி. தயவுசெய்து குழுவின் பெயரை உள்ளிடவும்.',
  popupFailedTitle: 'பதிவு ஆகவில்லை',
  popupFailedMsg: 'பதிவை முடிக்க முடியவில்லை. போட்டி திறந்துள்ளதா என்று சரிபார்த்து மீண்டும் முயற்சிக்கவும்.',
  popupSuccessTitle: 'வெற்றிகரமாகப் பதிவு செய்யப்பட்டது!',
  popupSuccessMsg: 'அட்மின் அல்லது நடுவர் அனுமதி தேவையில்லை. வருகையின் போது இந்த எண்ணைக் காட்டவும்.',
  popupAttendanceId: 'வருகை எண் (ID)',
  popupCopyId: 'எண்ணை நகலெடு',
  popupClose: 'மூடுக',
};

export function getParticipantUiText(lang: AppLanguage): typeof PARTICIPANT_TEXT_EN {
  return resolveUiLang(lang) === 'ta' ? PARTICIPANT_TEXT_TA : PARTICIPANT_TEXT_EN;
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
  return resolveUiLang(lang) === 'ta' ? JUDGE_TEXT_TA : JUDGE_TEXT_EN;
}