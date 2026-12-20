import type { EventRecord, ScoringCriterion } from '../types/christmas';

const DEFAULT_UPDATED_AT = '2026-12-21T00:00:00.000Z';

type CriteriaPreset = 'timed' | 'distance_target' | 'holding' | 'kolam' | 'team_game' | 'speech' | 'singing' | 'dance' | 'lucky';

function makeCriteria(preset: CriteriaPreset): ScoringCriterion[] {
  switch (preset) {
    case 'timed':
      return [
        { id: 'c1', label: 'Speed / Completion Time', labelTa: 'வேகம் / முடிக்கும் நேரம்', maxMarks: 40, weight: 1 },
        { id: 'c2', label: 'Rule Compliance', labelTa: 'விதிமுறைப் பின்பற்றல்', maxMarks: 30, weight: 1 },
        { id: 'c3', label: 'Accuracy & Completion', labelTa: 'துல்லியம் & முழுமை', maxMarks: 20, weight: 1 },
        { id: 'c4', label: 'Sportsmanship & Spirit', labelTa: 'விளையாட்டு உணர்வு', maxMarks: 10, weight: 1 },
      ];
    case 'holding':
      return [
        { id: 'c1', label: 'Balance & Duration', labelTa: 'சமநிலை & நேரம்', maxMarks: 40, weight: 1 },
        { id: 'c2', label: 'Water Remaining / Control', labelTa: 'தண்ணீர் அளவு / கட்டுப்பாடு', maxMarks: 30, weight: 1 },
        { id: 'c3', label: 'Rule Compliance', labelTa: 'விதிமுறைப் பின்பற்றல்', maxMarks: 20, weight: 1 },
        { id: 'c4', label: 'Discipline & Spirit', labelTa: 'ஒழுக்கம் & உற்சாகம்', maxMarks: 10, weight: 1 },
      ];
    case 'distance_target':
      return [
        { id: 'c1', label: 'Target Accuracy / Hits', labelTa: 'இலக்கு துல்லியம்', maxMarks: 45, weight: 1 },
        { id: 'c2', label: 'Technique & Attempt', labelTa: 'நுட்பம் & முயற்சி', maxMarks: 25, weight: 1 },
        { id: 'c3', label: 'Rule Compliance', labelTa: 'விதிமுறைப் பின்பற்றல்', maxMarks: 20, weight: 1 },
        { id: 'c4', label: 'Sportsmanship', labelTa: 'விளையாட்டு உணர்வு', maxMarks: 10, weight: 1 },
      ];
    case 'kolam':
      return [
        { id: 'c1', label: 'Creativity & Design', labelTa: 'படைப்பாற்றல் & வடிவமைப்பு', maxMarks: 30, weight: 1 },
        { id: 'c2', label: 'Neatness & Symmetry', labelTa: 'நேர்த்தி & சமச்சீர்மை', maxMarks: 30, weight: 1 },
        { id: 'c3', label: 'Colour Harmony', labelTa: 'வண்ணப் பொருத்தம்', maxMarks: 25, weight: 1 },
        { id: 'c4', label: 'Time Completion', labelTa: 'நேரக் கட்டுப்பாடு', maxMarks: 15, weight: 1 },
      ];
    case 'team_game':
      return [
        { id: 'c1', label: 'Performance / Match Result', labelTa: 'ஆட்டத் திறன் / வெற்றி', maxMarks: 40, weight: 1 },
        { id: 'c2', label: 'Teamwork & Strategy', labelTa: 'குழு ஒருங்கிணைப்பு & உத்தி', maxMarks: 30, weight: 1 },
        { id: 'c3', label: 'Rule Compliance', labelTa: 'விதிமுறைப் பின்பற்றல்', maxMarks: 20, weight: 1 },
        { id: 'c4', label: 'Sportsmanship', labelTa: 'விளையாட்டு உணர்வு', maxMarks: 10, weight: 1 },
      ];
    case 'speech':
      return [
        { id: 'c1', label: 'Memory & Accuracy', labelTa: 'நினைவாற்றல் & துல்லியம்', maxMarks: 35, weight: 1 },
        { id: 'c2', label: 'Pronunciation & Clarity', labelTa: 'உச்சரிப்பு & தெளிவு', maxMarks: 25, weight: 1 },
        { id: 'c3', label: 'Expression & Voice', labelTa: 'உணர்ச்சி & குரல் ஏற்ற இறக்கம்', maxMarks: 25, weight: 1 },
        { id: 'c4', label: 'Confidence & Stage Presence', labelTa: 'தன்னம்பிக்கை & மேடைத் தோற்றம்', maxMarks: 15, weight: 1 },
      ];
    case 'singing':
      return [
        { id: 'c1', label: 'Voice Quality & Pitch (Shruti)', labelTa: 'குரல் வளம் & சுருதி', maxMarks: 35, weight: 1 },
        { id: 'c2', label: 'Rhythm & Tempo (Tala)', labelTa: 'தாளம் & லயம்', maxMarks: 25, weight: 1 },
        { id: 'c3', label: 'Lyrics & Expression', labelTa: 'பாடல் வரி & உணர்ச்சி', maxMarks: 25, weight: 1 },
        { id: 'c4', label: 'Stage Presence', labelTa: 'மேடைத் தோற்றம்', maxMarks: 15, weight: 1 },
      ];
    case 'dance':
      return [
        { id: 'c1', label: 'Choreography & Steps', labelTa: 'நடன அமைப்பு & அசைவுகள்', maxMarks: 30, weight: 1 },
        { id: 'c2', label: 'Rhythm & Coordination', labelTa: 'தாளம் & ஒருங்கிணைப்பு', maxMarks: 25, weight: 1 },
        { id: 'c3', label: 'Expressions & Energy', labelTa: 'முகபாவனை & உற்சாகம்', maxMarks: 25, weight: 1 },
        { id: 'c4', label: 'Costume & Stage Presence', labelTa: 'உடை & மேடைப் பயன்பாடு', maxMarks: 20, weight: 1 },
      ];
    case 'lucky':
    default:
      return [
        { id: 'c1', label: 'Game Result / Position', labelTa: 'விளையாட்டு முடிவு / நிலை', maxMarks: 50, weight: 1 },
        { id: 'c2', label: 'Rule Compliance', labelTa: 'விதிமுறைப் பின்பற்றல்', maxMarks: 25, weight: 1 },
        { id: 'c3', label: 'Participation & Spirit', labelTa: 'பங்கேற்பு & உற்சாகம்', maxMarks: 25, weight: 1 },
      ];
  }
}

