import { TournamentFormat } from '../../../generated/prisma/client';
import {
  EditionPodium,
  HallOfFameChampionEdition,
  HallOfFameEdition,
  HallOfFameMatch,
  HallOfFameMatchSummary,
  HallOfFamePhase,
  HallOfFameTeam,
  HallOfFameTitles,
  HallOfFameTournament,
  OwnerTitleRanking,
  TeamOwner,
  TeamSummary,
  TeamTitleRanking,
  TitleCount,
  TitleStreak,
} from '../types';
import { computeGroupStandings, GroupStanding } from './group-standings.utils';
import { computeMatchScore } from './match-score.utils';
import {
  determineChampionTeamId,
  determineRunnerUpTeamId,
} from './tournament-champion.utils';

export type PlayedMatch = HallOfFameMatch & {
  playedAt: Date;
  awayTeam: TeamSummary;
};

// Bye (sem adversário) e partida sem resultado não entram em nenhuma
// estatística do hall da fama.
export const isPlayedMatch = (match: HallOfFameMatch): match is PlayedMatch =>
  match.playedAt !== null && match.awayTeam !== null;

export const scoreOf = (
  match: PlayedMatch,
): { homeGoals: number; awayGoals: number } =>
  computeMatchScore(
    match.homeTeam.id,
    match.awayTeam.id,
    match.goalScorerTeamIds,
  );

// Mais antiga primeiro — a ordem em que as edições aconteceram.
export const sortEditionsChronologically = (
  editions: HallOfFameEdition[],
): HallOfFameEdition[] =>
  [...editions].sort(
    (a, b) =>
      a.tournament.finishedAt.getTime() - b.tournament.finishedAt.getTime(),
  );

export const toHallOfFameTeam = (
  team: TeamSummary,
  ownerByTeamId: Map<string, TeamOwner>,
): HallOfFameTeam => ({ team, owner: ownerByTeamId.get(team.id) ?? null });

export const toHallOfFameMatchSummary = (
  match: PlayedMatch,
  tournament: HallOfFameTournament,
  phaseName: string,
  ownerByTeamId: Map<string, TeamOwner>,
): HallOfFameMatchSummary => ({
  matchId: match.id,
  tournament,
  phaseName,
  home: toHallOfFameTeam(match.homeTeam, ownerByTeamId),
  away: toHallOfFameTeam(match.awayTeam, ownerByTeamId),
  ...scoreOf(match),
  penalties: match.penalties,
});

// Classificação de cada grupo de uma fase GROUP, só com as partidas
// jogadas — mesmo cálculo de BuildGroupStandingsUseCase, sem ir ao banco
// (os times já vêm nas próprias partidas).
export const computePhaseStandings = (
  phase: HallOfFamePhase,
): Record<string, GroupStanding[]> => {
  const matchesByGroup = new Map<string, PlayedMatch[]>();
  for (const match of phase.matches.filter(isPlayedMatch)) {
    const label = match.groupLabel ?? '';
    matchesByGroup.set(label, [...(matchesByGroup.get(label) ?? []), match]);
  }

  const standingsByGroup: Record<string, GroupStanding[]> = {};
  for (const [label, matches] of matchesByGroup) {
    const teamById = new Map(
      matches
        .flatMap((match) => [match.homeTeam, match.awayTeam])
        .map((team) => [team.id, team]),
    );

    standingsByGroup[label] = computeGroupStandings(
      [...teamById.values()],
      matches.map((match) => ({
        homeTeamId: match.homeTeam.id,
        awayTeamId: match.awayTeam.id,
        result: scoreOf(match),
      })),
    );
  }

  return standingsByGroup;
};

const EMPTY_PODIUM: EditionPodium = {
  championTeamId: null,
  runnerUpTeamId: null,
  semifinalTeamIds: [],
  finalMatch: null,
};

