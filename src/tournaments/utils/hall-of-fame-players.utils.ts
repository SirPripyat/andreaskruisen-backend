import { TournamentFormat } from '../../../generated/prisma/client';
import {
  DecisiveScorer,
  GoalContribution,
  GoldenBoot,
  HallOfFameEdition,
  HallOfFameGoal,
  HatTrick,
  MatchPlayerOption,
  TeamOwner,
  TeamSummary,
} from '../types';
import {
  isPlayedMatch,
  PlayedMatch,
  resolveEditionPodium,
  sortEditionsChronologically,
  toHallOfFameMatchSummary,
} from './hall-of-fame-editions.utils';

const HAT_TRICK_MIN_GOALS = 3;

export type HallOfFamePlayerLookup = {
  playerById: Map<string, MatchPlayerOption>;
  teamById: Map<string, TeamSummary>;
};

// Contador por chave que também lembra em qual time cada ocorrência
// aconteceu (Goal.teamId, snapshot da época) — o time exibido é o que mais
// apareceu, mesmo critério de aggregateGoalLeaderRows.
type TeamTally = { count: number; teamCounts: Map<string, number> };

const tally = (map: Map<string, TeamTally>, key: string, teamId: string) => {
  const entry = map.get(key) ?? { count: 0, teamCounts: new Map() };
  entry.count++;
  entry.teamCounts.set(teamId, (entry.teamCounts.get(teamId) ?? 0) + 1);
  map.set(key, entry);
};

const mostFrequentTeamId = (teamCounts: Map<string, number>): string =>
  [...teamCounts.entries()].sort((a, b) => b[1] - a[1])[0][0];

const allGoals = (editions: HallOfFameEdition[]): HallOfFameGoal[] =>
  editions.flatMap((edition) =>
    edition.phases.flatMap((phase) =>
      phase.matches.filter(isPlayedMatch).flatMap((match) => match.goals),
    ),
  );

// G+A: gols e assistências somados entre todas as edições.
export const buildGoalContributions = (
  editions: HallOfFameEdition[],
  { playerById, teamById }: HallOfFamePlayerLookup,
  limit: number,
): GoalContribution[] => {
  const goals = new Map<string, TeamTally>();
  const assists = new Map<string, TeamTally>();
  const teamCountsByPlayer = new Map<string, Map<string, number>>();
  const countTeam = (playerId: string, teamId: string) => {
    const teamCounts = teamCountsByPlayer.get(playerId) ?? new Map();
    teamCounts.set(teamId, (teamCounts.get(teamId) ?? 0) + 1);
    teamCountsByPlayer.set(playerId, teamCounts);
  };

  for (const goal of allGoals(editions)) {
    tally(goals, goal.scorerId, goal.teamId);
    countTeam(goal.scorerId, goal.teamId);
    if (!goal.assistId) continue;
    tally(assists, goal.assistId, goal.teamId);
    countTeam(goal.assistId, goal.teamId);
  }

  return [...teamCountsByPlayer.entries()]
    .flatMap(([playerId, teamCounts]): GoalContribution[] => {
      const player = playerById.get(playerId);
      const team = teamById.get(mostFrequentTeamId(teamCounts));
      if (!player || !team) return [];

      const goalCount = goals.get(playerId)?.count ?? 0;
      const assistCount = assists.get(playerId)?.count ?? 0;
      return [
        {
          player,
          team,
          goals: goalCount,
          assists: assistCount,
          total: goalCount + assistCount,
        },
      ];
    })
    .sort(
      (a, b) =>
        b.total - a.total ||
        b.goals - a.goals ||
        a.player.name.localeCompare(b.player.name),
    )
    .slice(0, limit);
};

const countGoalsByScorer = (
  match: PlayedMatch,
): Map<string, { teamId: string; goals: number }> => {
  const byScorer = new Map<string, { teamId: string; goals: number }>();
  for (const goal of match.goals) {
    const entry = byScorer.get(goal.scorerId) ?? {
      teamId: goal.teamId,
      goals: 0,
    };
    entry.goals++;
    byScorer.set(goal.scorerId, entry);
  }
  return byScorer;
};

