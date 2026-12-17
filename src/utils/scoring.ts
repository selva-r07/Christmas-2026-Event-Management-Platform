import type {
  EventRecord,
  JudgeEvaluation,
  ParticipantRegistration,
  RankedEntry,
  ScoringCriterion,
} from '../types/christmas';

export function computeWeightedTotal(
  criteria: ScoringCriterion[],
  scores: Record<string, number>
): { totalScore: number; maxPossibleScore: number } {
  let totalScore = 0;
  let maxPossibleScore = 0;

  for (const c of criteria) {
    const weight = Number.isFinite(c.weight) && c.weight > 0 ? c.weight : 1;
    const raw = Number(scores[c.id] ?? 0);
    const clamped = Math.max(0, Math.min(c.maxMarks, Number.isFinite(raw) ? raw : 0));
    totalScore += clamped * weight;
    maxPossibleScore += c.maxMarks * weight;
  }

  return {
    totalScore: Math.round(totalScore * 100) / 100,
    maxPossibleScore: Math.round(maxPossibleScore * 100) / 100,
  };
}

export function computeEventRankings(
  event: EventRecord,
  registrations: ParticipantRegistration[],
  evaluations: JudgeEvaluation[]
): RankedEntry[] {
  const approvedRegs = registrations.filter(
    (r) => r.eventId === event.id && r.status === 'approved'
  );
  const submittedEvals = evaluations.filter(
    (e) => e.eventId === event.id && e.submitted
  );

  const rawRows = approvedRegs
    .map((reg) => {
      const regEvals = submittedEvals.filter((e) => e.registrationId === reg.id);
      if (regEvals.length === 0) return null;
      const sum = regEvals.reduce((acc, e) => acc + e.totalScore, 0);
      const avg = Math.round((sum / regEvals.length) * 100) / 100;
      const maxPossible = regEvals[0].maxPossibleScore;
      const primaryCritId = event.criteria[0]?.id;
      const primaryAvg = primaryCritId
        ? regEvals.reduce((acc, e) => acc + (e.scores[primaryCritId] ?? 0), 0) / regEvals.length
        : 0;

      return {
        registrationId: reg.id,
        referenceId: reg.referenceId,
        displayName:
          reg.participationType === 'team' && reg.teamName
            ? reg.teamName
            : reg.participantName,
        averageScore: avg,
        maxPossibleScore: maxPossible,
        judgeCount: regEvals.length,
        primaryAvg,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  rawRows.sort((a, b) => {
    if (b.averageScore !== a.averageScore) return b.averageScore - a.averageScore;
    if (event.tieBreakRule === 'highest_primary_criterion') {
      return b.primaryAvg - a.primaryAvg;
    }
    return a.displayName.localeCompare(b.displayName);
  });

  const ranked: RankedEntry[] = [];
  for (let i = 0; i < rawRows.length; i++) {
    const curr = rawRows[i];
    const prev = ranked[i - 1];
    const isSameScore = prev && prev.averageScore === curr.averageScore;
    const tie = Boolean(isSameScore && event.tieBreakRule !== 'highest_primary_criterion');
    const rank = tie && prev ? prev.rank : i + 1;
    if (tie && prev) prev.isTie = true;
    ranked.push({
      rank,
      registrationId: curr.registrationId,
      referenceId: curr.referenceId,
      displayName: curr.displayName,
      averageScore: curr.averageScore,
      maxPossibleScore: curr.maxPossibleScore,
      judgeCount: curr.judgeCount,
      isTie: tie,
    });
  }

  return ranked;
}

import type { EventItem, EventRound, JudgeScore, Registration } from '../types/christmas';

export function calculateLeaderboard(
  event: EventItem,
  registrations: Registration[],
  scores: JudgeScore[],
  round: EventRound = event.activeRound
) {
  // 1. Filter participants: if Finals on a Prelims event, only include qualified participants
  const eligible = registrations.filter((reg) => {
    if (reg.eventId !== event.id) return false;
    if (event.hasPrelims && round === 'finals') {
      return reg.qualifiedForFinals === true;
    }
    return true;
  });

  // 2. Compute dynamic average across ANY number of judges (1, 3, 5, etc.)
  return eligible
    .map((reg) => {
      const regScores = scores.filter(
        (s) => s.eventId === event.id && s.registrationId === reg.id && s.round === round
      );
      const judgeCount = regScores.length;
      const sum = regScores.reduce((acc, s) => acc + s.totalScore, 0);
      const averageScore = judgeCount > 0 ? Number((sum / judgeCount).toFixed(2)) : 0;

      return {
        registration: reg,
        judgeCount,
        averageScore,
        scores: regScores,
      };
    })
    .sort((a, b) => b.averageScore - a.averageScore);
}