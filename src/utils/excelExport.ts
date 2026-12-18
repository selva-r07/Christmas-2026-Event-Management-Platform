import * as XLSX from 'xlsx';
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

export function exportAllWinnersExcel(
  events: EventRecord[],
  results: Record<string, EventResultRecord>,
  registrations: ParticipantRegistration[]
) {
  const regById = new Map(registrations.map((r) => [r.id, r]));
  const rows: Record<string, string | number>[] = [];

  for (const ev of events as EventWithManualResults[]) {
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
          Rank: s.rank,
          'Registration ID': reg?.referenceId || s.id,
          'Winner Name / Team': s.name || reg?.teamName || reg?.participantName || s.id,
          Email: reg?.participantEmail || '-',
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
            Rank: r.rank,
            'Registration ID': r.referenceId,
            'Winner Name / Team': r.displayName,
            Email: reg?.participantEmail || '-',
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

export function exportAllParticipantsExcel(
  events: EventRecord[],
  results: Record<string, EventResultRecord>,
  registrations: ParticipantRegistration[]
) {
  const eventMap = new Map(events.map((e) => [e.id, e]));
  const winnersByEvent = getWinnerRegistrationIdsByEvent(events, results);

  // Exclude anyone who won 1st, 2nd, or 3rd place in their event
  const nonWinnerParticipants = registrations.filter((r) => {
    const winnerSet = winnersByEvent.get(r.eventId);
    return !winnerSet?.has(r.id);
  });

  const rows = nonWinnerParticipants.map((r) => {
    const ev = eventMap.get(r.eventId);
    return {
      'Event #': ev?.eventNumber ?? '-',
      'Event Name': ev?.name || r.eventId,
      'Reference ID': r.referenceId,
      Type: r.participationType,
      'Participant Name': r.participantName,
      'Team Name': r.teamName || '-',
      Email: r.participantEmail,
      Phone: r.phone,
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

export function exportEventResultsExcel(
  event: EventRecord,
  result: EventResultRecord,
  evaluations: JudgeEvaluation[],
  registrations: ParticipantRegistration[]
) {
  const wb = XLSX.utils.book_new();

  const summaryRows = result.rankings.map((r) => ({
    Rank: r.rank,
    'Registration ID': r.referenceId,
    'Participant / Team': r.displayName,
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
        'Participant / Team': reg?.teamName || reg?.participantName || 'Unknown',
        Judge: e.judgeName,
        'Judge Email': e.judgeEmail,
        'Total Score': e.totalScore,
        'Max Score': e.maxPossibleScore,
        'Sync State': e.syncStatus,
        Remarks: e.remarks,
        'Synced At': e.serverSyncedAtIso || 'Pending',
      };
    });
  const wsAudit = XLSX.utils.json_to_sheet(auditRows);
  XLSX.utils.book_append_sheet(wb, wsAudit, 'Judge Breakdown');

  const safeName = `Christmas2026_Event${String(event.eventNumber).padStart(2, '0')}_Results.xlsx`;
  XLSX.writeFile(wb, safeName);
}

export function exportRegistrationsExcel(
  events: EventRecord[],
  registrations: ParticipantRegistration[]
) {
  const eventMap = new Map(events.map((e) => [e.id, e]));
  const rows = registrations.map((r) => ({
    'Reference ID': r.referenceId,
    Event: eventMap.get(r.eventId)?.name || r.eventId,
    Type: r.participationType,
    'Participant Name': r.participantName,
    'Team Name': r.teamName || '-',
    Email: r.participantEmail,
    Phone: r.phone,
    Status: r.status,
    'Reviewed By': r.reviewedBy || '-',
    'Created At': r.createdAtIso,
  }));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(rows);
  XLSX.utils.book_append_sheet(wb, ws, 'Registrations');
  XLSX.writeFile(wb, 'Christmas2026_Registrations.xlsx');
}