// 3+ gols do mesmo jogador numa partida. Mais gols primeiro; empate = mais
// recente primeiro.
export const findHatTricks = (
  editions: HallOfFameEdition[],
  { playerById, teamById }: HallOfFamePlayerLookup,
  ownerByTeamId: Map<string, TeamOwner>,
): HatTrick[] => {
  const hatTricks: HatTrick[] = [];

  for (const edition of sortEditionsChronologically(editions).reverse())
    for (const phase of edition.phases)
      for (const match of phase.matches.filter(isPlayedMatch))
        for (const [scorerId, { teamId, goals }] of countGoalsByScorer(match)) {
          const player = playerById.get(scorerId);
          const team = teamById.get(teamId);
          if (goals < HAT_TRICK_MIN_GOALS || !player || !team) continue;

          hatTricks.push({
            player,
            team,
            goals,
            match: toHallOfFameMatchSummary(
              match,
              edition.tournament,
              phase.name,
              ownerByTeamId,
            ),
          });
        }

  return hatTricks.sort((a, b) => b.goals - a.goals);
};

// Chuteira de ouro de cada edição (mais recente primeiro). Empate na
// artilharia = todos os empatados aparecem.
export const buildGoldenBoots = (
  editions: HallOfFameEdition[],
  { playerById, teamById }: HallOfFamePlayerLookup,
): GoldenBoot[] =>
  sortEditionsChronologically(editions)
    .reverse()
    .map((edition) => {
      const goals = new Map<string, TeamTally>();
      for (const goal of allGoals([edition]))
        tally(goals, goal.scorerId, goal.teamId);

      const top = Math.max(
        0,
        ...[...goals.values()].map((entry) => entry.count),
      );

      const leaders = [...goals.entries()]
        .filter(([, entry]) => top > 0 && entry.count === top)
        .flatMap(([playerId, entry]) => {
          const player = playerById.get(playerId);
          const team = teamById.get(mostFrequentTeamId(entry.teamCounts));
          return player && team ? [{ player, team, goals: entry.count }] : [];
        })
        .sort((a, b) => a.player.name.localeCompare(b.player.name));

      return { tournament: edition.tournament, leaders };
    });

// Gols no mata-mata (todas as fases KNOCKOUT) e, dentro deles, em finais.
// LEAGUE nunca tem mata-mata, então sai vazio.
export const buildDecisiveScorers = (
  editions: HallOfFameEdition[],
  format: TournamentFormat,
  { playerById, teamById }: HallOfFamePlayerLookup,
  limit: number,
): DecisiveScorer[] => {
  const knockoutGoals = new Map<string, TeamTally>();
  const finalGoals = new Map<string, number>();

  for (const edition of editions) {
    const finalMatchId = resolveEditionPodium(edition, format).finalMatch?.id;

    for (const phase of edition.phases) {
      if (phase.type !== 'KNOCKOUT') continue;

      for (const match of phase.matches.filter(isPlayedMatch))
        for (const goal of match.goals) {
          tally(knockoutGoals, goal.scorerId, goal.teamId);
          if (match.id === finalMatchId)
            finalGoals.set(
              goal.scorerId,
              (finalGoals.get(goal.scorerId) ?? 0) + 1,
            );
        }
    }
  }

  return [...knockoutGoals.entries()]
    .flatMap(([playerId, entry]): DecisiveScorer[] => {
      const player = playerById.get(playerId);
      const team = teamById.get(mostFrequentTeamId(entry.teamCounts));
      if (!player || !team) return [];
      return [
        {
          player,
          team,
          knockoutGoals: entry.count,
          finalGoals: finalGoals.get(playerId) ?? 0,
        },
      ];
    })
    .sort(
      (a, b) =>
        b.knockoutGoals - a.knockoutGoals ||
        b.finalGoals - a.finalGoals ||
        a.player.name.localeCompare(b.player.name),
    )
    .slice(0, limit);
};

// Todo jogador que marcou ou assistiu em alguma edição — o use case
// resolve esses ids pro MatchPlayerOption exibido.
export const collectPlayerIds = (editions: HallOfFameEdition[]): string[] => [
  ...new Set(
    allGoals(editions).flatMap((goal) =>
      goal.assistId ? [goal.scorerId, goal.assistId] : [goal.scorerId],
    ),
  ),
];
