import * as XLSX from 'xlsx';
import type {
  EventRecord,
  EventResultRecord,
  JudgeEvaluation,
  ParticipantRegistration,
} from '../types/christmas';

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
