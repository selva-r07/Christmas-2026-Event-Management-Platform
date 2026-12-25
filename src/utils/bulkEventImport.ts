import { doc, writeBatch } from 'firebase/firestore';
import { db, isFirebaseConfigured } from '../firebase';
import { PRIMARY_ADMIN_EMAIL } from '../data/defaults';
import type {
  EventRecord,
  EventResultRecord,
  GenderCategory,
  ParticipantRegistration,
  ParticipationType,
  RankedEntry,
} from '../types/christmas';
import { generateRegistrationRef } from './regId';

export interface BulkParticipantInput {
  name: string;
  teamName?: string;
  email?: string;
  phone?: string;
  gender?: 'male' | 'female';
  teamMembers?: { name: string; phone?: string }[];
  attendanceStatus?: 'present' | 'absent' | 'unmarked';
}

export type BulkParticipantEntry = string | BulkParticipantInput;

export interface BulkWinnersInput {
  first?: BulkParticipantEntry;
  second?: BulkParticipantEntry;
  third?: BulkParticipantEntry;
}

export interface BulkEventInput {
  id?: string;
  eventNumber?: number;
  name: string;
  nameTa?: string;
  description?: string;
  descriptionTa?: string;
  participationType?: ParticipationType;
  genderCategory?: GenderCategory;
  maxTeamSize?: number;
  capacity?: number | null;
  eligibilityNote?: string;
  eligibilityNoteTa?: string;
  registrationOpen?: boolean;
  status?: EventRecord['status'];
  participants?: BulkParticipantEntry[];
  winners?: BulkWinnersInput;
}

type ManualResultsData = {
  firstPlaceId?: string;
  secondPlaceId?: string;
  thirdPlaceId?: string;
  firstPlaceName?: string;
  secondPlaceName?: string;
  thirdPlaceName?: string;
  updatedBy: 'admin';
  updatedAt: number;
};

type EventWithManualResults = EventRecord & {
  manualResults?: ManualResultsData;
};

export interface BulkEventPreviewItem {
  eventId: string;
  eventNumber: number;
  eventName: string;
  action: 'create' | 'update';
  newParticipants: number;
  skippedDuplicates: number;
  autoCreatedWinners: number;
  winnersSummary: string[];
}

export interface BulkImportPlan {
  previews: BulkEventPreviewItem[];
  eventsToWrite: EventWithManualResults[];
  registrationsToWrite: ParticipantRegistration[];
  resultsPatch: Record<string, EventResultRecord>;
  totalNewEvents: number;
  totalUpdatedEvents: number;
  totalNewRegistrations: number;
  totalSkippedDuplicates: number;
}

export const CSV_TEMPLATE = [
  'Event Name,Tamil Name,Gender,Type,Team Name,Participant,Phone,Email,Attendance,Place,Status',
  'Musical Chairs,இசை நாற்காலி,open,individual,,Priya,9876543210,,present,1,stopped',
  'Musical Chairs,இசை நாற்காலி,open,individual,,Arun,9876543211,,present,2,stopped',
  'Musical Chairs,இசை நாற்காலி,open,individual,,Karthik,,,unmarked,,stopped',
  'Volleyball,வாலிபால்,boys,team,Team Star,Ravi,9876500001,,present,1,stopped',
  'Volleyball,வாலிபால்,boys,team,Team Star,Kumar,9876500002,,present,,stopped',
].join('\n');