function buildOfficialEvent(params: {
  num: number;
  name: string;
  nameTa: string;
  description: string;
  descriptionTa: string;
  eligibilityNote: string;
  eligibilityNoteTa: string;
  genderCategory: 'open' | 'boys' | 'girls';
  participationType?: 'individual' | 'team';
  maxTeamSize?: number;
  preset: CriteriaPreset;
}): EventRecord {
  const mode = params.participationType || 'individual';
  return {
    id: `evt_${String(params.num).padStart(2, '0')}`,
    eventNumber: params.num,
    name: params.name,
    nameTa: params.nameTa,
    description: params.description,
    descriptionTa: params.descriptionTa,
    isOfficialNameConfirmed: true,
    participationType: mode,
    genderCategory: params.genderCategory,
    maxTeamSize: mode === 'team' ? params.maxTeamSize || 4 : 1,
    capacity: null,
    eligibilityNote: params.eligibilityNote,
    eligibilityNoteTa: params.eligibilityNoteTa,
    registrationOpen: true,
    status: 'not_started',
    criteriaConfigVersion: 1,
    criteria: makeCriteria(params.preset),
    tieBreakRule: 'pending_confirmation',
    updatedAtIso: DEFAULT_UPDATED_AT,
  };
}

export function createOfficial23Events(): EventRecord[] {
  return [
    buildOfficialEvent({
      num: 1,
      name: 'Giving Water to Parents (Within 1 min)',
      nameTa: 'பெற்றோர்களுக்கு தண்ணீர் கொடுத்தல் (1 நிமிடம்)',
      description: 'Kids race to serve water to their parents within 1 minute.',
      descriptionTa: 'குழந்தைகள் 1 நிமிடத்திற்குள் பெற்றோர்களுக்கு தண்ணீர் கொடுக்கும் போட்டி.',
      eligibilityNote: 'Below 1st Standard',
      eligibilityNoteTa: '1-ஆம் வகுப்புக்கு கீழ்',
      genderCategory: 'open',
      preset: 'timed',
    }),
    buildOfficialEvent({
      num: 2,
      name: '50m Race',
      nameTa: '50m ஓட்டம்',
      description: '50-metre sprint event for young children.',
      descriptionTa: 'சிறு குழந்தைகளுக்கான 50 மீட்டர் ஓட்டப் போட்டி.',
      eligibilityNote: 'Below 1st Standard',
      eligibilityNoteTa: '1-ஆம் வகுப்புக்கு கீழ்',
      genderCategory: 'open',
      preset: 'timed',
    }),
    buildOfficialEvent({
      num: 3,
      name: 'Blowing 5 Balloons',
      nameTa: '5 பலூன்களை ஊதுதல்',
      description: 'Fastest participant to blow up 5 balloons wins.',
      descriptionTa: '5 பலூன்களை முதலில் ஊதி முடிக்கும் போட்டி.',
      eligibilityNote: 'Classes 1–5 · Girls',
      eligibilityNoteTa: '1-5 வகுப்பு · பெண்கள்',
      genderCategory: 'girls',
      preset: 'timed',
    }),
    buildOfficialEvent({
      num: 4,
      name: '100m Race',
      nameTa: '100m ஓட்டம்',
      description: '100-metre running race for Classes 1–5 girls.',
      descriptionTa: '1-5 வகுப்பு பெண்களுக்கான 100 மீட்டர் ஓட்டப் போட்டி.',
      eligibilityNote: 'Classes 1–5 · Girls',
      eligibilityNoteTa: '1-5 வகுப்பு · பெண்கள்',
      genderCategory: 'girls',
      preset: 'timed',
    }),
    buildOfficialEvent({
      num: 5,
      name: 'Blindfolded Balloon Bursting (By Broomstick)',
      nameTa: 'கண்களை கட்டிக்கொண்டு பலூன் உடைத்தல்',
      description: 'Burst the target balloon blindfolded using a broomstick.',
      descriptionTa: 'கண்களைக் கட்டிக்கொண்டு துடைப்பக் குச்சியால் பலூன் உடைக்கும் போட்டி.',
      eligibilityNote: 'Classes 1–5 · Boys',
      eligibilityNoteTa: '1-5 வகுப்பு · ஆண்கள்',
      genderCategory: 'boys',
      preset: 'distance_target',
    }),
    buildOfficialEvent({
      num: 6,
      name: '200m Race',
      nameTa: '200m ஓட்டம்',
      description: '200-metre running race for Classes 1–5 boys.',
      descriptionTa: '1-5 வகுப்பு ஆண்களுக்கான 200 மீட்டர் ஓட்டப் போட்டி.',
      eligibilityNote: 'Classes 1–5 · Boys',
      eligibilityNoteTa: '1-5 வகுப்பு · ஆண்கள்',
      genderCategory: 'boys',
      preset: 'timed',
    }),
    buildOfficialEvent({
      num: 7,
      name: '100m Race After Spinning Around a Stick 25 Times',
      nameTa: 'குச்சியை 25 முறை சுற்றிய பின் 100m ஓட்டம்',
      description: 'Spin around a stick 25 times and complete a 100m sprint.',
      descriptionTa: 'குச்சியை 25 முறை சுற்றிய பிறகு 100 மீட்டர் ஓடி முடிக்கும் போட்டி.',
      eligibilityNote: 'Classes 6–10 · Girls',
      eligibilityNoteTa: '6-10 வகுப்பு · பெண்கள்',
      genderCategory: 'girls',
      preset: 'timed',
    }),
    buildOfficialEvent({
      num: 8,
      name: 'Holding a Water Tumbler While Standing on One Leg',
      nameTa: 'ஒற்றை காலில் நின்றுகொண்டு தண்ணீர் டம்ளரை தாங்கி பிடித்தல்',
      description: 'Balance on one leg while holding a tumbler of water without spilling.',
      descriptionTa: 'ஒற்றை காலில் நின்று தண்ணீர் சிந்தாமல் டம்ளரைத் தாங்கிப் பிடிக்கும் போட்டி.',
      eligibilityNote: 'Classes 6–10 · Girls',
      eligibilityNoteTa: '6-10 வகுப்பு · பெண்கள்',
      genderCategory: 'girls',
      preset: 'holding',
    }),
    buildOfficialEvent({
      num: 9,
      name: '400m Race',
      nameTa: '400m ஓட்டம்',
      description: '400-metre running race for Classes 6–10 boys.',
      descriptionTa: '6-10 வகுப்பு ஆண்களுக்கான 400 மீட்டர் ஓட்டப் போட்டி.',
      eligibilityNote: 'Classes 6–10 · Boys',
      eligibilityNoteTa: '6-10 வகுப்பு · ஆண்கள்',
      genderCategory: 'boys',
      preset: 'timed',
    }),
    buildOfficialEvent({
      num: 10,
      name: 'Throwing a Cricket Ball at a Single Stump',
      nameTa: 'ஒற்றை ஸ்டம்ப் மீது கிரிக்கெட் பந்து எறிதல்',
      description: 'Aim and hit a single cricket stump with the cricket ball.',
      descriptionTa: 'ஒற்றை ஸ்டம்ப்பைக் குறிவைத்து கிரிக்கெட் பந்து எறியும் போட்டி.',
      eligibilityNote: 'Classes 6–10 · Boys',
      eligibilityNoteTa: '6-10 வகுப்பு · ஆண்கள்',
      genderCategory: 'boys',
      preset: 'distance_target',
    }),
    buildOfficialEvent({
      num: 11,
      name: 'Treasure Hunt',
      nameTa: 'புதையல் கண்டுபிடி',
      description: 'Follow clues across the venue and uncover the hidden treasure.',
      descriptionTa: 'குறிப்புகளைப் பின்பற்றி மறைத்து வைத்த புதையலைக் கண்டுபிடிக்கும் போட்டி.',
      eligibilityNote: 'Open to All',
      eligibilityNoteTa: 'அனைவரும்',
      genderCategory: 'open',
      participationType: 'team',
      maxTeamSize: 4,
      preset: 'team_game',
    }),
    buildOfficialEvent({
      num: 12,
      name: 'Pot Breaking',
      nameTa: 'பானை உடைத்தல்',
      description: 'Traditional pot breaking challenge open to all participants.',
      descriptionTa: 'அனைவருக்குமான பாரம்பரிய பானை உடைத்தல் போட்டி.',
      eligibilityNote: 'Open to All',
      eligibilityNoteTa: 'அனைவரும்',
      genderCategory: 'open',
      preset: 'distance_target',
    }),
    buildOfficialEvent({
      num: 13,
      name: 'Tug of War (Women / Girls)',
      nameTa: 'கயிறு இழுத்தல் (பெண்கள்)',
      description: 'Women and girls team tug of war competition.',
      descriptionTa: 'பெண்களுக்கான குழு கயிறு இழுத்தல் போட்டி.',
      eligibilityNote: 'All · Women / Girls',
      eligibilityNoteTa: 'அனைவரும் · பெண்கள்',
      genderCategory: 'girls',
      participationType: 'team',
      maxTeamSize: 8,
      preset: 'team_game',
    }),
    buildOfficialEvent({
      num: 14,
      name: 'Tug of War (Men / Boys)',
      nameTa: 'கயிறு இழுத்தல் (ஆண்கள்)',
      description: 'Men and boys team tug of war competition.',
      descriptionTa: 'ஆண்களுக்கான குழு கயிறு இழுத்தல் போட்டி.',
      eligibilityNote: 'All · Men / Boys',
      eligibilityNoteTa: 'அனைவரும் · ஆண்கள்',
      genderCategory: 'boys',
      participationType: 'team',
      maxTeamSize: 8,
      preset: 'team_game',
    }),
    buildOfficialEvent({
      num: 15,
      name: 'Kolam (Rangoli)',
      nameTa: 'கோலம்',
      description: 'Traditional kolam and rangoli design competition.',
      descriptionTa: 'அனைத்துப் பெண்களுக்குமான கோலப் போட்டி.',
      eligibilityNote: 'All · Women / Girls',
      eligibilityNoteTa: 'அனைவரும் · பெண்கள்',
      genderCategory: 'girls',
      preset: 'kolam',
    }),
    buildOfficialEvent({
      num: 16,
      name: 'Volleyball',
      nameTa: 'வாலிபால்',
      description: 'Team volleyball tournament for men and boys.',
      descriptionTa: 'ஆண்களுக்கான குழு வாலிபால் போட்டி.',
      eligibilityNote: 'All · Men / Boys',
      eligibilityNoteTa: 'அனைவரும் · ஆண்கள்',
      genderCategory: 'boys',
      participationType: 'team',
      maxTeamSize: 6,
      preset: 'team_game',
    }),
    buildOfficialEvent({
      num: 17,
      name: 'Lucky Corner (Men / Boys)',
      nameTa: 'லக்கி கார்னர் (ஆண்கள்)',
      description: 'Lucky Corner game for men and boys.',
      descriptionTa: 'ஆண்களுக்கான லக்கி கார்னர் போட்டி.',
      eligibilityNote: 'All · Men / Boys',
      eligibilityNoteTa: 'அனைவரும் · ஆண்கள்',
      genderCategory: 'boys',
      preset: 'lucky',
    }),
    buildOfficialEvent({
      num: 18,
      name: 'Lucky Corner (Women / Girls)',
      nameTa: 'லக்கி கார்னர் (பெண்கள்)',
      description: 'Lucky Corner game for women and girls.',
      descriptionTa: 'பெண்களுக்கான லக்கி கார்னர் போட்டி.',
      eligibilityNote: 'All · Women / Girls',
      eligibilityNoteTa: 'அனைவரும் · பெண்கள்',
      genderCategory: 'girls',
      preset: 'lucky',
    }),
    buildOfficialEvent({
      num: 19,
      name: 'Filling Water in a Bottle',
      nameTa: 'பாட்டிலில் நீர் நிரப்புதல்',
      description: 'Fill the bottle with water as quickly and cleanly as possible.',
      descriptionTa: 'பாட்டிலில் வேகமாகவும் சிந்தாமலும் தண்ணீர் நிரப்பும் போட்டி.',
      eligibilityNote: 'All · Women / Girls',
      eligibilityNoteTa: 'அனைவரும் · பெண்கள்',
      genderCategory: 'girls',
      preset: 'timed',
    }),
    buildOfficialEvent({
      num: 20,
      name: 'Thirukkural (Speech)',
      nameTa: 'திருக்குறள் (பேச்சுப் போட்டி)',
      description: 'Night competition: Thirukkural recitation and speech.',
      descriptionTa: 'இரவுப் போட்டி: திருக்குறள் ஒப்புவித்தல் மற்றும் பேச்சுப் போட்டி.',
      eligibilityNote: 'Night Competition · Classes 1–6 (All)',
      eligibilityNoteTa: 'இரவுப் போட்டி · 1-6 வகுப்பு (அனைவரும்)',
      genderCategory: 'open',
      preset: 'speech',
    }),
    buildOfficialEvent({
      num: 21,
      name: 'Bible Verse (Speech)',
      nameTa: 'பைபிள் வசனம் (பேச்சுப் போட்டி)',
      description: 'Night competition: Bible verse recitation and speech.',
      descriptionTa: 'இரவுப் போட்டி: பைபிள் வசனம் ஒப்புவித்தல் மற்றும் பேச்சுப் போட்டி.',
      eligibilityNote: 'Night Competition · Classes 7–12 (All)',
      eligibilityNoteTa: 'இரவுப் போட்டி · 7-12 வகுப்பு (அனைவரும்)',
      genderCategory: 'open',
      preset: 'speech',
    }),
    buildOfficialEvent({
      num: 22,
      name: 'Singing',
      nameTa: 'பாடுதல்',
      description: 'Night competition: solo singing performance.',
      descriptionTa: 'இரவுப் போட்டி: பாட்டுப் போட்டி.',
      eligibilityNote: 'Night Competition · Open to All',
      eligibilityNoteTa: 'இரவுப் போட்டி · அனைவரும்',
      genderCategory: 'open',
      preset: 'singing',
    }),
    buildOfficialEvent({
      num: 23,
      name: 'Dance',
      nameTa: 'நாட்டியம்',
      description: 'Night competition: stage dance performance.',
      descriptionTa: 'இரவுப் போட்டி: நடனப் போட்டி.',
      eligibilityNote: 'Night Competition · Open to All',
      eligibilityNoteTa: 'இரவுப் போட்டி · அனைவரும்',
      genderCategory: 'open',
      preset: 'dance',
    }),
  ];
}

