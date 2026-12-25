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

export type DedupeMode = 'smart' | 'name_only';

export interface UniqueParticipantsOptions {
  mode?: DedupeMode;
  manualMergePairs?: string[];
  excludeWinners?: boolean;
}

export interface PossibleDuplicatePair {
  pairId: string;
  keyA: string;
  keyB: string;
  nameA: string;
  nameB: string;
  genderA: string;
  genderB: string;
  phoneA: string;
  phoneB: string;
  eventsA: string;
  eventsB: string;
  isWinnerA: boolean;
  isWinnerB: boolean;
  reason: string;
}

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
  mergedCount: number;
  mergedNames: string;
}

export interface ExcludedWinnerRow {
  serialNo: number;
  participantName: string;
  gender: string;
  phone: string;
  wins: string;
  eventsParticipated: string;
}

export interface WinnersExportData {
  byEvent: WinnerByEventRow[];
  prizeList: PrizeListRow[];
  eventsWithWinners: number;
}

export interface UniqueParticipantsExportData {
  rows: UniqueParticipantRow[];
  excludedWinners: ExcludedWinnerRow[];
  totalRawEntries: number;
  removedCount: number;
  excludedWinnerCount: number;
  possibleDuplicates: PossibleDuplicatePair[];
}

const PAIR_SEPARATOR = '|||';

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

function makePairId(keyA: string, keyB: string): string {
  return keyA < keyB ? `${keyA}${PAIR_SEPARATOR}${keyB}` : `${keyB}${PAIR_SEPARATOR}${keyA}`;
}