function cleanForFirestore<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function normalize(value?: string): string {
  return (value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function slugify(value: string): string {
  const slug = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '.')
    .replace(/^\.+|\.+$/g, '')
    .slice(0, 40);
  return slug || 'entry';
}

function parseGender(value?: string): GenderCategory {
  const g = normalize(value);
  if (['boys', 'boy', 'male', 'men', 'man', 'm'].includes(g)) return 'boys';
  if (['girls', 'girl', 'female', 'women', 'woman', 'f'].includes(g)) return 'girls';
  return 'open';
}

function parseParticipationType(value?: string): ParticipationType {
  const t = normalize(value);
  if (['team', 'group'].includes(t)) return 'team';
  return 'individual';
}

function parseAttendance(value?: string): 'present' | 'absent' | 'unmarked' | undefined {
  const a = normalize(value);
  if (a === 'present' || a === 'p') return 'present';
  if (a === 'absent' || a === 'a') return 'absent';
  if (a === 'unmarked') return 'unmarked';
  return undefined;
}

function parsePlace(value?: string): 'first' | 'second' | 'third' | null {
  const p = normalize(value);
  if (['1', '1st', 'first', 'i'].includes(p)) return 'first';
  if (['2', '2nd', 'second', 'ii'].includes(p)) return 'second';
  if (['3', '3rd', 'third', 'iii'].includes(p)) return 'third';
  return null;
}

function parseStatus(value?: string): EventRecord['status'] | undefined {
  const s = normalize(value);
  if (s === 'not_started' || s === 'active' || s === 'paused' || s === 'stopped') return s;
  if (s === 'completed' || s === 'done' || s === 'finished') return 'stopped';
  return undefined;
}

function normalizeParticipant(entry: BulkParticipantEntry): BulkParticipantInput {
  if (typeof entry === 'string') {
    return { name: entry.trim() };
  }
  return {
    ...entry,
    name: (entry.name || entry.teamName || '').trim(),
    ...(entry.teamName?.trim() ? { teamName: entry.teamName.trim() } : {}),
    ...(entry.email?.trim() ? { email: entry.email.trim().toLowerCase() } : {}),
    ...(entry.phone?.trim() ? { phone: entry.phone.trim() } : {}),
  };
}

function getRegDisplayName(reg: ParticipantRegistration): string {
  return reg.teamName || reg.participantName || reg.referenceId || reg.id;
}

function buildSyntheticEmail(eventNumber: number, displayName: string): string {
  return `evt${String(eventNumber).padStart(2, '0')}.${slugify(displayName)}@imported.christmas2026.local`;
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let curr = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') {
        curr += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        curr += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cells.push(curr.trim());
      curr = '';
    } else {
      curr += ch;
    }
  }
  cells.push(curr.trim());
  return cells;
}

