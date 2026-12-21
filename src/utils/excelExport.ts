import type {
  EventRecord,
  EventResultRecord,
  JudgeEvaluation,
  ParticipantRegistration,
} from '../types/christmas';

type EventWithManualResults = EventRecord & {
  manualResults?: {
    firstPlaceId?: string;
    secondPlaceId?: string;
    thirdPlaceId?: string;
    firstPlaceName?: string;
    secondPlaceName?: string;
    thirdPlaceName?: string;
  };
};

// Dynamic import keeps SheetJS out of the initial mobile/public bundle
const loadXlsx = () => import('xlsx');

// Neutralize free-text cells that start with spreadsheet formula characters
function safeExcelText(value: string): string {
  if (!value || value === '-') return value;
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function getWinnerRegistrationIdsByEvent(
  events: EventRecord[],
  results: Record<string, EventResultRecord>
): Map<string, Set<string>> {
  const winnersByEvent = new Map<string, Set<string>>();

  for (const ev of events as EventWithManualResults[]) {
    const set = new Set<string>();
    const manual = ev.manualResults;

    if (manual?.firstPlaceId || manual?.secondPlaceId || manual?.thirdPlaceId) {
      if (manual.firstPlaceId) set.add(manual.firstPlaceId);
      if (manual.secondPlaceId) set.add(manual.secondPlaceId);
      if (manual.thirdPlaceId) set.add(manual.thirdPlaceId);
    } else {
      const res = results[ev.id];
      if (res?.rankings?.length) {
        res.rankings.slice(0, 3).forEach((r) => set.add(r.registrationId));
      }
    }

    winnersByEvent.set(ev.id, set);
  }

  return winnersByEvent;
}

export async function exportAllWinnersExcel(
  events: EventRecord[],
  results: Record<string, EventResultRecord>,
  registrations: ParticipantRegistration[]
) {
  const XLSX = await loadXlsx();
  const sortedEvents = [...events].sort((a, b) => a.eventNumber - b.eventNumber);
  const regById = new Map(registrations.map((r) => [r.id, r]));
  const rows: Record<string, string | number>[] = [];

  for (const ev of sortedEvents as EventWithManualResults[]) {
    const manual = ev.manualResults;

    if (manual?.firstPlaceId || manual?.secondPlaceId || manual?.thirdPlaceId) {
      const slots = [
        { rank: 1, id: manual.firstPlaceId, name: manual.firstPlaceName },
        { rank: 2, id: manual.secondPlaceId, name: manual.secondPlaceName },
        { rank: 3, id: manual.thirdPlaceId, name: manual.thirdPlaceName },
      ];

      for (const s of slots) {
        if (!s.id) continue;
        const reg = regById.get(s.id);
        rows.push({
          'Event #': ev.eventNumber,
          'Event Name': ev.name,
          'Event Name (Tamil)': ev.nameTa || '-',
          Rank: s.rank,
          'Registration ID': reg?.referenceId || s.id,
          'Winner Name / Team': safeExcelText(
            s.name || reg?.teamName || reg?.participantName || s.id
          ),
          Email: safeExcelText(reg?.participantEmail || '-'),
          Phone: reg?.phone || '-',
          Source: 'Admin Direct Entry',
        });
      }
    } else {
      const res = results[ev.id];
      if (res?.rankings?.length) {
        for (const r of res.rankings.slice(0, 3)) {
          const reg = regById.get(r.registrationId);
          rows.push({
            'Event #': ev.eventNumber,
            'Event Name': ev.name,
            'Event Name (Tamil)': ev.nameTa || '-',
            Rank: r.rank,
            'Registration ID': r.referenceId,
            'Winner Name / Team': safeExcelText(r.displayName),
            Email: safeExcelText(reg?.participantEmail || '-'),
            Phone: reg?.phone || '-',
            Source: `Judge Score (${r.averageScore}/${r.maxPossibleScore})`,
          });
        }
      }
    }
  }

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(
    rows.length > 0 ? rows : [{ Message: 'No winners recorded yet.' }]
  );
  XLSX.utils.book_append_sheet(wb, ws, 'All Events Winners');
  XLSX.writeFile(wb, 'Christmas2026_All_Events_Winners.xlsx');
}

export async function exportAllParticipantsExcel(
  events: EventRecord[],
  results: Record<string, EventResultRecord>,
  registrations: ParticipantRegistration[]
) {
  const XLSX = await loadXlsx();
  const eventMap = new Map(events.map((e) => [e.id, e]));
  const winnersByEvent = getWinnerRegistrationIdsByEvent(events, results);

  // Exclude anyone who won 1st, 2nd, or 3rd place in their event
  const nonWinnerParticipants = registrations
    .filter((r) => {
      const winnerSet = winnersByEvent.get(r.eventId);
      return !winnerSet?.has(r.id);
    })
    .sort((a, b) => {
      const evA = eventMap.get(a.eventId)?.eventNumber ?? 999;
      const evB = eventMap.get(b.eventId)?.eventNumber ?? 999;
      return evA - evB;
    });

  const rows = nonWinnerParticipants.map((r) => {
    const ev = eventMap.get(r.eventId);
    return {
      'Event #': ev?.eventNumber ?? r.eventNumber ?? '-',
      'Event Name': ev?.name || r.eventName || r.eventId,
      'Event Name (Tamil)': ev?.nameTa || r.eventNameTa || '-',
      'Reference ID': r.referenceId,
      Type: r.participationType,
      Gender: r.gender || '-',
      'Participant Name': safeExcelText(r.participantName),
      'Team Name': safeExcelText(r.teamName || '-'),
      Email: safeExcelText(r.participantEmail),
      Phone: r.phone,
      Attendance: r.attendanceStatus || 'unmarked',
      Status: r.status,
      'Registered At': r.createdAtIso,
    };
  });

  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(
    rows.length > 0 ? rows : [{ Message: 'No non-winning participants found.' }]
  );
  XLSX.utils.book_append_sheet(wb, ws, 'Participants (No Winners)');
  XLSX.writeFile(wb, 'Christmas2026_All_Events_Participants_Only.xlsx');
}

export async function exportEventResultsExcel(
  event: EventRecord,
  result: EventResultRecord,
  evaluations: JudgeEvaluation[],
  registrations: ParticipantRegistration[]
) {
  const XLSX = await loadXlsx();
  const wb = XLSX.utils.book_new();

  const summaryRows = result.rankings.map((r) => ({
    Rank: r.rank,
    'Registration ID': r.referenceId,
    'Participant / Team': safeExcelText(r.displayName),
    'Average Score': r.averageScore,
    'Max Score': r.maxPossibleScore,
    'Judges Count': r.judgeCount,
    Tie: r.isTie ? 'Yes' : 'No',
  }));
  const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Approved Rankings');

  const regById = new Map(registrations.map((r) => [r.id, r]));
  const auditRows = evaluations
    .filter((e) => e.eventId === event.id)
    .map((e) => {
      const reg = regById.get(e.registrationId);
      return {
        'Registration ID': reg?.referenceId || e.registrationId,
        'Participant / Team': safeExcelText(
          reg?.teamName || reg?.participantName || 'Unknown'
        ),
        Judge: safeExcelText(e.judgeName),
        'Judge Email': safeExcelText(e.judgeEmail),
        'Total Score': e.totalScore,
        'Max Score': e.maxPossibleScore,
        'Sync State': e.syncStatus,
        Remarks: safeExcelText(e.remarks),
        'Synced At': e.serverSyncedAtIso || 'Pending',
      };
    });
  const wsAudit = XLSX.utils.json_to_sheet(auditRows);
  XLSX.utils.book_append_sheet(wb, wsAudit, 'Judge Breakdown');

  const safeName = `Christmas2026_Event${String(event.eventNumber).padStart(2, '0')}_Results.xlsx`;
  XLSX.writeFile(wb, safeName);
}

export async function exportRegistrationsExcel(
  events: EventRecord[],
  registrations: ParticipantRegistration[]
) {
  const XLSX = await loadXlsx();
  const eventMap = new Map(events.map((e) => [e.id, e]));
  const rows = registrations.map((r) => {
    const ev = eventMap.get(r.eventId);
    return {
      'Reference ID': r.referenceId,
      'Event #': ev?.eventNumber ?? r.eventNumber ?? '-',
      Event: ev?.name || r.eventName || r.eventId,
      'Event Name (Tamil)': ev?.nameTa || r.eventNameTa || '-',
      Type: r.participationType,
      Gender: r.gender || '-',
      'Participant Name': safeExcelText(r.participantName),
      'Team Name': safeExcelText(r.teamName || '-'),
      Email: safeExcelText(r.participantEmail),
      Phone: r.phone,
      Attendance: r.attendanceStatus || 'unmarked',
      Status: r.status,
      'Reviewed By': r.reviewedBy || '-',
      'Created At': r.createdAtIso,
    };
  });
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Registrations');
  XLSX.writeFile(wb, 'Christmas2026_Registrations.xlsx');
}