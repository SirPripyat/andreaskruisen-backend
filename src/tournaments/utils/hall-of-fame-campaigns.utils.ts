import {
  EditionAttackDefense,
  EditionTeamGoals,
  GroupCampaign,
  HallOfFameCampaigns,
  HallOfFameEdition,
  OwnerRecord,
  TeamOwner,
} from '../types';
import {
  collectTeamsById,
  computePhaseStandings,
  isPlayedMatch,
  scoreOf,
  sortEditionsChronologically,
  toHallOfFameTeam,
} from './hall-of-fame-editions.utils';

const POINTS_PER_WIN = 3;
const POINTS_PER_DRAW = 1;

const roundTo2 = (value: number): number => Math.round(value * 100) / 100;

// Toda linha de classificação de toda fase GROUP (grupos ou fase de liga)
// de todas as edições.
const collectGroupCampaigns = (
  editions: HallOfFameEdition[],
  ownerByTeamId: Map<string, TeamOwner>,
): GroupCampaign[] => {
  const teamById = collectTeamsById(editions);

  return sortEditionsChronologically(editions)
    .reverse()
    .flatMap((edition) =>
      edition.phases
        .filter((phase) => phase.type === 'GROUP')
        .flatMap((phase) => Object.values(computePhaseStandings(phase)).flat())
        .flatMap(
          ({ teamName, teamCrestUrl, last5, ...standing }): GroupCampaign[] => {
            const team = teamById.get(standing.teamId);
            if (!team) return [];
            return [
              {
                ...toHallOfFameTeam(team, ownerByTeamId),
                tournament: edition.tournament,
                standing,
              },
            ];
          },
        ),
    );
};

type GoalTotals = { matches: number; goalsFor: number; goalsAgainst: number };

const accumulateTeamGoals = (
  edition: HallOfFameEdition,
): Map<string, GoalTotals> => {
  const totals = new Map<string, GoalTotals>();
  const add = (teamId: string, goalsFor: number, goalsAgainst: number) => {
    const entry = totals.get(teamId) ?? {
      matches: 0,
      goalsFor: 0,
      goalsAgainst: 0,
    };
    entry.matches++;
    entry.goalsFor += goalsFor;
    entry.goalsAgainst += goalsAgainst;
    totals.set(teamId, entry);
  };

  for (const phase of edition.phases)
    for (const match of phase.matches.filter(isPlayedMatch)) {
      const { homeGoals, awayGoals } = scoreOf(match);
      add(match.homeTeam.id, homeGoals, awayGoals);
      add(match.awayTeam.id, awayGoals, homeGoals);
    }

  return totals;
};

// Melhor ataque/defesa por média por partida, só entre times que jogaram
// pelo menos metade dos jogos de quem mais jogou na edição — senão quem
// caiu na 1ª rodada do mata-mata (1 jogo) distorceria a média.
export const buildAttackDefenseByEdition = (
  editions: HallOfFameEdition[],
  ownerByTeamId: Map<string, TeamOwner>,
): EditionAttackDefense[] => {
  const teamById = collectTeamsById(editions);

  return sortEditionsChronologically(editions)
    .reverse()
    .map((edition) => {
      const totals = [...accumulateTeamGoals(edition).entries()];
      const maxMatches = Math.max(
        0,
        ...totals.map(([, entry]) => entry.matches),
      );
      const minMatches = Math.ceil(maxMatches / 2);

      const eligible = totals.flatMap(([teamId, entry]) => {
        const team = teamById.get(teamId);
        if (!team || entry.matches < minMatches) return [];
        return [{ ...toHallOfFameTeam(team, ownerByTeamId), ...entry }];
      });

      const toAttack = (
        entry: (typeof eligible)[number],
      ): EditionTeamGoals => ({
        ...entry,
        average: roundTo2(entry.goalsFor / entry.matches),
      });
      const toDefense = (
        entry: (typeof eligible)[number],
      ): EditionTeamGoals => ({
        ...entry,
        average: roundTo2(entry.goalsAgainst / entry.matches),
      });

      const attacks = eligible
        .map(toAttack)
        .sort((a, b) => b.average - a.average || b.goalsFor - a.goalsFor);
      const defenses = eligible
        .map(toDefense)
        .sort((a, b) => a.average - b.average || b.matches - a.matches);

      return {
        tournament: edition.tournament,
        bestAttack: attacks[0] ?? null,
        bestDefense: defenses[0] ?? null,
      };
    });
};

