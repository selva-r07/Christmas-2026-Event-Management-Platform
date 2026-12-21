import type {
  EventItem,
  EventRecord,
  EventRound,
  JudgeEvaluation,
  JudgeScore,
  ParticipantRegistration,
  RankedEntry,
  Registration,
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

      const judgeCount = regEvals.length;
      // If only 1 judge submitted, use their mark directly without computing an average
      const finalScore =
        judgeCount === 1
          ? Math.round(regEvals[0].totalScore * 100) / 100
          : Math.round(
              (regEvals.reduce((acc, e) => acc + e.totalScore, 0) / judgeCount) * 100
            ) / 100;

      const maxPossible = regEvals[0].maxPossibleScore;
      const primaryCritId = event.criteria[0]?.id;
      const primaryAvg = primaryCritId
        ? judgeCount === 1
          ? regEvals[0].scores[primaryCritId] ?? 0
          : regEvals.reduce((acc, e) => acc + (e.scores[primaryCritId] ?? 0), 0) / judgeCount
        : 0;

      return {
        registrationId: reg.id,
        referenceId: reg.referenceId,
        displayName:
          reg.participationType === 'team' && reg.teamName
            ? reg.teamName
            : reg.participantName,
        averageScore: finalScore,
        maxPossibleScore: maxPossible,
        judgeCount,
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
  for (let i = 0; i < rawRows.length; i += 1) {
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

export function calculateLeaderboard(
  event: EventItem,
  registrations: Registration[],
  scores: JudgeScore[],
  round: EventRound = event.activeRound
) {
  const eligible = registrations.filter((reg) => {
    if (reg.eventId !== event.id) return false;
    if (event.hasPrelims && round === 'finals') {
      return reg.qualifiedForFinals === true;
    }
    return true;
  });

  return eligible
    .map((reg) => {
      const regScores = scores.filter(
        (s) => s.eventId === event.id && s.registrationId === reg.id && s.round === round
      );
      const judgeCount = regScores.length;
      const averageScore =
        judgeCount === 0
          ? 0
          : judgeCount === 1
          ? Number(regScores[0].totalScore.toFixed(2))
          : Number(
              (regScores.reduce((acc, s) => acc + s.totalScore, 0) / judgeCount).toFixed(2)
            );

      return {
        registration: reg,
        judgeCount,
        averageScore,
        scores: regScores,
      };
    })
    .sort((a, b) => b.averageScore - a.averageScore);
}