function parseCsvToBulkEvents(rawCsv: string): BulkEventInput[] {
  const cleaned = rawCsv.replace(/^\uFEFF/, '');
  const lines = cleaned.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length < 2) {
    throw new Error('CSV needs a header row plus at least 1 data row.');
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const col = (aliases: string[]): number => headers.findIndex((h) => aliases.includes(h));

  const idxEvent = col(['event', 'eventname', 'name']);
  if (idxEvent < 0) {
    throw new Error('CSV header must include an "Event Name" (or "name") column.');
  }
  const idxTa = col(['tamilname', 'eventnameta', 'nameta']);
  const idxNum = col(['eventnumber', 'eventno', 'number', 'no']);
  const idxGender = col(['gender', 'gendercategory', 'category']);
  const idxType = col(['type', 'participationtype']);
  const idxTeam = col(['team', 'teamname']);
  const idxParticipant = col(['participant', 'participantname', 'member', 'student']);
  const idxPhone = col(['phone', 'mobile', 'contact']);
  const idxEmail = col(['email', 'mail']);
  const idxAttendance = col(['attendance', 'attendancestatus']);
  const idxPlace = col(['place', 'rank', 'winner', 'prize']);
  const idxStatus = col(['status', 'eventstatus']);
  const idxDesc = col(['description', 'desc']);

  const grouped = new Map<string, BulkEventInput>();
  const teamEntryMap = new Map<string, BulkParticipantInput>();

  for (let i = 1; i < lines.length; i += 1) {
    const row = parseCsvLine(lines[i]);
    const eventName = (row[idxEvent] || '').trim();
    if (!eventName) continue;

    const key = normalize(eventName);
    let item = grouped.get(key);
    if (!item) {
      const rawNum = idxNum >= 0 ? Number(row[idxNum]) : NaN;
      item = {
        name: eventName,
        ...(Number.isInteger(rawNum) && rawNum > 0 ? { eventNumber: rawNum } : {}),
        ...(idxTa >= 0 && row[idxTa] ? { nameTa: row[idxTa] } : {}),
        ...(idxDesc >= 0 && row[idxDesc] ? { description: row[idxDesc] } : {}),
        genderCategory: idxGender >= 0 ? parseGender(row[idxGender]) : 'open',
        participationType: idxType >= 0 ? parseParticipationType(row[idxType]) : 'individual',
        ...(idxStatus >= 0 && parseStatus(row[idxStatus])
          ? { status: parseStatus(row[idxStatus]) }
          : {}),
        participants: [],
        winners: {},
      };
      grouped.set(key, item);
    }

    const participantName = idxParticipant >= 0 ? (row[idxParticipant] || '').trim() : '';
    const teamName = idxTeam >= 0 ? (row[idxTeam] || '').trim() : '';
    const entryName = participantName || teamName;
    if (!entryName) continue;

    const phone = idxPhone >= 0 && row[idxPhone] ? row[idxPhone] : undefined;
    const email = idxEmail >= 0 && row[idxEmail] ? row[idxEmail].toLowerCase() : undefined;
    const attendance = idxAttendance >= 0 ? parseAttendance(row[idxAttendance]) : undefined;

    let targetEntry: BulkParticipantInput;
    if (teamName) {
      item.participationType = 'team';
      const teamKey = `${key}::${normalize(teamName)}`;
      const existingTeam = teamEntryMap.get(teamKey);
      if (existingTeam) {
        if (participantName) {
          existingTeam.teamMembers = existingTeam.teamMembers || [];
          const memberExists = existingTeam.teamMembers.some(
            (m) => normalize(m.name) === normalize(participantName)
          );
          if (!memberExists) {
            existingTeam.teamMembers.push({
              name: participantName,
              ...(phone ? { phone } : {}),
            });
          }
        }
        if (attendance === 'present') existingTeam.attendanceStatus = 'present';
        if (!existingTeam.email && email) existingTeam.email = email;
        if (!existingTeam.phone && phone) existingTeam.phone = phone;
        targetEntry = existingTeam;
      } else {
        targetEntry = {
          name: participantName || teamName,
          teamName,
          ...(phone ? { phone } : {}),
          ...(email ? { email } : {}),
          ...(attendance ? { attendanceStatus: attendance } : {}),
          ...(participantName
            ? { teamMembers: [{ name: participantName, ...(phone ? { phone } : {}) }] }
            : {}),
        };
        teamEntryMap.set(teamKey, targetEntry);
        item.participants!.push(targetEntry);
      }
    } else {
      targetEntry = {
        name: entryName,
        ...(phone ? { phone } : {}),
        ...(email ? { email } : {}),
        ...(attendance ? { attendanceStatus: attendance } : {}),
      };
      item.participants!.push(targetEntry);
    }

    const place = idxPlace >= 0 ? parsePlace(row[idxPlace]) : null;
    if (place) {
      item.winners = item.winners || {};
      item.winners[place] = targetEntry;
    }
  }

  const list = Array.from(grouped.values()).map((item) => {
    const hasWinners = Boolean(
      item.winners?.first || item.winners?.second || item.winners?.third
    );
    return {
      ...item,
      ...(hasWinners ? {} : { winners: undefined }),
    };
  });

  if (list.length === 0) {
    throw new Error('No valid event rows found in CSV.');
  }
  return list;
}

export function parseBulkImportText(rawText: string): {
  format: 'json' | 'csv';
  inputs: BulkEventInput[];
} {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Paste JSON or CSV data, or upload a .json / .csv file first.');
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed: unknown = JSON.parse(trimmed);
    const items = Array.isArray(parsed) ? parsed : [parsed];
    if (items.length === 0) {
      throw new Error('JSON array is empty.');
    }
    const inputs = items.map((item, idx) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new Error(`Item #${idx + 1} must be a JSON object.`);
      }
      const obj = item as Record<string, unknown>;
      if (typeof obj.name !== 'string' || !obj.name.trim()) {
        throw new Error(`Item #${idx + 1} is missing a valid "name" field.`);
      }
      if (obj.participants !== undefined && !Array.isArray(obj.participants)) {
        throw new Error(`Item #${idx + 1}: "participants" must be an array.`);
      }

      const normalizedStatus =
        typeof obj.status === 'string' ? parseStatus(obj.status) : undefined;
      const normalizedGender =
        typeof obj.genderCategory === 'string' ? parseGender(obj.genderCategory) : undefined;
      const normalizedType =
        typeof obj.participationType === 'string'
          ? parseParticipationType(obj.participationType)
          : undefined;

      return {
        ...(obj as Partial<BulkEventInput>),
        name: obj.name.trim(),
        ...(normalizedStatus ? { status: normalizedStatus } : { status: undefined }),
        ...(normalizedGender
          ? { genderCategory: normalizedGender }
          : { genderCategory: undefined }),
        ...(normalizedType
          ? { participationType: normalizedType }
          : { participationType: undefined }),
      } as BulkEventInput;
    });
    return { format: 'json', inputs };
  }

  return { format: 'csv', inputs: parseCsvToBulkEvents(trimmed) };
}

