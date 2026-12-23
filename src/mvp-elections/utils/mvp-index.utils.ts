import { PositionCode } from '../../../generated/prisma/client';
import {
  MvpIndexEntry,
  MvpIndexInput,
  MvpMatch,
  MvpRosterPlayer,
} from '../types';

// Pesos do índice do torneio (Craque do Campeonato).
export const MVP_INDEX_WEIGHTS = {
  goal: 3,
  assist: 2,
  knockoutContribution: 1,
  cleanSheet: 2,
  champion: 5,
  runnerUp: 3,
} as const;

export const MVP_INDEX_NOMINEES = 5;
export const MVP_MAX_NOMINEES_PER_CLUB = 2;

const CLEAN_SHEET_POSITIONS: PositionCode[] = ['GOL', 'ZAG'];

type Tally = {
  goals: number;
  assists: number;
  knockoutContributions: number;
  // Contribuições (gol/assistência) por time — decide o time de quem não
  // está mais no elenco de nenhum time do torneio.
  contributionsByTeam: Map<string, number>;
};

const emptyTally = (): Tally => ({
  goals: 0,
  assists: 0,
  knockoutContributions: 0,
  contributionsByTeam: new Map(),
});

const isPlayedMatch = (
  match: MvpMatch,
): match is MvpMatch & { awayTeamId: string; playedAt: Date } =>
  match.playedAt !== null && match.awayTeamId !== null;

const tallyContributions = (matches: MvpMatch[]): Map<string, Tally> => {
  const tallies = new Map<string, Tally>();
  const tallyOf = (playerId: string): Tally => {
    const existing = tallies.get(playerId);
    if (existing) return existing;
    const created = emptyTally();
    tallies.set(playerId, created);
    return created;
  };
  const credit = (tally: Tally, teamId: string, isKnockout: boolean) => {
    tally.contributionsByTeam.set(
      teamId,
      (tally.contributionsByTeam.get(teamId) ?? 0) + 1,
    );
    if (isKnockout) tally.knockoutContributions++;
  };

  for (const match of matches.filter(isPlayedMatch)) {
    const isKnockout = match.phaseType === 'KNOCKOUT';
    for (const goal of match.goals) {
      const scorer = tallyOf(goal.scorerId);
      scorer.goals++;
      credit(scorer, goal.teamId, isKnockout);

      if (!goal.assistId) continue;
      const assistant = tallyOf(goal.assistId);
      assistant.assists++;
      credit(assistant, goal.teamId, isKnockout);
    }
  }

  return tallies;
};

const countTeamMatches = (
  matches: MvpMatch[],
): { games: Map<string, number>; cleanSheets: Map<string, number> } => {
  const games = new Map<string, number>();
  const cleanSheets = new Map<string, number>();
  const bump = (map: Map<string, number>, teamId: string) =>
    map.set(teamId, (map.get(teamId) ?? 0) + 1);

  for (const match of matches.filter(isPlayedMatch)) {
    const conceded = (teamId: string) =>
      match.goals.filter((goal) => goal.teamId !== teamId).length;

    for (const teamId of [match.homeTeamId, match.awayTeamId]) {
      bump(games, teamId);
      if (conceded(teamId) === 0) bump(cleanSheets, teamId);
    }
  }

  return { games, cleanSheets };
};

const mostContributedTeam = (tally: Tally): string | null =>
  [...tally.contributionsByTeam.entries()].sort(
    (a, b) => b[1] - a[1],
  )[0]?.[0] ?? null;

const earnsCleanSheets = (player: MvpRosterPlayer | undefined): boolean =>
  !!player?.isStarter &&
  !!player.lineupPosition &&
  CLEAN_SHEET_POSITIONS.includes(player.lineupPosition);

// Índice de todo jogador elegível do torneio, já ordenado e com as 5 vagas
// do índice marcadas (máx. 2 por clube). Elegível = está no elenco da
// temporada de um time do torneio, ou teve gol/assistência no torneio.
// O time é o da época do torneio: o que ele mais ajudou nos gols (Goal.teamId
// é snapshot do momento do gol). Só quem não participou de gol cai no time do
// elenco — por isso a eleição é criada logo no encerramento, antes de
// qualquer transferência.
// Desempate do índice: gols, depois assistências, depois playerId (só pra
// ser determinístico).
export const computeMvpIndex = (input: MvpIndexInput): MvpIndexEntry[] => {
  const tallies = tallyContributions(input.matches);
  const { games, cleanSheets } = countTeamMatches(input.matches);
  const rosterByPlayer = new Map(
    input.roster.map((player) => [player.playerId, player]),
  );

  const playerIds = new Set([...rosterByPlayer.keys(), ...tallies.keys()]);

  const entries = [...playerIds].flatMap((playerId) => {
    const rosterPlayer = rosterByPlayer.get(playerId);
    const tally = tallies.get(playerId) ?? emptyTally();
    const teamId = mostContributedTeam(tally) ?? rosterPlayer?.teamId;
    if (!teamId) return [];

    // A escalação salva só vale se ainda é do mesmo time do torneio.
    const playerCleanSheets =
      rosterPlayer?.teamId === teamId && earnsCleanSheets(rosterPlayer)
        ? (cleanSheets.get(teamId) ?? 0)
        : 0;
    const isChampion = teamId === input.championTeamId;
    const isRunnerUp = teamId === input.runnerUpTeamId;

    const indexScore =
      tally.goals * MVP_INDEX_WEIGHTS.goal +
      tally.assists * MVP_INDEX_WEIGHTS.assist +
      tally.knockoutContributions * MVP_INDEX_WEIGHTS.knockoutContribution +
      playerCleanSheets * MVP_INDEX_WEIGHTS.cleanSheet +
      (isChampion ? MVP_INDEX_WEIGHTS.champion : 0) +
      (isRunnerUp ? MVP_INDEX_WEIGHTS.runnerUp : 0);

    return [
      {
        playerId,
        teamId,
        indexScore,
        goals: tally.goals,
        assists: tally.assists,
        knockoutContributions: tally.knockoutContributions,
        cleanSheets: playerCleanSheets,
        isChampion,
        isRunnerUp,
        games: games.get(teamId) ?? 0,
      },
    ];
  });

  const sorted = entries.sort(
    (a, b) =>
      b.indexScore - a.indexScore ||
      b.goals - a.goals ||
      b.assists - a.assists ||
      a.playerId.localeCompare(b.playerId),
  );

  const nomineesByClub = new Map<string, number>();
  let indexNominees = 0;

  return sorted.map((entry, position) => {
    const clubCount = nomineesByClub.get(entry.teamId) ?? 0;
    const isNominee =
      indexNominees < MVP_INDEX_NOMINEES &&
      clubCount < MVP_MAX_NOMINEES_PER_CLUB;

    if (isNominee) {
      indexNominees++;
      nomineesByClub.set(entry.teamId, clubCount + 1);
    }

    return {
      ...entry,
      indexRank: position + 1,
      nomineeSource: isNominee ? 'INDEX' : null,
    };
  });
};