function normalizeName(value?: string): string {
  return (value || '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim()
    .toLowerCase()
    .replace(/[.,;:()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactName(value?: string): string {
  return normalizeName(value).replace(/[^a-z0-9\u0B80-\u0BFF]+/g, '');
}

function phoneticKey(value: string): string {
  const cleaned = compactName(value)
    .replace(/sc/g, 's')
    .replace(/ph/g, 'f')
    .replace(/sh/g, 's')
    .replace(/th/g, 't')
    .replace(/ch/g, 's')
    .replace(/ck/g, 'k')
    .replace(/q/g, 'k')
    .replace(/c/g, 'k')
    .replace(/w/g, 'v')
    .replace(/z/g, 's')
    .replace(/y/g, 'i')
    .replace(/(.)\1+/g, '$1');
  if (cleaned.length <= 2) return cleaned;
  return cleaned[0] + cleaned.slice(1).replace(/[aeiou]/g, '');
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const prev = new Array<number>(n + 1);
  const curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j += 1) prev[j] = j;

  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j += 1) prev[j] = curr[j];
  }
  return prev[n];
}

function splitNameTokens(value: string): { core: string[]; initials: string[] } {
  const parts = normalizeName(value).split(' ').filter(Boolean);
  const core: string[] = [];
  const initials: string[] = [];
  for (const part of parts) {
    if (part.length === 1) initials.push(part);
    else core.push(part);
  }
  core.sort();
  initials.sort();
  return { core, initials };
}

function isMinorSpellingOrInitialMatch(nameA: string, nameB: string): boolean {
  const ca = compactName(nameA);
  const cb = compactName(nameB);
  if (!ca || !cb) return false;
  if (ca === cb) return true;

  if (ca.length >= 4 && cb.length >= 4) {
    const dist = levenshtein(ca, cb);
    const maxLen = Math.max(ca.length, cb.length);
    if (dist === 1 && maxLen >= 5) return true;
    if (dist === 2 && maxLen >= 6) return true;
    const pa = phoneticKey(ca);
    const pb = phoneticKey(cb);
    if (pa.length >= 3 && pa === pb) return true;
  }

  const ta = splitNameTokens(nameA);
  const tb = splitNameTokens(nameB);
  if (ta.core.length > 0 && ta.core.join(' ') === tb.core.join(' ')) {
    if (ta.initials.length === 0 || tb.initials.length === 0) return true;
    if (ta.initials.some((i) => tb.initials.includes(i))) return true;
  }

  return false;
}

function pickBetterDisplayName(a: string, b: string): string {
  const isMixedCase = (s: string) => s !== s.toLowerCase() && s !== s.toUpperCase();
  const aMixed = isMixedCase(a);
  const bMixed = isMixedCase(b);
  if (aMixed && !bMixed) return a;
  if (bMixed && !aMixed) return b;
  if (b.length > a.length) return b;
  return a;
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

interface ParticipantBucket {
  key: string;
  displayName: string;
  rawNames: Set<string>;
  gender: string;
  realPhones: Set<string>;
  displayPhones: Set<string>;
  realEmails: Set<string>;
  events: Map<string, { num: number; name: string; nameTa: string }>;
  teams: Set<string>;
  presentEventIds: Set<string>;
  wins: Set<string>;
  refIds: Set<string>;
  entryCount: number;
}

function createBucket(displayName: string): ParticipantBucket {
  return {
    key: '',
    displayName,
    rawNames: new Set([displayName]),
    gender: '',
    realPhones: new Set(),
    displayPhones: new Set(),
    realEmails: new Set(),
    events: new Map(),
    teams: new Set(),
    presentEventIds: new Set(),
    wins: new Set(),
    refIds: new Set(),
    entryCount: 0,
  };
}

function setsOverlap(a: Set<string>, b: Set<string>): boolean {
  for (const v of a) {
    if (b.has(v)) return true;
  }
  return false;
}

function hasPhoneConflict(a: ParticipantBucket, realPhone: string): boolean {
  if (!realPhone || a.realPhones.size === 0) return false;
  return !a.realPhones.has(realPhone);
}

function hasEmailConflict(a: ParticipantBucket, realEmail: string): boolean {
  if (!realEmail || a.realEmails.size === 0) return false;
  return !a.realEmails.has(realEmail);
}

function mergeBuckets(target: ParticipantBucket, source: ParticipantBucket): void {
  target.displayName = pickBetterDisplayName(target.displayName, source.displayName);
  for (const n of source.rawNames) target.rawNames.add(n);
  if (!target.gender && source.gender) target.gender = source.gender;
  else if (target.gender && source.gender && target.gender !== source.gender) {
    target.gender = `${target.gender} / ${source.gender}`;
  }
  for (const p of source.realPhones) target.realPhones.add(p);
  for (const p of source.displayPhones) target.displayPhones.add(p);
  for (const e of source.realEmails) target.realEmails.add(e);
  for (const [evId, evInfo] of source.events.entries()) target.events.set(evId, evInfo);
  for (const t of source.teams) target.teams.add(t);
  for (const pId of source.presentEventIds) target.presentEventIds.add(pId);
  for (const w of source.wins) target.wins.add(w);
  for (const rId of source.refIds) target.refIds.add(rId);
  target.entryCount += source.entryCount;
}

function formatBucketEvents(b: ParticipantBucket): string {
  return Array.from(b.events.values())
    .sort((x, y) => x.num - y.num)
    .map((e) => e.name)
    .join(', ');
}

function findDuplicateReason(a: ParticipantBucket, b: ParticipantBucket): string | null {
  const ca = compactName(a.displayName);
  const cb = compactName(b.displayName);
  if (!ca || !cb) return null;

  const genderConflict =
    Boolean(a.gender) && Boolean(b.gender) && a.gender !== b.gender;

  if (ca === cb) {
    if (genderConflict) return 'Same name (different gender - check)';
    if (a.realPhones.size > 0 && b.realPhones.size > 0 && !setsOverlap(a.realPhones, b.realPhones)) {
      return 'Same name (different phone)';
    }
    if (a.realEmails.size > 0 && b.realEmails.size > 0 && !setsOverlap(a.realEmails, b.realEmails)) {
      return 'Same name (different email)';
    }
    return 'Same name';
  }

  if (genderConflict) return null;

  if (a.realPhones.size > 0 && b.realPhones.size > 0 && setsOverlap(a.realPhones, b.realPhones)) {
    return 'Same phone (different name - sibling or spelling variant)';
  }
  if (a.realEmails.size > 0 && b.realEmails.size > 0 && setsOverlap(a.realEmails, b.realEmails)) {
    return 'Same email (different name - sibling or spelling variant)';
  }

  const ta = splitNameTokens(a.displayName);
  const tb = splitNameTokens(b.displayName);
  if (ta.core.length > 0 && ta.core.join(' ') === tb.core.join(' ')) {
    if (
      ta.initials.length > 0 &&
      tb.initials.length > 0 &&
      !ta.initials.some((i) => tb.initials.includes(i))
    ) {
      return 'Same name (different initial - check)';
    }
    return 'Initial / short-name difference';
  }

  if (ca.length >= 4 && cb.length >= 4) {
    const dist = levenshtein(ca, cb);
    const maxLen = Math.max(ca.length, cb.length);
    if (dist === 1 && maxLen >= 5) return 'Similar spelling (1-letter difference)';
    if (dist === 2 && maxLen >= 6) return 'Similar spelling (2-letter difference)';
    const pa = phoneticKey(ca);
    const pb = phoneticKey(cb);
    if (pa.length >= 3 && pa === pb) return 'Similar spelling / pronunciation';
  }

  return null;
}

function assignStableKeys(buckets: ParticipantBucket[]): void {
  const seen = new Map<string, number>();
  const sorted = [...buckets].sort((a, b) =>
    a.displayName.localeCompare(b.displayName, 'en', { sensitivity: 'base' })
  );
  for (const b of sorted) {
    const phonePart = Array.from(b.realPhones).sort().join(',');
    const emailPart = Array.from(b.realEmails).sort().join(',');
    const base = `${compactName(b.displayName)}|${b.gender || 'u'}|${phonePart}|${emailPart}`.replace(
      /\|\|\|/g,
      ''
    );
    const count = (seen.get(base) || 0) + 1;
    seen.set(base, count);
    b.key = count === 1 ? base : `${base}#${count}`;
  }
}

function applyManualMerges(
  baseBuckets: ParticipantBucket[],
  manualMergePairs: string[]
): ParticipantBucket[] {
  if (manualMergePairs.length === 0) return baseBuckets;

  const indexByKey = new Map(baseBuckets.map((b, i) => [b.key, i]));
  const parent = baseBuckets.map((_, i) => i);

  const find = (x: number): number => {
    let r = x;
    while (parent[r] !== r) r = parent[r];
    let cur = x;
    while (parent[cur] !== r) {
      const next = parent[cur];
      parent[cur] = r;
      cur = next;
    }
    return r;
  };

  for (const pairId of manualMergePairs) {
    const [keyA, keyB] = pairId.split(PAIR_SEPARATOR);
    if (!keyA || !keyB) continue;
    const idxA = indexByKey.get(keyA);
    const idxB = indexByKey.get(keyB);
    if (idxA === undefined || idxB === undefined) continue;
    const rootA = find(idxA);
    const rootB = find(idxB);
    if (rootA !== rootB) parent[rootB] = rootA;
  }

  const groups = new Map<number, ParticipantBucket>();
  for (let i = 0; i < baseBuckets.length; i += 1) {
    const root = find(i);
    const src = baseBuckets[i];
    const cloned = createBucket(src.displayName);
    cloned.key = src.key;
    cloned.rawNames = new Set(src.rawNames);
    cloned.gender = src.gender;
    cloned.realPhones = new Set(src.realPhones);
    cloned.displayPhones = new Set(src.displayPhones);
    cloned.realEmails = new Set(src.realEmails);
    cloned.events = new Map(src.events);
    cloned.teams = new Set(src.teams);
    cloned.presentEventIds = new Set(src.presentEventIds);
    cloned.wins = new Set(src.wins);
    cloned.refIds = new Set(src.refIds);
    cloned.entryCount = src.entryCount;

    const existing = groups.get(root);
    if (!existing) {
      groups.set(root, cloned);
    } else {
      mergeBuckets(existing, cloned);
    }
  }

  return Array.from(groups.values());
}

export function buildUniqueParticipantsData(
  events: EventRecord[],
  registrations: ParticipantRegistration[],
  results: Record<string, EventResultRecord>,
  options?: UniqueParticipantsOptions
): UniqueParticipantsExportData {
  const mode: DedupeMode = options?.mode || 'smart';
  const manualMergePairs = options?.manualMergePairs || [];
  const excludeWinners = options?.excludeWinners ?? true;

  const eventMap = new Map(events.map((e) => [e.id, e]));
  const activeRegs = registrations.filter((r) => r.status !== 'rejected');

  const winnersData = buildAllWinnersData(events, registrations, results);
  const winsByRegId = new Map<string, string[]>();
  const winsByEventNameNoReg = new Map<string, string[]>();

  for (const p of winnersData.prizeList) {
    const label = `${p.place} - ${p.eventName}`;
    if (p.registrationId) {
      const list = winsByRegId.get(p.registrationId) || [];
      list.push(label);
      winsByRegId.set(p.registrationId, list);
    } else {
      const key = `${p.eventId}::${compactName(p.winnerName)}`;
      const listByName = winsByEventNameNoReg.get(key) || [];
      listByName.push(label);
      winsByEventNameNoReg.set(key, listByName);
    }
  }

  const baseBuckets: ParticipantBucket[] = [];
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
    const displayName = params.name.replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
    const keyCompact = compactName(displayName);
    if (!keyCompact) return;

    totalRawEntries += 1;
    const realPhone = getRealPhone(params.phone);
    const realEmail = getRealEmail(params.email);

    let resolvedGender = '';
    const g = (params.gender || '').toLowerCase();
    if (g === 'male' || params.ev?.genderCategory === 'boys') resolvedGender = 'Male';
    else if (g === 'female' || params.ev?.genderCategory === 'girls') resolvedGender = 'Female';

    const genderConflicts = (b: ParticipantBucket) =>
      Boolean(resolvedGender) && Boolean(b.gender) && resolvedGender !== b.gender;

    let bucket: ParticipantBucket | undefined;

    if (mode === 'name_only') {
      bucket = baseBuckets.find(
        (b) => compactName(b.displayName) === keyCompact && !genderConflicts(b)
      );
    } else {
      bucket = baseBuckets.find(
        (b) =>
          compactName(b.displayName) === keyCompact &&
          !genderConflicts(b) &&
          !hasPhoneConflict(b, realPhone) &&
          !hasEmailConflict(b, realEmail)
      );

      if (!bucket && (realPhone || realEmail)) {
        bucket = baseBuckets.find((b) => {
          if (genderConflicts(b)) return false;
          const samePhone = Boolean(realPhone && b.realPhones.has(realPhone));
          const sameEmail = Boolean(realEmail && b.realEmails.has(realEmail));
          if (!samePhone && !sameEmail) return false;
          return isMinorSpellingOrInitialMatch(b.displayName, displayName);
        });
      }
    }

    if (!bucket) {
      bucket = createBucket(displayName);
      baseBuckets.push(bucket);
    } else {
      bucket.displayName = pickBetterDisplayName(bucket.displayName, displayName);
      bucket.rawNames.add(displayName);
    }

    bucket.entryCount += 1;
    if (realPhone) {
      bucket.realPhones.add(realPhone);
      bucket.displayPhones.add(params.phone.trim());
    }
    if (realEmail) bucket.realEmails.add(realEmail);
    if (!bucket.gender && resolvedGender) bucket.gender = resolvedGender;

    const evId = params.reg.eventId;
    const evNum = params.ev?.eventNumber ?? params.reg.eventNumber ?? 999;
    const evName = params.ev?.name || params.reg.eventName || evId;
    const evNameTa = params.ev?.nameTa || params.reg.eventNameTa || '';
    bucket.events.set(evId, { num: evNum, name: evName, nameTa: evNameTa });

    if (params.teamName?.trim()) bucket.teams.add(params.teamName.trim());
    if (params.reg.attendanceStatus === 'present') bucket.presentEventIds.add(evId);
    if (params.reg.referenceId) bucket.refIds.add(params.reg.referenceId);

    for (const w of winsByRegId.get(params.reg.id) || []) bucket.wins.add(w);
    for (const w of winsByEventNameNoReg.get(`${evId}::${keyCompact}`) || []) bucket.wins.add(w);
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
        seenMemberNames.add(compactName(m.name));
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
        compactName(leadName) !== compactName(reg.teamName) &&
        !seenMemberNames.has(compactName(leadName))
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

  assignStableKeys(baseBuckets);

  const possibleDuplicates: PossibleDuplicatePair[] = [];
  for (let i = 0; i < baseBuckets.length; i += 1) {
    for (let j = i + 1; j < baseBuckets.length; j += 1) {
      const a = baseBuckets[i];
      const b = baseBuckets[j];
      const isWinnerA = a.wins.size > 0;
      const isWinnerB = b.wins.size > 0;
      if (excludeWinners && isWinnerA && isWinnerB) continue;

      const reason = findDuplicateReason(a, b);
      if (!reason) continue;
      possibleDuplicates.push({
        pairId: makePairId(a.key, b.key),
        keyA: a.key,
        keyB: b.key,
        nameA: a.displayName,
        nameB: b.displayName,
        genderA: a.gender || 'Open',
        genderB: b.gender || 'Open',
        phoneA: Array.from(a.displayPhones).join(', '),
        phoneB: Array.from(b.displayPhones).join(', '),
        eventsA: formatBucketEvents(a),
        eventsB: formatBucketEvents(b),
        isWinnerA,
        isWinnerB,
        reason,
      });
    }
  }

  const mergedBuckets = applyManualMerges(baseBuckets, manualMergePairs);
  mergedBuckets.sort((a, b) =>
    a.displayName.localeCompare(b.displayName, 'en', { sensitivity: 'base' })
  );

  const removedCount = Math.max(0, totalRawEntries - mergedBuckets.length);

  const winnerBuckets = excludeWinners ? mergedBuckets.filter((b) => b.wins.size > 0) : [];
  const finalBuckets = excludeWinners
    ? mergedBuckets.filter((b) => b.wins.size === 0)
    : mergedBuckets;

  const rows: UniqueParticipantRow[] = finalBuckets.map((b, idx) => {
    const sortedEvents = Array.from(b.events.values()).sort((x, y) => x.num - y.num);
    const altNames = Array.from(b.rawNames).filter((n) => n !== b.displayName);
    return {
      serialNo: idx + 1,
      participantName: b.displayName,
      gender: b.gender,
      phone: Array.from(b.displayPhones).join(', '),
      email: Array.from(b.realEmails).join(', '),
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
      mergedCount: Math.max(0, b.entryCount - 1),
      mergedNames: altNames.join(', '),
    };
  });

  const excludedWinners: ExcludedWinnerRow[] = winnerBuckets.map((b, idx) => ({
    serialNo: idx + 1,
    participantName: b.displayName,
    gender: b.gender,
    phone: Array.from(b.displayPhones).join(', '),
    wins: Array.from(b.wins).join(' | '),
    eventsParticipated: formatBucketEvents(b),
  }));

  return {
    rows,
    excludedWinners,
    totalRawEntries,
    removedCount,
    excludedWinnerCount: excludedWinners.length,
    possibleDuplicates,
  };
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
  results: Record<string, EventResultRecord>,
  options?: UniqueParticipantsOptions
): Promise<{
  format: 'xlsx' | 'csv';
  uniqueCount: number;
  totalEntries: number;
  removedCount: number;
  excludedWinnerCount: number;
  possibleDuplicatesCount: number;
}> {
  const excludeWinners = options?.excludeWinners ?? true;
  const data = buildUniqueParticipantsData(events, registrations, results, {
    ...options,
    excludeWinners,
  });
  const stamp = new Date().toISOString().slice(0, 10);
  const mergedSet = new Set(options?.manualMergePairs || []);

  const participantHeaders = excludeWinners
    ? [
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
        'Reference IDs',
        'Duplicate Rows Merged',
        'Merged Variant Names',
      ]
    : [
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
        'Duplicate Rows Merged',
        'Merged Variant Names',
      ];

  const participantRows = data.rows.map((r) =>
    excludeWinners
      ? [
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
          r.referenceIds,
          r.mergedCount,
          r.mergedNames,
        ]
      : [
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
          r.mergedCount,
          r.mergedNames,
        ]
  );

  const sheets: Array<{ name: string; headers: string[]; rows: Array<Array<unknown>> }> = [
    {
      name: 'Unique_Participants',
      headers: participantHeaders,
      rows: participantRows,
    },
  ];

  if (excludeWinners) {
    sheets.push({
      name: 'Excluded_Winners',
      headers: [
        'S.No',
        'Winner Name',
        'Gender',
        'Phone',
        'Prize(s) Won',
        'Events Participated',
      ],
      rows: data.excludedWinners.map((w) => [
        w.serialNo,
        w.participantName,
        w.gender,
        w.phone,
        w.wins,
        w.eventsParticipated,
      ]),
    });
  }

  sheets.push({
    name: 'Possible_Duplicates',
    headers: [
      'Name A',
      'Gender A',
      'Phone A',
      'Events A',
      'Name B',
      'Gender B',
      'Phone B',
      'Events B',
      'Reason',
      'Merged?',
      'Winner Side',
    ],
    rows: data.possibleDuplicates.map((p) => {
      const winnerSide =
        p.isWinnerA && p.isWinnerB
          ? 'Both'
          : p.isWinnerA
          ? 'A'
          : p.isWinnerB
          ? 'B'
          : 'None';
      return [
        p.nameA,
        p.genderA,
        p.phoneA,
        p.eventsA,
        p.nameB,
        p.genderB,
        p.phoneB,
        p.eventsB,
        p.reason,
        mergedSet.has(p.pairId) ? 'Yes' : 'No',
        winnerSide,
      ];
    }),
  });

  const baseFilename = excludeWinners
    ? `christmas_2026_participants_no_winners_${stamp}`
    : `christmas_2026_unique_participants_${stamp}`;

  const format = await saveSheetsWithFallback({
    baseFilename,
    sheets,
  });

  return {
    format,
    uniqueCount: data.rows.length,
    totalEntries: data.totalRawEntries,
    removedCount: data.removedCount,
    excludedWinnerCount: data.excludedWinnerCount,
    possibleDuplicatesCount: data.possibleDuplicates.length,
  };
}