// V/E/D do dono somados em todas as partidas de todas as edições do
// formato. Mata-mata decidido nos pênaltis conta como empate (o placar do
// jogo empatou). Time de CPU não entra.
export const buildOwnerRecords = (
  editions: HallOfFameEdition[],
  ownerByTeamId: Map<string, TeamOwner>,
): OwnerRecord[] => {
  const byOwnerId = new Map<
    string,
    Omit<
      OwnerRecord,
      'editions' | 'goalDifference' | 'points' | 'winPercentage'
    > & {
      tournamentIds: Set<string>;
    }
  >();

  for (const edition of editions)
    for (const phase of edition.phases)
      for (const match of phase.matches.filter(isPlayedMatch)) {
        const { homeGoals, awayGoals } = scoreOf(match);
        const sides = [
          {
            teamId: match.homeTeam.id,
            goalsFor: homeGoals,
            goalsAgainst: awayGoals,
          },
          {
            teamId: match.awayTeam.id,
            goalsFor: awayGoals,
            goalsAgainst: homeGoals,
          },
        ];

        for (const side of sides) {
          const owner = ownerByTeamId.get(side.teamId);
          if (!owner) continue;

          const entry = byOwnerId.get(owner.id) ?? {
            owner,
            played: 0,
            wins: 0,
            draws: 0,
            losses: 0,
            goalsFor: 0,
            goalsAgainst: 0,
            tournamentIds: new Set<string>(),
          };
          entry.played++;
          entry.goalsFor += side.goalsFor;
          entry.goalsAgainst += side.goalsAgainst;
          if (side.goalsFor > side.goalsAgainst) entry.wins++;
          else if (side.goalsFor < side.goalsAgainst) entry.losses++;
          else entry.draws++;
          entry.tournamentIds.add(edition.tournament.id);
          byOwnerId.set(owner.id, entry);
        }
      }

  return [...byOwnerId.values()]
    .map(({ tournamentIds, ...entry }): OwnerRecord => {
      const points =
        entry.wins * POINTS_PER_WIN + entry.draws * POINTS_PER_DRAW;
      return {
        ...entry,
        editions: tournamentIds.size,
        goalDifference: entry.goalsFor - entry.goalsAgainst,
        points,
        winPercentage:
          entry.played > 0
            ? Math.round((points / (entry.played * POINTS_PER_WIN)) * 1000) / 10
            : 0,
      };
    })
    .sort(
      (a, b) =>
        b.winPercentage - a.winPercentage ||
        b.points - a.points ||
        a.owner.name.localeCompare(b.owner.name),
    );
};

export const buildHallOfFameCampaigns = (
  editions: HallOfFameEdition[],
  ownerByTeamId: Map<string, TeamOwner>,
  limit: number,
): HallOfFameCampaigns => {
  const campaigns = collectGroupCampaigns(editions, ownerByTeamId);

  return {
    bestGroupCampaignsByPoints: [...campaigns]
      .sort(
        (a, b) =>
          b.standing.points - a.standing.points ||
          b.standing.goalDifference - a.standing.goalDifference ||
          b.standing.goalsFor - a.standing.goalsFor,
      )
      .slice(0, limit),
    bestGroupCampaignsByGoalDifference: [...campaigns]
      .sort(
        (a, b) =>
          b.standing.goalDifference - a.standing.goalDifference ||
          b.standing.points - a.standing.points ||
          b.standing.goalsFor - a.standing.goalsFor,
      )
      .slice(0, limit),
    attackDefenseByEdition: buildAttackDefenseByEdition(
      editions,
      ownerByTeamId,
    ),
    ownerRecords: buildOwnerRecords(editions, ownerByTeamId),
  };
};
