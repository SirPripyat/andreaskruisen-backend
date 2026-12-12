import {
  MatchWithTeams,
  PhaseWithByes,
  TournamentPhaseOverview,
} from '../types';

// phases chega ordenado por order asc (ver findPhasesWithByes).
export const toPhaseOverview = (
  phasesWithByes: PhaseWithByes[],
): TournamentPhaseOverview => {
  const phases = phasesWithByes.map(({ byeTeamIds: _, ...phase }) => phase);
  const firstKnockout = phasesWithByes.find(
    (phase) => phase.type === 'KNOCKOUT',
  );

  return {
    currentPhase: phases.at(-1) ?? null,
    phases,
    byeTeamIds: firstKnockout?.byeTeamIds ?? [],
  };
};

// currentRound = maior round entre as partidas disputadas (0 se nenhuma);
// totalRounds = maior round entre todas. null nas duas quando a fase não
// tem rodada (mata-mata).
export const computeRoundProgress = (
  matches: Pick<MatchWithTeams, 'round' | 'playedAt'>[],
): { currentRound: number | null; totalRounds: number | null } => {
  const rounds = matches.flatMap((match) =>
    match.round === null ? [] : [match.round],
  );
  if (rounds.length === 0) return { currentRound: null, totalRounds: null };

  const playedRounds = matches.flatMap((match) =>
    match.round !== null && match.playedAt !== null ? [match.round] : [],
  );

  return {
    currentRound: Math.max(0, ...playedRounds),
    totalRounds: Math.max(...rounds),
  };
};
