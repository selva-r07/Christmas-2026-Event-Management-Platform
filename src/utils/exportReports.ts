import type {
  EventRecord,
  EventResultRecord,
  ParticipantRegistration,
} from '../types/christmas';

type ManualResultsData = {
  firstPlaceId?: string;
  secondPlaceId?: string;
  thirdPlaceId?: string;
  firstPlaceName?: string;
  secondPlaceName?: string;
  thirdPlaceName?: string;
  updatedBy?: string;
  updatedAt?: number;
};

type EventWithManual = EventRecord & {
  manualResults?: ManualResultsData;
};

export interface WinnerByEventRow {
  eventNumber: number;
  eventName: string;
  eventNameTa: string;
  category: string;
  type: string;
  status: string;
  participantsCount: number;
  firstPlace: string;
  secondPlace: string;
  thirdPlace: string;
  source: string;
}

export interface PrizeListRow {
  eventNumber: number;
  eventName: string;
  eventNameTa: string;
  category: string;
  place: string;
  winnerName: string;
  referenceId: string;
  phone: string;
  eventId: string;
  registrationId: string;
}

export interface UniqueParticipantRow {
  serialNo: number;
  participantName: string;
  gender: string;
  phone: string;
  email: string;
  eventsCount: number;
  eventsParticipated: string;
  eventsParticipatedTa: string;
  teams: string;
  presentCount: number;
  wins: string;
  referenceIds: string;
}

export interface WinnersExportData {
  byEvent: WinnerByEventRow[];
  prizeList: PrizeListRow[];
  eventsWithWinners: number;
}

export interface UniqueParticipantsExportData {
  rows: UniqueParticipantRow[];
  totalRawEntries: number;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function normalizeName(value?: string): string {
  return (value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[.,]+$/g, '');
}

function getRealPhone(phone?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length < 10) return '';
  const last10 = digits.slice(-10);
  if (/^(\d)\1{9}$/.test(last10)) return '';
  return last10;
}

function getRealEmail(email?: string): string {
  const clean = (email || '').trim().toLowerCase();
  if (!clean) return '';
  if (
    clean.endsWith('@imported.christmas2026.local') ||
    clean.endsWith('@manual.local') ||
    /^[0-9]+@x\.in$/i.test(clean)
  ) {
    return '';
  }
  return clean;
}

function getRegDisplayName(reg: ParticipantRegistration): string {
  return (reg.teamName || reg.participantName || reg.referenceId || reg.id).trim();
}

function formatCategory(cat?: string): string {
  if (cat === 'boys') return 'Boys / Men';
  if (cat === 'girls') return 'Girls / Women';
  return 'All / Open';
}

function formatStatus(status?: string): string {
  if (status === 'active') return 'Active';
  if (status === 'paused') return 'Paused';
  if (status === 'stopped') return 'Stopped / Completed';
  return 'Not Started';
}

function formatPlace(rank: number): string {
  if (rank === 1) return '1st Place';
  if (rank === 2) return '2nd Place';
  if (rank === 3) return '3rd Place';
  return `${rank}th Place`;
}