function findMatchingEvent(
  events: EventWithManualResults[],
  input: BulkEventInput
): EventWithManualResults | undefined {
  if (input.id?.trim()) {
    const byId = events.find((e) => e.id.toLowerCase() === input.id!.trim().toLowerCase());
    if (byId) return byId;
  }
  const targetName = normalize(input.name);
  const targetNameTa = normalize(input.nameTa);
  return events.find((e) => {
    if (normalize(e.name) === targetName) return true;
    if (targetNameTa && normalize(e.nameTa) === targetNameTa) return true;
    return false;
  });
}

function findMatchingReg(
  regs: ParticipantRegistration[],
  input: BulkParticipantInput
): ParticipantRegistration | undefined {
  const displayKey = normalize(input.teamName || input.name);
  const nameKey = normalize(input.name);
  const emailKey = normalize(input.email);

  return regs.find((r) => {
    if (r.status === 'rejected') return false;
    if (emailKey && normalize(r.participantEmail) === emailKey) return true;
    if (displayKey && normalize(getRegDisplayName(r)) === displayKey) return true;
    if (nameKey && normalize(r.participantName) === nameKey) return true;
    if (displayKey && normalize(r.referenceId) === displayKey) return true;
    return false;
  });
}

export function buildBulkImportPlan(params: {
  inputs: BulkEventInput[];
  existingEvents: EventRecord[];
  existingRegistrations: ParticipantRegistration[];
  existingResults: Record<string, EventResultRecord>;
  adminEmail?: string;
  publishToResults: boolean;
}): BulkImportPlan {
  const {
    inputs,
    existingEvents,
    existingRegistrations,
    existingResults,
    adminEmail,
    publishToResults,
  } = params;

  const workingEvents: EventWithManualResults[] = existingEvents.map((e) => ({
    ...(e as EventWithManualResults),
  }));
  const workingRegs: ParticipantRegistration[] = [...existingRegistrations];
  const createdRegIds = new Set<string>();
  const usedIds = new Set(workingEvents.map((e) => e.id));
  const usedNums = new Set(workingEvents.map((e) => e.eventNumber));
  let maxNum = workingEvents.reduce((m, e) => Math.max(m, e.eventNumber), 0);

  const eventsToWriteMap = new Map<string, EventWithManualResults>();
  const registrationsToWrite: ParticipantRegistration[] = [];
  const resultsPatch: Record<string, EventResultRecord> = {};
  const previews: BulkEventPreviewItem[] = [];

  let totalNewEvents = 0;
  let totalUpdatedEvents = 0;
  let totalSkippedDuplicates = 0;
  const nowIso = new Date().toISOString();
  const nowMs = Date.now();
  const actorEmail = (adminEmail || PRIMARY_ADMIN_EMAIL).trim().toLowerCase();

  const makeNewReg = (
    event: EventWithManualResults,
    p: BulkParticipantInput,
    forcePresent: boolean
  ): ParticipantRegistration => {
    const display = p.teamName || p.name;
    const isTeam =
      event.participationType === 'team' || Boolean(p.teamName || p.teamMembers?.length);
    const rand = Math.random().toString(36).slice(2, 7);
    const genderField =
      p.gender ||
      (event.genderCategory === 'boys'
        ? 'male'
        : event.genderCategory === 'girls'
        ? 'female'
        : undefined);

    const reg: ParticipantRegistration = {
      id: `reg_${nowMs}_${registrationsToWrite.length}_${rand}`,
      referenceId: generateRegistrationRef(event.eventNumber),
      eventId: event.id,
      eventNumber: event.eventNumber,
      eventName: event.name,
      ...(event.nameTa ? { eventNameTa: event.nameTa } : {}),
      participantUid: `import_${event.eventNumber}_${slugify(display)}`,
      participantName: p.name || display,
      participantEmail: p.email || buildSyntheticEmail(event.eventNumber, display),
      phone: p.phone || '',
      ...(genderField ? { gender: genderField } : {}),
      participationType: isTeam ? 'team' : 'individual',
      ...(isTeam && p.teamName ? { teamName: p.teamName } : {}),
      ...(isTeam && p.teamMembers?.length ? { teamMembers: p.teamMembers } : {}),
      status: 'approved',
      attendanceStatus: p.attendanceStatus || (forcePresent ? 'present' : 'unmarked'),
      createdAtIso: nowIso,
    };
    workingRegs.push(reg);
    registrationsToWrite.push(reg);
    createdRegIds.add(reg.id);
    return reg;
  };

  for (const rawInput of inputs) {
    const existing = findMatchingEvent(workingEvents, rawInput);
    const rawParticipants = (rawInput.participants || [])
      .map(normalizeParticipant)
      .filter((p) => p.name);
    const inferredTeam =
      rawInput.participationType ||
      (rawParticipants.some((p) => p.teamName || p.teamMembers?.length) ? 'team' : 'individual');
    const largestTeam = rawParticipants.reduce(
      (m, p) => Math.max(m, p.teamMembers?.length || 0),
      0
    );
    const incomingWinners = rawInput.winners;
    const hasWinnerKeys = Boolean(
      incomingWinners &&
        (incomingWinners.first !== undefined ||
          incomingWinners.second !== undefined ||
          incomingWinners.third !== undefined)
    );

    let targetEvent: EventWithManualResults;
    let action: 'create' | 'update';

    if (existing) {
      targetEvent = existing;
      action = 'update';
      totalUpdatedEvents += 1;
    } else {
      let eventNumber =
        typeof rawInput.eventNumber === 'number' &&
        Number.isInteger(rawInput.eventNumber) &&
        rawInput.eventNumber > 0 &&
        !usedNums.has(rawInput.eventNumber)
          ? rawInput.eventNumber
          : maxNum + 1;
      while (usedNums.has(eventNumber)) eventNumber += 1;
      maxNum = Math.max(maxNum, eventNumber);
      usedNums.add(eventNumber);

      let eventId = rawInput.id?.trim() || `evt_${String(eventNumber).padStart(2, '0')}`;
      if (usedIds.has(eventId)) {
        eventId = `evt_${eventNumber}_${nowMs.toString(36).slice(-4)}_${Math.random()
          .toString(36)
          .slice(2, 5)}`;
      }
      usedIds.add(eventId);

      targetEvent = {
        id: eventId,
        eventNumber,
        name: rawInput.name,
        ...(rawInput.nameTa?.trim() ? { nameTa: rawInput.nameTa.trim() } : {}),
        description: rawInput.description?.trim() || 'Official event.',
        ...(rawInput.descriptionTa?.trim() ? { descriptionTa: rawInput.descriptionTa.trim() } : {}),
        isOfficialNameConfirmed: true,
        participationType: inferredTeam,
        genderCategory: rawInput.genderCategory || 'open',
        maxTeamSize:
          inferredTeam === 'team'
            ? Math.max(2, Number(rawInput.maxTeamSize) || 0, largestTeam)
            : 1,
        capacity: rawInput.capacity ?? null,
        eligibilityNote: rawInput.eligibilityNote?.trim() || '',
        ...(rawInput.eligibilityNoteTa?.trim()
          ? { eligibilityNoteTa: rawInput.eligibilityNoteTa.trim() }
          : {}),
        registrationOpen: rawInput.registrationOpen ?? !hasWinnerKeys,
        status: rawInput.status || (hasWinnerKeys ? 'stopped' : 'not_started'),
        criteriaConfigVersion: 1,
        criteria: [
          { id: 'c1', label: 'Skill & Execution', labelTa: 'திறமை & செயல்பாடு', maxMarks: 25, weight: 1 },
          { id: 'c2', label: 'Rules & Discipline', labelTa: 'விதிமுறை & ஒழுக்கம்', maxMarks: 25, weight: 1 },
          { id: 'c3', label: 'Presentation & Spirit', labelTa: 'வெளிப்பாடு & உற்சாகம்', maxMarks: 25, weight: 1 },
          { id: 'c4', label: 'Overall Performance', labelTa: 'ஒட்டுமொத்த செயல்பாடு', maxMarks: 25, weight: 1 },
        ],
        tieBreakRule: 'pending_confirmation',
        updatedAtIso: nowIso,
      };
      workingEvents.push(targetEvent);
      eventsToWriteMap.set(targetEvent.id, targetEvent);
      action = 'create';
      totalNewEvents += 1;
    }

    const eventRegs = () => workingRegs.filter((r) => r.eventId === targetEvent.id);

    let newParticipants = 0;
    let skippedDuplicates = 0;
    for (const p of rawParticipants) {
      if (findMatchingReg(eventRegs(), p)) {
        skippedDuplicates += 1;
        totalSkippedDuplicates += 1;
      } else {
        makeNewReg(targetEvent, p, false);
        newParticipants += 1;
      }
    }

    let autoCreatedWinners = 0;
    const winnersSummary: string[] = [];

    if (hasWinnerKeys && incomingWinners) {
      const prevManual = targetEvent.manualResults;
      const resolveSlot = (
        label: string,
        entry: BulkParticipantEntry | undefined,
        existingId?: string,
        existingName?: string
      ): { id: string; name: string } => {
        if (entry === undefined) {
          return { id: existingId || '', name: existingName || '' };
        }
        if (typeof entry === 'string' && !entry.trim()) {
          return { id: '', name: '' };
        }
        const normalized = normalizeParticipant(entry);
        if (!normalized.name) {
          return { id: '', name: '' };
        }
        let matched = findMatchingReg(eventRegs(), normalized);
        if (!matched) {
          matched = makeNewReg(targetEvent, normalized, true);
          autoCreatedWinners += 1;
        } else if (createdRegIds.has(matched.id) && matched.attendanceStatus === 'unmarked') {
          matched.attendanceStatus = 'present';
        }
        const display = getRegDisplayName(matched);
        winnersSummary.push(`${label}: ${display}`);
        return { id: matched.id, name: display };
      };

      const first = resolveSlot(
        '1st',
        incomingWinners.first,
        prevManual?.firstPlaceId,
        prevManual?.firstPlaceName
      );
      const second = resolveSlot(
        '2nd',
        incomingWinners.second,
        prevManual?.secondPlaceId,
        prevManual?.secondPlaceName
      );
      const third = resolveSlot(
        '3rd',
        incomingWinners.third,
        prevManual?.thirdPlaceId,
        prevManual?.thirdPlaceName
      );

      const chosenWinnerIds = [first.id, second.id, third.id].filter(Boolean);
      if (new Set(chosenWinnerIds).size !== chosenWinnerIds.length) {
        throw new Error(
          `Duplicate winner detected in "${targetEvent.name}". Each participant can hold only one place.`
        );
      }

      const nextManual: ManualResultsData = {
        firstPlaceId: first.id,
        secondPlaceId: second.id,
        thirdPlaceId: third.id,
        firstPlaceName: first.name,
        secondPlaceName: second.name,
        thirdPlaceName: third.name,
        updatedBy: 'admin',
        updatedAt: nowMs,
      };

      targetEvent = {
        ...targetEvent,
        manualResults: nextManual,
        updatedAtIso: nowIso,
      };
      const idx = workingEvents.findIndex((e) => e.id === targetEvent.id);
      if (idx >= 0) workingEvents[idx] = targetEvent;
      eventsToWriteMap.set(targetEvent.id, targetEvent);

      if (publishToResults) {
        const regsById = new Map(eventRegs().map((r) => [r.id, r]));
        const slots: Array<{ rank: number; id: string; name: string }> = [
          { rank: 1, id: first.id, name: first.name },
          { rank: 2, id: second.id, name: second.name },
          { rank: 3, id: third.id, name: third.name },
        ];
        const rankings: RankedEntry[] = slots
          .filter((s) => s.id)
          .map((s) => {
            const reg = regsById.get(s.id);
            return {
              rank: s.rank,
              registrationId: s.id,
              referenceId: reg?.referenceId || s.id,
              displayName: s.name || (reg ? getRegDisplayName(reg) : s.id),
              averageScore: 0,
              maxPossibleScore: 0,
              judgeCount: 0,
              isTie: false,
            };
          });

        if (rankings.length > 0) {
          resultsPatch[targetEvent.id] = {
            eventId: targetEvent.id,
            rankings,
            approvedBy: actorEmail,
            approvedAtIso: nowIso,
            isApproved: true,
            isPublished: true,
            publishedAtIso: existingResults[targetEvent.id]?.publishedAtIso || nowIso,
          };
        }
      }
    }

    previews.push({
      eventId: targetEvent.id,
      eventNumber: targetEvent.eventNumber,
      eventName: targetEvent.name,
      action,
      newParticipants,
      skippedDuplicates,
      autoCreatedWinners,
      winnersSummary,
    });
  }

  return {
    previews,
    eventsToWrite: Array.from(eventsToWriteMap.values()),
    registrationsToWrite,
    resultsPatch,
    totalNewEvents,
    totalUpdatedEvents,
    totalNewRegistrations: registrationsToWrite.length,
    totalSkippedDuplicates,
  };
}