// Semifinalistas = quem jogou a fase de mata-mata imediatamente anterior à
// final e não chegou nela. Só existe quando a última fase é a final (1
// partida) e a anterior também é mata-mata.
const resolveSemifinalTeamIds = (
  phases: HallOfFamePhase[],
  finalPhase: HallOfFamePhase,
  finalTeamIds: string[],
): string[] => {
  const semifinalPhase = phases.find(
    (phase) =>
      phase.order === finalPhase.order - 1 && phase.type === 'KNOCKOUT',
  );
  if (!semifinalPhase) return [];

  return semifinalPhase.matches
    .filter(isPlayedMatch)
    .flatMap((match) => [match.homeTeam.id, match.awayTeam.id])
    .filter((teamId) => !finalTeamIds.includes(teamId));
};

export const resolveEditionPodium = (
  edition: HallOfFameEdition,
  format: TournamentFormat,
): EditionPodium => {
  const phases = [...edition.phases].sort((a, b) => a.order - b.order);
  const lastPhase = phases.at(-1);
  if (!lastPhase) return EMPTY_PODIUM;

  const isLatestPhaseFullyPlayed = lastPhase.matches.every(
    (match) => match.playedAt !== null,
  );

  if (lastPhase.type === 'KNOCKOUT') {
    const input = {
      format,
      isLatestPhaseFullyPlayed,
      latestPhaseType: 'KNOCKOUT' as const,
      knockoutMatches: lastPhase.matches.map((match) => ({
        homeTeamId: match.homeTeam.id,
        awayTeamId: match.awayTeam?.id ?? null,
        goalScorerTeamIds: match.goalScorerTeamIds,
        penaltyWinnerTeamId: match.penalties?.winnerTeamId ?? null,
      })),
    };
    const finalMatch =
      lastPhase.matches.length === 1 ? lastPhase.matches[0] : null;
    const finalTeamIds = finalMatch
      ? [finalMatch.homeTeam.id, finalMatch.awayTeam?.id ?? '']
      : [];

    return {
      championTeamId: determineChampionTeamId(input),
      runnerUpTeamId: determineRunnerUpTeamId(input),
      semifinalTeamIds: finalMatch
        ? resolveSemifinalTeamIds(phases, lastPhase, finalTeamIds)
        : [],
      finalMatch,
    };
  }

  const input = {
    format,
    isLatestPhaseFullyPlayed,
    latestPhaseType: 'GROUP' as const,
    standingsByGroup: computePhaseStandings(lastPhase),
  };

  return {
    ...EMPTY_PODIUM,
    championTeamId: determineChampionTeamId(input),
    runnerUpTeamId: determineRunnerUpTeamId(input),
  };
};

// Todos os times que aparecem em alguma partida das edições — fonte do
// TeamSummary exibido, sem precisar ir ao banco.
export const collectTeamsById = (
  editions: HallOfFameEdition[],
): Map<string, TeamSummary> => {
  const teamById = new Map<string, TeamSummary>();

  for (const edition of editions)
    for (const phase of edition.phases)
      for (const match of phase.matches) {
        teamById.set(match.homeTeam.id, match.homeTeam);
        if (match.awayTeam) teamById.set(match.awayTeam.id, match.awayTeam);
      }

  return teamById;
};

const findPhaseName = (edition: HallOfFameEdition, matchId: string): string =>
  edition.phases.find((phase) =>
    phase.matches.some((match) => match.id === matchId),
  )?.name ?? '';

// Mais recente primeiro.
export const buildChampionGallery = (
  editions: HallOfFameEdition[],
  format: TournamentFormat,
  ownerByTeamId: Map<string, TeamOwner>,
): HallOfFameChampionEdition[] => {
  const teamById = collectTeamsById(editions);
  const toTeam = (teamId: string | null): HallOfFameTeam | null => {
    const team = teamId ? teamById.get(teamId) : undefined;
    return team ? toHallOfFameTeam(team, ownerByTeamId) : null;
  };

  return sortEditionsChronologically(editions)
    .reverse()
    .map((edition) => {
      const podium = resolveEditionPodium(edition, format);
      const finalMatch =
        podium.finalMatch && isPlayedMatch(podium.finalMatch)
          ? podium.finalMatch
          : null;

      return {
        tournament: edition.tournament,
        champion: toTeam(podium.championTeamId),
        runnerUp: toTeam(podium.runnerUpTeamId),
        final: finalMatch
          ? toHallOfFameMatchSummary(
              finalMatch,
              edition.tournament,
              findPhaseName(edition, finalMatch.id),
              ownerByTeamId,
            )
          : null,
      };
    });
};

