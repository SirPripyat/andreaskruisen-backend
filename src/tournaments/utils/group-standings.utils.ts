export type GroupStandingTeam = {
  id: string;
  name: string;
  crestUrl: string;
};

export type GroupStandingMatch = {
  homeTeamId: string;
  awayTeamId: string;
  // null = partida ainda não jogada (ver Match.playedAt e Goal).
  result: { homeGoals: number; awayGoals: number } | null;
};

export type GroupStanding = {
  position: number;
  teamId: string;
  teamName: string;
  teamCrestUrl: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  winPercentage: number;
  // Resultados mais recentes primeiro (assume que `matches` chega em ordem
  // cronológica); só considera partidas já disputadas.
  last5: ('W' | 'D' | 'L')[];
};

const LAST_N_MATCHES = 5;
const POINTS_PER_WIN = 3;
const POINTS_PER_DRAW = 1;

type Accumulator = {
  teamId: string;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  results: ('W' | 'D' | 'L')[];
};

export const computeGroupStandings = (
  teams: GroupStandingTeam[],
  matches: GroupStandingMatch[],
): GroupStanding[] => {
  const accumulators = new Map<string, Accumulator>(
    teams.map((team) => [
      team.id,
      {
        teamId: team.id,
        played: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        points: 0,
        results: [],
      },
    ]),
  );

  for (const match of matches) {
    if (!match.result) continue;

    const home = accumulators.get(match.homeTeamId);
    const away = accumulators.get(match.awayTeamId);
    if (!home || !away) continue;

    applyResult(home, away, match.result);
  }

  const teamNameById = new Map(teams.map((team) => [team.id, team.name]));
  const teamCrestUrlById = new Map(
    teams.map((team) => [team.id, team.crestUrl]),
  );

  const standings = [...accumulators.values()].map((acc) => {
    const goalDifference = acc.goalsFor - acc.goalsAgainst;
    return {
      teamId: acc.teamId,
      teamName: teamNameById.get(acc.teamId) ?? '',
      teamCrestUrl: teamCrestUrlById.get(acc.teamId) ?? '',
      played: acc.played,
      wins: acc.wins,
      draws: acc.draws,
      losses: acc.losses,
      goalsFor: acc.goalsFor,
      goalsAgainst: acc.goalsAgainst,
      goalDifference,
      points: acc.points,
      winPercentage:
        acc.played > 0
          ? Math.round((acc.points / (acc.played * POINTS_PER_WIN)) * 1000) / 10
          : 0,
      last5: acc.results.slice(-LAST_N_MATCHES).reverse(),
    };
  });

  standings.sort(compareOverall);

  const drawSeed = buildDrawSeed(matches);
  const ranked = groupTiedBlocks(standings).flatMap((block) =>
    block.length === 1 ? block : breakTie(block, matches, drawSeed),
  );

  return ranked.map((standing, index) => ({
    ...standing,
    position: index + 1,
  }));
};

const applyResult = (
  home: Accumulator,
  away: Accumulator,
  result: { homeGoals: number; awayGoals: number },
): void => {
  const { homeGoals, awayGoals } = result;

  home.played++;
  away.played++;
  home.goalsFor += homeGoals;
  home.goalsAgainst += awayGoals;
  away.goalsFor += awayGoals;
  away.goalsAgainst += homeGoals;

  if (homeGoals > awayGoals) {
    home.wins++;
    away.losses++;
    home.points += POINTS_PER_WIN;
    home.results.push('W');
    away.results.push('L');
  } else if (homeGoals < awayGoals) {
    away.wins++;
    home.losses++;
    away.points += POINTS_PER_WIN;
    home.results.push('L');
    away.results.push('W');
  } else {
    home.draws++;
    away.draws++;
    home.points += POINTS_PER_DRAW;
    away.points += POINTS_PER_DRAW;
    home.results.push('D');
    away.results.push('D');
  }
};

type TieBreakStats = {
  points: number;
  goalDifference: number;
  goalsFor: number;
};

const compareOverall = (a: TieBreakStats, b: TieBreakStats): number => {
  if (b.points !== a.points) return b.points - a.points;
  if (b.goalDifference !== a.goalDifference)
    return b.goalDifference - a.goalDifference;
  return b.goalsFor - a.goalsFor;
};

const groupTiedBlocks = <T extends TieBreakStats>(sorted: T[]): T[][] => {
  const blocks: T[][] = [];
  for (const standing of sorted) {
    const lastBlock = blocks.at(-1);
    if (lastBlock && compareOverall(lastBlock[0], standing) === 0)
      lastBlock.push(standing);
    else blocks.push([standing]);
  }
  return blocks;
};

const computeHeadToHeadStats = (
  teamIds: Set<string>,
  matches: GroupStandingMatch[],
): Map<string, TieBreakStats> => {
  const stats = new Map<string, TieBreakStats>(
    [...teamIds].map((id) => [
      id,
      { points: 0, goalDifference: 0, goalsFor: 0 },
    ]),
  );

  for (const match of matches) {
    if (!match.result) continue;
    const home = stats.get(match.homeTeamId);
    const away = stats.get(match.awayTeamId);
    if (!home || !away) continue;

    const { homeGoals, awayGoals } = match.result;
    home.goalsFor += homeGoals;
    away.goalsFor += awayGoals;
    home.goalDifference += homeGoals - awayGoals;
    away.goalDifference += awayGoals - homeGoals;

    if (homeGoals > awayGoals) home.points += POINTS_PER_WIN;
    else if (homeGoals < awayGoals) away.points += POINTS_PER_WIN;
    else {
      home.points += POINTS_PER_DRAW;
      away.points += POINTS_PER_DRAW;
    }
  }

  return stats;
};

const breakTie = <T extends { teamId: string }>(
  block: T[],
  matches: GroupStandingMatch[],
  drawSeed: string,
): T[] => {
  const headToHead = computeHeadToHeadStats(
    new Set(block.map((standing) => standing.teamId)),
    matches,
  );
  const statsOf = (standing: T) =>
    headToHead.get(standing.teamId) as TieBreakStats;

  return [...block].sort(
    (a, b) =>
      compareOverall(statsOf(a), statsOf(b)) ||
      drawValue(drawSeed, a.teamId) - drawValue(drawSeed, b.teamId) ||
      a.teamId.localeCompare(b.teamId),
  );
};

// Sorteio determinístico: a tabela é recalculada a cada leitura (telas,
// prêmios, auditoria), então o resultado precisa ser o mesmo em todas elas.
const buildDrawSeed = (matches: GroupStandingMatch[]): string =>
  matches
    .filter((match) => match.result)
    .map(
      (match) =>
        `${match.homeTeamId}:${match.awayTeamId}:${match.result?.homeGoals}-${match.result?.awayGoals}`,
    )
    .sort()
    .join('|');

const drawValue = (seed: string, teamId: string): number => {
  let hash = 0x811c9dc5;
  for (const char of `${seed}#${teamId}`) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
};