export function buildCurrentExportJson(
  events: EventRecord[],
  registrations: ParticipantRegistration[]
): string {
  const sorted = [...events].sort((a, b) => a.eventNumber - b.eventNumber);
  const payload: BulkEventInput[] = sorted.map((ev) => {
    const withManual = ev as EventWithManualResults;
    const evRegs = registrations.filter((r) => r.eventId === ev.id && r.status !== 'rejected');
    const participants: BulkParticipantInput[] = evRegs.map((r) => ({
      name: r.participantName,
      ...(r.teamName ? { teamName: r.teamName } : {}),
      ...(r.phone ? { phone: r.phone } : {}),
      ...(r.participantEmail ? { email: r.participantEmail } : {}),
      ...(r.gender ? { gender: r.gender } : {}),
      ...(r.teamMembers?.length ? { teamMembers: r.teamMembers } : {}),
      ...(r.attendanceStatus ? { attendanceStatus: r.attendanceStatus } : {}),
    }));

    const mr = withManual.manualResults;
    const hasWinners = Boolean(mr?.firstPlaceName || mr?.secondPlaceName || mr?.thirdPlaceName);

    return {
      id: ev.id,
      eventNumber: ev.eventNumber,
      name: ev.name,
      ...(ev.nameTa ? { nameTa: ev.nameTa } : {}),
      genderCategory: ev.genderCategory || 'open',
      participationType: ev.participationType,
      status: ev.status,
      registrationOpen: ev.registrationOpen,
      participants,
      ...(hasWinners
        ? {
            winners: {
              ...(mr?.firstPlaceName ? { first: mr.firstPlaceName } : {}),
              ...(mr?.secondPlaceName ? { second: mr.secondPlaceName } : {}),
              ...(mr?.thirdPlaceName ? { third: mr.thirdPlaceName } : {}),
            },
          }
        : {}),
    };
  });

  return JSON.stringify(payload, null, 2);
}

