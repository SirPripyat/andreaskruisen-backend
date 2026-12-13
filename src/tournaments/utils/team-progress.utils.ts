import { MatchWithTeams, PhaseWithMatches, TeamSummary } from '../types';
import { computeGroupStandings } from './group-standings.utils';
import { computeMatchScore } from './match-score.utils';

// Até onde o time foi no torneio: a última fase em que ele tem partida, se
// passou dela (venceu o confronto do mata-mata ou teve bye) e, quando essa
// fase é de grupo/liga, a posição dele no grupo.
export type TeamProgress = {
  phaseOrder: number;
  advanced: boolean;
  groupPosition: number | null;
};

const resolveKnockoutWinnerTeamId = (match: MatchWithTeams): string | null => {
  if (!match.awayTeam) return match.homeTeam.id;
  if (!match.playedAt) return null;

  const { homeGoals, awayGoals } = computeMatchScore(
    match.homeTeam.id,
    match.awayTeam.id,
    match.goalScorerTeamIds,
  );

  if (homeGoals === awayGoals) return match.penalties?.winnerTeamId ?? null;
  return homeGoals > awayGoals ? match.homeTeam.id : match.awayTeam.id;
};

type PlayedPair = MatchWithTeams & { awayTeam: TeamSummary };

const isNotBye = (match: MatchWithTeams): match is PlayedPair =>
  match.awayTeam !== null;

const buildGroupPositions = (
  matches: MatchWithTeams[],
): Map<string, number> => {
  const matchesByGroup = new Map<string, PlayedPair[]>();
  for (const match of matches.filter(isNotBye)) {
    const label = match.groupLabel ?? '';
    matchesByGroup.set(label, [...(matchesByGroup.get(label) ?? []), match]);
  }

  const positionByTeamId = new Map<string, number>();
  for (const groupMatches of matchesByGroup.values()) {
    const teamById = new Map(
      groupMatches
        .flatMap((match) => [match.homeTeam, match.awayTeam])
        .map((team) => [team.id, team]),
    );

    const standings = computeGroupStandings(
      [...teamById.values()],
      groupMatches.map((match) => ({
        homeTeamId: match.homeTeam.id,
        awayTeamId: match.awayTeam.id,
        result: match.playedAt
          ? computeMatchScore(
              match.homeTeam.id,
              match.awayTeam.id,
              match.goalScorerTeamIds,
            )
          : null,
      })),
    );

    for (const standing of standings)
      positionByTeamId.set(standing.teamId, standing.position);
  }

  return positionByTeamId;
};

// Fases processadas em ordem crescente: a fase mais avançada de cada time
// sobrescreve as anteriores.
export const buildTeamProgress = (
  phases: PhaseWithMatches[],
): Map<string, TeamProgress> => {
  const progressByTeamId = new Map<string, TeamProgress>();
  const sortedPhases = [...phases].sort((a, b) => a.order - b.order);

  for (const phase of sortedPhases) {
    if (phase.type === 'GROUP') {
      const positions = buildGroupPositions(phase.matches);
      for (const [teamId, groupPosition] of positions)
        progressByTeamId.set(teamId, {
          phaseOrder: phase.order,
          advanced: false,
          groupPosition,
        });
      continue;
    }

    for (const match of phase.matches) {
      const winnerTeamId = resolveKnockoutWinnerTeamId(match);
      const teamIds = match.awayTeam
        ? [match.homeTeam.id, match.awayTeam.id]
        : [match.homeTeam.id];

      for (const teamId of teamIds)
        progressByTeamId.set(teamId, {
          phaseOrder: phase.order,
          advanced: winnerTeamId === teamId,
          groupPosition: null,
        });
    }
  }

  return progressByTeamId;
};

// Negativo = a foi mais longe que b. Time sem progresso fica por último.
export const compareTeamProgress = (
  a: TeamProgress | undefined,
  b: TeamProgress | undefined,
): number => {
  if (!a || !b) return (a ? 0 : 1) - (b ? 0 : 1);
  if (a.phaseOrder !== b.phaseOrder) return b.phaseOrder - a.phaseOrder;
  if (a.advanced !== b.advanced) return a.advanced ? -1 : 1;
  return (
    (a.groupPosition ?? Number.MAX_SAFE_INTEGER) -
    (b.groupPosition ?? Number.MAX_SAFE_INTEGER)
  );
};