const compareTitleCounts = (a: TitleCount, b: TitleCount): number =>
  b.titles - a.titles ||
  b.runnerUps - a.runnerUps ||
  b.semifinals - a.semifinals;

const emptyTitleCount = (): TitleCount => ({
  titles: 0,
  runnerUps: 0,
  semifinals: 0,
});

// Sequências de títulos consecutivos do mesmo time (bicampeão, tri...), em
// ordem cronológica das edições. Edição sem campeão quebra a sequência.
// Maior sequência primeiro; empate = a mais recente primeiro.
export const buildTitleStreaks = (
  editions: HallOfFameEdition[],
  format: TournamentFormat,
  ownerByTeamId: Map<string, TeamOwner>,
): TitleStreak[] => {
  const teamById = collectTeamsById(editions);
  const runs: { teamId: string; tournaments: HallOfFameTournament[] }[] = [];
  let current: (typeof runs)[number] | null = null;

  for (const edition of sortEditionsChronologically(editions)) {
    const { championTeamId } = resolveEditionPodium(edition, format);

    if (championTeamId && current?.teamId === championTeamId) {
      current.tournaments.push(edition.tournament);
      continue;
    }

    current = championTeamId
      ? { teamId: championTeamId, tournaments: [edition.tournament] }
      : null;
    if (current) runs.push(current);
  }

  return runs
    .filter((run) => run.tournaments.length >= 2)
    .reverse()
    .sort((a, b) => b.tournaments.length - a.tournaments.length)
    .flatMap((run) => {
      const team = teamById.get(run.teamId);
      if (!team) return [];
      return [
        {
          ...toHallOfFameTeam(team, ownerByTeamId),
          length: run.tournaments.length,
          tournaments: run.tournaments,
        },
      ];
    });
};

export const buildTitleRankings = (
  editions: HallOfFameEdition[],
  format: TournamentFormat,
  ownerByTeamId: Map<string, TeamOwner>,
): HallOfFameTitles => {
  const teamById = collectTeamsById(editions);
  const countByTeamId = new Map<string, TitleCount>();
  const countFor = (teamId: string): TitleCount => {
    const count = countByTeamId.get(teamId) ?? emptyTitleCount();
    countByTeamId.set(teamId, count);
    return count;
  };

  for (const edition of editions) {
    const podium = resolveEditionPodium(edition, format);
    if (podium.championTeamId) countFor(podium.championTeamId).titles++;
    if (podium.runnerUpTeamId) countFor(podium.runnerUpTeamId).runnerUps++;
    for (const teamId of podium.semifinalTeamIds) countFor(teamId).semifinals++;
  }

  const byTeam: TeamTitleRanking[] = [...countByTeamId.entries()]
    .flatMap(([teamId, count]) => {
      const team = teamById.get(teamId);
      return team
        ? [{ ...toHallOfFameTeam(team, ownerByTeamId), ...count }]
        : [];
    })
    .sort(
      (a, b) =>
        compareTitleCounts(a, b) || a.team.name.localeCompare(b.team.name),
    );

  const byOwnerId = new Map<string, OwnerTitleRanking>();
  for (const entry of byTeam) {
    if (!entry.owner) continue;
    const existing = byOwnerId.get(entry.owner.id) ?? {
      owner: entry.owner,
      ...emptyTitleCount(),
    };
    existing.titles += entry.titles;
    existing.runnerUps += entry.runnerUps;
    existing.semifinals += entry.semifinals;
    byOwnerId.set(entry.owner.id, existing);
  }

  const byOwner = [...byOwnerId.values()].sort(
    (a, b) =>
      compareTitleCounts(a, b) || a.owner.name.localeCompare(b.owner.name),
  );

  return {
    byOwner,
    byTeam,
    streaks: buildTitleStreaks(editions, format, ownerByTeamId),
  };
};