function csvEscape(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildCsvContent(headers: string[], rows: Array<Array<unknown>>): string {
  const lines = [headers.map(csvEscape).join(',')];
  for (const row of rows) {
    lines.push(row.map(csvEscape).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

async function saveSheetsWithFallback(params: {
  baseFilename: string;
  sheets: Array<{ name: string; headers: string[]; rows: Array<Array<unknown>> }>;
}): Promise<'xlsx' | 'csv'> {
  const { baseFilename, sheets } = params;

  try {
    const xlsxMod = await import('xlsx');
    const XLSX = xlsxMod.utils
      ? xlsxMod
      : (xlsxMod as unknown as { default?: typeof xlsxMod }).default;

    if (!XLSX?.utils || !XLSX?.write) {
      throw new Error('xlsx module unavailable');
    }

    const wb = XLSX.utils.book_new();
    for (const sheet of sheets) {
      const ws = XLSX.utils.aoa_to_sheet([sheet.headers, ...sheet.rows]);
      XLSX.utils.book_append_sheet(wb, ws, sheet.name.slice(0, 31));
    }

    const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
    const blob = new Blob([buffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    triggerBlobDownload(blob, `${baseFilename}.xlsx`);
    return 'xlsx';
  } catch {
    const primary = sheets[0];
    const csv = buildCsvContent(primary.headers, primary.rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    triggerBlobDownload(blob, `${baseFilename}.csv`);
    return 'csv';
  }
}

export function buildAllWinnersData(
  events: EventRecord[],
  registrations: ParticipantRegistration[],
  results: Record<string, EventResultRecord>
): WinnersExportData {
  const sortedEvents = [...events].sort((a, b) => a.eventNumber - b.eventNumber);
  const activeRegs = registrations.filter((r) => r.status !== 'rejected');
  const regsById = new Map(activeRegs.map((r) => [r.id, r]));

  const regsByEvent = new Map<string, ParticipantRegistration[]>();
  for (const r of activeRegs) {
    const list = regsByEvent.get(r.eventId) || [];
    list.push(r);
    regsByEvent.set(r.eventId, list);
  }

  const byEvent: WinnerByEventRow[] = [];
  const prizeList: PrizeListRow[] = [];
  let eventsWithWinners = 0;

  for (const ev of sortedEvents) {
    const withManual = ev as EventWithManual;
    const evRegs = regsByEvent.get(ev.id) || [];
    const mr = withManual.manualResults;
    const resRec = results[ev.id];

    const findRegByIdOrName = (id?: string, name?: string): ParticipantRegistration | undefined => {
      if (id && regsById.has(id)) return regsById.get(id);
      const n = normalizeName(name);
      if (!n) return undefined;
      return evRegs.find(
        (r) =>
          normalizeName(getRegDisplayName(r)) === n || normalizeName(r.participantName) === n
      );
    };

    const resolvedWinners: Array<{
      rank: number;
      name: string;
      reg?: ParticipantRegistration;
    }> = [];
    let source = 'Pending';

    const hasManual = Boolean(
      mr &&
        (mr.firstPlaceId ||
          mr.secondPlaceId ||
          mr.thirdPlaceId ||
          mr.firstPlaceName ||
          mr.secondPlaceName ||
          mr.thirdPlaceName)
    );

    if (hasManual && mr) {
      const slots: Array<[number, string | undefined, string | undefined]> = [
        [1, mr.firstPlaceId, mr.firstPlaceName],
        [2, mr.secondPlaceId, mr.secondPlaceName],
        [3, mr.thirdPlaceId, mr.thirdPlaceName],
      ];
      for (const [rank, id, fallbackName] of slots) {
        const reg = findRegByIdOrName(id, fallbackName);
        const display = (fallbackName || (reg ? getRegDisplayName(reg) : '')).trim();
        if (!display) continue;
        resolvedWinners.push({ rank, name: display, reg });
      }
      source = resRec?.isPublished ? 'Published (Direct)' : 'Direct Override';
    } else if (resRec?.rankings?.length) {
      const top = resRec.rankings
        .filter((r) => r.rank >= 1 && r.rank <= 3)
        .sort((a, b) => a.rank - b.rank);
      for (const entry of top) {
        const reg = findRegByIdOrName(entry.registrationId, entry.displayName);
        const display = (entry.displayName || (reg ? getRegDisplayName(reg) : '')).trim();
        if (!display) continue;
        resolvedWinners.push({ rank: entry.rank, name: display, reg });
      }
      source = resRec.isPublished ? 'Published' : resRec.isApproved ? 'Approved' : 'Draft';
    }

    if (resolvedWinners.length > 0) eventsWithWinners += 1;

    const namesAtRank = (rank: number) =>
      resolvedWinners
        .filter((w) => w.rank === rank)
        .map((w) => w.name)
        .join(', ');

    byEvent.push({
      eventNumber: ev.eventNumber,
      eventName: ev.name,
      eventNameTa: ev.nameTa || '',
      category: formatCategory(ev.genderCategory),
      type: ev.participationType === 'team' ? 'Team' : 'Individual',
      status: formatStatus(ev.status),
      participantsCount: evRegs.length,
      firstPlace: namesAtRank(1),
      secondPlace: namesAtRank(2),
      thirdPlace: namesAtRank(3),
      source,
    });

    for (const w of resolvedWinners) {
      prizeList.push({
        eventNumber: ev.eventNumber,
        eventName: ev.name,
        eventNameTa: ev.nameTa || '',
        category: formatCategory(ev.genderCategory),
        place: formatPlace(w.rank),
        winnerName: w.name,
        referenceId: w.reg?.referenceId || '',
        phone: w.reg?.phone ? getRealPhone(w.reg.phone) || w.reg.phone : '',
        eventId: ev.id,
        registrationId: w.reg?.id || '',
      });
    }
  }

  return { byEvent, prizeList, eventsWithWinners };
}

export function buildUniqueParticipantsData(
  events: EventRecord[],
  registrations: ParticipantRegistration[],
  results: Record<string, EventResultRecord>
): UniqueParticipantsExportData {
  const eventMap = new Map(events.map((e) => [e.id, e]));
  const activeRegs = registrations.filter((r) => r.status !== 'rejected');

  const winnersData = buildAllWinnersData(events, registrations, results);
  const winsByRegId = new Map<string, string[]>();
  const winsByEventName = new Map<string, string[]>();

  for (const p of winnersData.prizeList) {
    const label = `${p.place} - ${p.eventName}`;
    if (p.registrationId) {
      const list = winsByRegId.get(p.registrationId) || [];
      list.push(label);
      winsByRegId.set(p.registrationId, list);
    }
    const key = `${p.eventId}::${normalizeName(p.winnerName)}`;
    const listByName = winsByEventName.get(key) || [];
    listByName.push(label);
    winsByEventName.set(key, listByName);
  }

  interface Bucket {
    displayName: string;
    gender: string;
    realPhone: string;
    displayPhone: string;
    realEmail: string;
    events: Map<string, { num: number; name: string; nameTa: string }>;
    teams: Set<string>;
    presentEventIds: Set<string>;
    wins: Set<string>;
    refIds: Set<string>;
  }

  const bucketsByName = new Map<string, Bucket[]>();
  let totalRawEntries = 0;

  const upsertPerson = (params: {
    name: string;
    phone: string;
    email: string;
    gender?: string;
    teamName?: string;
    reg: ParticipantRegistration;
    ev?: EventRecord;
  }) => {
    const displayName = params.name.trim();
    const nameKey = normalizeName(displayName);
    if (!nameKey) return;

    totalRawEntries += 1;
    const realPhone = getRealPhone(params.phone);
    const realEmail = getRealEmail(params.email);
    const candidates = bucketsByName.get(nameKey) || [];

    let bucket = candidates.find((b) => {
      if (realPhone && b.realPhone && realPhone !== b.realPhone) return false;
      if (realEmail && b.realEmail && realEmail !== b.realEmail) return false;
      return true;
    });

    if (!bucket) {
      bucket = {
        displayName,
        gender: '',
        realPhone: '',
        displayPhone: '',
        realEmail: '',
        events: new Map(),
        teams: new Set(),
        presentEventIds: new Set(),
        wins: new Set(),
        refIds: new Set(),
      };
      candidates.push(bucket);
      bucketsByName.set(nameKey, candidates);
    }

    if (!bucket.realPhone && realPhone) {
      bucket.realPhone = realPhone;
      bucket.displayPhone = params.phone.trim();
    } else if (!bucket.displayPhone && realPhone) {
      bucket.displayPhone = params.phone.trim();
    }
    if (!bucket.realEmail && realEmail) bucket.realEmail = realEmail;

    if (!bucket.gender) {
      const g = (params.gender || '').toLowerCase();
      if (g === 'male' || params.ev?.genderCategory === 'boys') bucket.gender = 'Male';
      else if (g === 'female' || params.ev?.genderCategory === 'girls') bucket.gender = 'Female';
    }

    const evId = params.reg.eventId;
    const evNum = params.ev?.eventNumber ?? params.reg.eventNumber ?? 999;
    const evName = params.ev?.name || params.reg.eventName || evId;
    const evNameTa = params.ev?.nameTa || params.reg.eventNameTa || '';
    bucket.events.set(evId, { num: evNum, name: evName, nameTa: evNameTa });

    if (params.teamName?.trim()) bucket.teams.add(params.teamName.trim());
    if (params.reg.attendanceStatus === 'present') bucket.presentEventIds.add(evId);
    if (params.reg.referenceId) bucket.refIds.add(params.reg.referenceId);

    for (const w of winsByRegId.get(params.reg.id) || []) bucket.wins.add(w);
    for (const w of winsByEventName.get(`${evId}::${nameKey}`) || []) bucket.wins.add(w);
  };

  for (const reg of activeRegs) {
    const ev = eventMap.get(reg.eventId);
    if (
      reg.participationType === 'team' &&
      Array.isArray(reg.teamMembers) &&
      reg.teamMembers.length > 0
    ) {
      const seenMemberNames = new Set<string>();
      for (const m of reg.teamMembers) {
        if (!m?.name?.trim()) continue;
        seenMemberNames.add(normalizeName(m.name));
        upsertPerson({
          name: m.name,
          phone: m.phone || '',
          email: '',
          gender: reg.gender,
          teamName: reg.teamName,
          reg,
          ev,
        });
      }
      const leadName = (reg.participantName || '').trim();
      if (
        leadName &&
        normalizeName(leadName) !== normalizeName(reg.teamName) &&
        !seenMemberNames.has(normalizeName(leadName))
      ) {
        upsertPerson({
          name: leadName,
          phone: reg.phone || '',
          email: reg.participantEmail || '',
          gender: reg.gender,
          teamName: reg.teamName,
          reg,
          ev,
        });
      }
    } else {
      upsertPerson({
        name: reg.participantName || reg.teamName || '',
        phone: reg.phone || '',
        email: reg.participantEmail || '',
        gender: reg.gender,
        teamName: reg.teamName,
        reg,
        ev,
      });
    }
  }

  const allBuckets: Bucket[] = [];
  for (const list of bucketsByName.values()) {
    allBuckets.push(...list);
  }
  allBuckets.sort((a, b) => a.displayName.localeCompare(b.displayName, 'en', { sensitivity: 'base' }));

  const rows: UniqueParticipantRow[] = allBuckets.map((b, idx) => {
    const sortedEvents = Array.from(b.events.values()).sort((x, y) => x.num - y.num);
    return {
      serialNo: idx + 1,
      participantName: b.displayName,
      gender: b.gender,
      phone: b.displayPhone,
      email: b.realEmail,
      eventsCount: sortedEvents.length,
      eventsParticipated: sortedEvents.map((e) => e.name).join(', '),
      eventsParticipatedTa: sortedEvents
        .map((e) => e.nameTa)
        .filter(Boolean)
        .join(', '),
      teams: Array.from(b.teams).join(', '),
      presentCount: b.presentEventIds.size,
      wins: Array.from(b.wins).join(' | '),
      referenceIds: Array.from(b.refIds).join(', '),
    };
  });

  return { rows, totalRawEntries };
}

export async function exportAllWinners(
  events: EventRecord[],
  registrations: ParticipantRegistration[],
  results: Record<string, EventResultRecord>
): Promise<{ format: 'xlsx' | 'csv'; eventCount: number; eventsWithWinners: number }> {
  const data = buildAllWinnersData(events, registrations, results);
  const stamp = new Date().toISOString().slice(0, 10);

  const format = await saveSheetsWithFallback({
    baseFilename: `christmas_2026_all_winners_${stamp}`,
    sheets: [
      {
        name: 'Winners_By_Event',
        headers: [
          'Event #',
          'Event Name (EN)',
          'Event Name (Tamil)',
          'Category',
          'Type',
          'Status',
          'Participants',
          '1st Place',
          '2nd Place',
          '3rd Place',
          'Source',
        ],
        rows: data.byEvent.map((r) => [
          r.eventNumber,
          r.eventName,
          r.eventNameTa,
          r.category,
          r.type,
          r.status,
          r.participantsCount,
          r.firstPlace,
          r.secondPlace,
          r.thirdPlace,
          r.source,
        ]),
      },
      {
        name: 'Prize_List',
        headers: [
          'Event #',
          'Event Name (EN)',
          'Event Name (Tamil)',
          'Category',
          'Place',
          'Winner Name',
          'Reg ID',
          'Phone',
        ],
        rows: data.prizeList.map((r) => [
          r.eventNumber,
          r.eventName,
          r.eventNameTa,
          r.category,
          r.place,
          r.winnerName,
          r.referenceId,
          r.phone,
        ]),
      },
    ],
  });

  return {
    format,
    eventCount: data.byEvent.length,
    eventsWithWinners: data.eventsWithWinners,
  };
}

export async function exportUniqueParticipants(
  events: EventRecord[],
  registrations: ParticipantRegistration[],
  results: Record<string, EventResultRecord>
): Promise<{ format: 'xlsx' | 'csv'; uniqueCount: number; totalEntries: number }> {
  const data = buildUniqueParticipantsData(events, registrations, results);
  const stamp = new Date().toISOString().slice(0, 10);

  const format = await saveSheetsWithFallback({
    baseFilename: `christmas_2026_unique_participants_${stamp}`,
    sheets: [
      {
        name: 'Unique_Participants',
        headers: [
          'S.No',
          'Participant Name',
          'Gender',
          'Phone',
          'Email',
          'Events Count',
          'Events Participated (EN)',
          'Events Participated (Tamil)',
          'Team Name(s)',
          'Present Count',
          'Wins / Places',
          'Reference IDs',
        ],
        rows: data.rows.map((r) => [
          r.serialNo,
          r.participantName,
          r.gender,
          r.phone,
          r.email,
          r.eventsCount,
          r.eventsParticipated,
          r.eventsParticipatedTa,
          r.teams,
          r.presentCount,
          r.wins,
          r.referenceIds,
        ]),
      },
    ],
  });

  return {
    format,
    uniqueCount: data.rows.length,
    totalEntries: data.totalRawEntries,
  };
}