export async function commitBulkImport(plan: BulkImportPlan): Promise<void> {
  if (!isFirebaseConfigured || !db) {
    throw new Error('Firebase is not initialized.');
  }
  const firestore = db;

  const ops: Array<{ type: 'event' | 'reg' | 'results'; payload: unknown; id?: string }> = [];

  for (const ev of plan.eventsToWrite) {
    ops.push({ type: 'event', id: ev.id, payload: cleanForFirestore(ev) });
  }
  for (const reg of plan.registrationsToWrite) {
    ops.push({ type: 'reg', id: reg.id, payload: cleanForFirestore(reg) });
  }
  if (Object.keys(plan.resultsPatch).length > 0) {
    ops.push({ type: 'results', payload: cleanForFirestore({ map: plan.resultsPatch }) });
  }

  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(firestore);
    for (const op of ops.slice(i, i + 400)) {
      if (op.type === 'event' && op.id) {
        batch.set(doc(firestore, 'events', op.id), op.payload as Record<string, unknown>);
      } else if (op.type === 'reg' && op.id) {
        batch.set(doc(firestore, 'registrations', op.id), op.payload as Record<string, unknown>);
      } else if (op.type === 'results') {
        batch.set(
          doc(firestore, 'platform_config', 'results'),
          op.payload as Record<string, unknown>,
          { merge: true }
        );
      }
    }
    await batch.commit();
  }
}