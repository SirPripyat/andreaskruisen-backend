import {
  HallOfFameEdition,
  HallOfFameMatchSummary,
  HallOfFameRecords,
  PenaltyKing,
  TeamOwner,
} from '../types';
import {
  isPlayedMatch,
  sortEditionsChronologically,
  toHallOfFameMatchSummary,
} from './hall-of-fame-editions.utils';

const marginOf = (match: HallOfFameMatchSummary): number =>
  Math.abs(match.homeGoals - match.awayGoals);

const totalOf = (match: HallOfFameMatchSummary): number =>
  match.homeGoals + match.awayGoals;

// Mais recente primeiro: em empate, o sort estável mantém o recorde mais
// recente na frente.
const collectMatchSummaries = (
  editions: HallOfFameEdition[],
  ownerByTeamId: Map<string, TeamOwner>,
): HallOfFameMatchSummary[] =>
  sortEditionsChronologically(editions)
    .reverse()
    .flatMap((edition) =>
      [...edition.phases]
        .sort((a, b) => b.order - a.order)
        .flatMap((phase) =>
          phase.matches
            .filter(isPlayedMatch)
            .map((match) =>
              toHallOfFameMatchSummary(
                match,
                edition.tournament,
                phase.name,
                ownerByTeamId,
              ),
            ),
        ),
    );

// Dono com mais disputas de pênalti vencidas. Time de CPU não entra.
export const buildPenaltyKings = (
  matches: HallOfFameMatchSummary[],
): PenaltyKing[] => {
  const byOwnerId = new Map<string, PenaltyKing>();

  for (const match of matches) {
    if (!match.penalties) continue;

    for (const side of [match.home, match.away]) {
      if (!side.owner) continue;
      const entry = byOwnerId.get(side.owner.id) ?? {
        owner: side.owner,
        shootoutsWon: 0,
        shootoutsPlayed: 0,
      };
      entry.shootoutsPlayed++;
      if (match.penalties.winnerTeamId === side.team.id) entry.shootoutsWon++;
      byOwnerId.set(side.owner.id, entry);
    }
  }

  return [...byOwnerId.values()].sort(
    (a, b) =>
      b.shootoutsWon - a.shootoutsWon ||
      a.shootoutsPlayed - b.shootoutsPlayed ||
      a.owner.name.localeCompare(b.owner.name),
  );
};

export const buildHallOfFameRecords = (
  editions: HallOfFameEdition[],
  ownerByTeamId: Map<string, TeamOwner>,
  limit: number,
): HallOfFameRecords => {
  const matches = collectMatchSummaries(editions, ownerByTeamId);

  return {
    biggestWins: matches
      .filter((match) => marginOf(match) > 0)
      .sort((a, b) => marginOf(b) - marginOf(a) || totalOf(b) - totalOf(a))
      .slice(0, limit),
    highestScoringMatches: matches
      .filter((match) => totalOf(match) > 0)
      .sort((a, b) => totalOf(b) - totalOf(a) || marginOf(b) - marginOf(a))
      .slice(0, limit),
    penaltyKings: buildPenaltyKings(matches),
  };
};