export function isPlaceholderEvent(
  event: Pick<EventRecord, 'name' | 'isOfficialNameConfirmed'>
): boolean {
  const name = (event.name || '').trim();
  const lower = name.toLowerCase();
  return (
    !name ||
    !event.isOfficialNameConfirmed ||
    lower.includes('pending poster name') ||
    /^official event\s*#?\d+/i.test(name)
  );
}

export function upgradePlaceholderEvents(existing: EventRecord[]): {
  events: EventRecord[];
  changed: boolean;
} {
  if (!Array.isArray(existing) || existing.length === 0) {
    return { events: createOfficial23Events(), changed: true };
  }

  const officialList = createOfficial23Events();
  const officialById = new Map(officialList.map((e) => [e.id, e]));
  const officialByNum = new Map(officialList.map((e) => [e.eventNumber, e]));
  let changed = false;

  const upgraded = existing.map((ev) => {
    const official = officialById.get(ev.id) || officialByNum.get(ev.eventNumber);
    if (!official) return ev;

    if (isPlaceholderEvent(ev)) {
      changed = true;
      return {
        ...official,
        id: ev.id,
        eventNumber: ev.eventNumber,
        registrationOpen: ev.registrationOpen,
        status: ev.status,
        capacity: ev.capacity !== null ? ev.capacity : official.capacity,
      };
    }

    const patch: Partial<EventRecord> = {};
    if (!ev.nameTa?.trim() && official.nameTa) patch.nameTa = official.nameTa;
    if (!ev.descriptionTa?.trim() && official.descriptionTa) {
      patch.descriptionTa = official.descriptionTa;
    }
    if (!ev.eligibilityNoteTa?.trim() && official.eligibilityNoteTa) {
      patch.eligibilityNoteTa = official.eligibilityNoteTa;
    }
    if (!ev.genderCategory && official.genderCategory) {
      patch.genderCategory = official.genderCategory;
    }

    if (Object.keys(patch).length > 0) {
      changed = true;
      return { ...ev, ...patch };
    }
    return ev;
  });

  upgraded.sort((a, b) => a.eventNumber - b.eventNumber);
  return { events: upgraded, changed };
}

export function applyOfficial23Events(existing: EventRecord[]): EventRecord[] {
  const officialList = createOfficial23Events();
  const existingById = new Map(existing.map((e) => [e.id, e]));
  const officialIds = new Set(officialList.map((e) => e.id));
  const nowIso = new Date().toISOString();

  const mergedOfficial = officialList.map((off) => {
    const prev = existingById.get(off.id);
    if (!prev) return { ...off, updatedAtIso: nowIso };
    return {
      ...off,
      registrationOpen: prev.registrationOpen,
      status: prev.status,
      capacity: prev.capacity,
      updatedAtIso: nowIso,
    };
  });

  const extraEvents = existing.filter((e) => !officialIds.has(e.id));
  return [...mergedOfficial, ...extraEvents].sort((a, b) => a.eventNumber - b.eventNumber);
}