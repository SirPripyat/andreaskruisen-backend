import {
  HeadToHeadMatch,
  HeadToHeadMatchRow,
  MatchHeadToHeadResponse,
} from '../types';
import { countGoalsByTeam } from './count-goals.utils';

export const HEAD_TO_HEAD_RECENT_LIMIT = 5;

const GROUP_STAGE_PHASE_NAME = 'Fase de grupos';

const toHeadToHeadMatch = (row: HeadToHeadMatchRow): HeadToHeadMatch => {
  const { homeGoals, awayGoals } = countGoalsByTeam(
    row.goalScorerTeamIds.map((teamId) => ({ teamId })),
    row.homeTeamId,
  );
  return {
    id: row.id,
    playedAt: row.playedAt,
    tournamentName: row.tournamentName,
    stageLabel:
      row.groupLabel && row.phaseName === GROUP_STAGE_PHASE_NAME
        ? `Grupo ${row.groupLabel}`
        : row.phaseName,
    homeTeamId: row.homeTeamId,
    awayTeamId: row.awayTeamId,
    homeGoals,
    awayGoals,
  };
};

// Retrospecto do ponto de vista de `homeTeamId` (o mandante da partida
// consultada), independente de quem foi mandante em cada jogo antigo.
// `rows` chega com os mais recentes primeiro.
export const buildHeadToHead = (
  rows: HeadToHeadMatchRow[],
  homeTeamId: string,
): MatchHeadToHeadResponse => {
  const matches = rows.map(toHeadToHeadMatch);
  const summary: MatchHeadToHeadResponse = {
    matchesCount: matches.length,
    homeWins: 0,
    draws: 0,
    awayWins: 0,
    homeGoals: 0,
    awayGoals: 0,
    biggestWin: null,
    recentMatches: matches.slice(0, HEAD_TO_HEAD_RECENT_LIMIT),
  };

  for (const match of matches) {
    const isHome = match.homeTeamId === homeTeamId;
    const goalsFor = isHome ? match.homeGoals : match.awayGoals;
    const goalsAgainst = isHome ? match.awayGoals : match.homeGoals;

    summary.homeGoals += goalsFor;
    summary.awayGoals += goalsAgainst;
    if (goalsFor > goalsAgainst) summary.homeWins++;
    else if (goalsFor < goalsAgainst) summary.awayWins++;
    else summary.draws++;

    const margin = Math.abs(goalsFor - goalsAgainst);
    const best = summary.biggestWin;
    if (margin === 0) continue;
    if (best && margin <= best.goalsFor - best.goalsAgainst) continue;

    summary.biggestWin = {
      teamId: goalsFor > goalsAgainst ? match.homeTeamId : match.awayTeamId,
      goalsFor: Math.max(goalsFor, goalsAgainst),
      goalsAgainst: Math.min(goalsFor, goalsAgainst),
    };
  }

  return summary;
};
