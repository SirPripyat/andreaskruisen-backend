import { GoalLeaderRow } from '../types';

// Critérios de desempate do ranking de artilheiros/assistências, sempre
// sobre o time exibido do jogador (não existe registro de presença do
// jogador em cada partida):
// 1. compareTeams — no torneio, o time que foi mais longe (ver
//    compareTeamProgress); no hall da fama, o time com mais títulos;
// 2. menos jogos disputados pelo time.
// O playerId no fim só garante que o corte do top N não mude entre
// requisições.
export type GoalLeaderTiebreak = {
  matchesByTeam: Map<string, number>;
  compareTeams: (teamIdA: string, teamIdB: string) => number;
};

export const rankGoalLeaderRows = (
  rows: GoalLeaderRow[],
  tiebreak: GoalLeaderTiebreak,
  limit?: number,
): GoalLeaderRow[] =>
  [...rows]
    .sort((a, b) => {
      if (a.count !== b.count) return b.count - a.count;

      const byTeam = tiebreak.compareTeams(a.teamId, b.teamId);
      if (byTeam !== 0) return byTeam;

      const matchesA = tiebreak.matchesByTeam.get(a.teamId) ?? 0;
      const matchesB = tiebreak.matchesByTeam.get(b.teamId) ?? 0;
      if (matchesA !== matchesB) return matchesA - matchesB;

      return a.playerId.localeCompare(b.playerId);
    })
    .slice(0, limit);
