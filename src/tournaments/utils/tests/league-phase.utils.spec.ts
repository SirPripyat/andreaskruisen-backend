import { GeneratedGroupMatch } from '../../types';
import {
  buildLeaguePhaseQualifiersBracket,
  buildStrengthPots,
  drawLeaguePhaseMatches,
  LEAGUE_PHASE,
  squadStrength,
} from '../league-phase.utils';

const teamIds = Array.from({ length: 24 }, (_, i) => `t${i}`);
const pots = [0, 1, 2, 3].map((pot) => teamIds.slice(pot * 6, pot * 6 + 6));
const potOf = (teamId: string): number =>
  pots.findIndex((pot) => pot.includes(teamId));

const matchesOf = (
  matches: GeneratedGroupMatch[],
  teamId: string,
): GeneratedGroupMatch[] =>
  matches.filter(
    (match) => match.homeTeamId === teamId || match.awayTeamId === teamId,
  );

const opponentOf = (match: GeneratedGroupMatch, teamId: string): string =>
  match.homeTeamId === teamId ? match.awayTeamId : match.homeTeamId;

const faced = (matches: GeneratedGroupMatch[], a: string, b: string) =>
  matches.some(
    (match) =>
      (match.homeTeamId === a && match.awayTeamId === b) ||
      (match.homeTeamId === b && match.awayTeamId === a),
  );

describe('squadStrength', () => {
  it('usa a média só dos titulares quando o time tem titular', () => {
    expect(
      squadStrength([
        { overall: 90, isStarter: true },
        { overall: 80, isStarter: true },
        { overall: 50, isStarter: false },
      ]),
    ).toBe(85);
  });

  it('cai pra média do elenco inteiro quando não há titular definido', () => {
    expect(
      squadStrength([
        { overall: 90, isStarter: false },
        { overall: 70, isStarter: false },
      ]),
    ).toBe(80);
  });

  it('vale 0 pra time sem jogador', () => {
    expect(squadStrength([])).toBe(0);
  });
});

describe('buildStrengthPots', () => {
  it('coloca os mais fortes no pote 1 e os mais fracos no último', () => {
    const strength = new Map(teamIds.map((teamId, i) => [teamId, 100 - i]));

    const result = buildStrengthPots(teamIds, strength, 4);

    expect(result.map((pot) => new Set(pot))).toEqual(
      pots.map((pot) => new Set(pot)),
    );
  });
});

describe('drawLeaguePhaseMatches', () => {
  // O sorteio é aleatório: repete pra cobrir várias combinações.
  const runs = Array.from({ length: 50 }, (_, i) => i);

  it.each(runs)(
    'gera 48 jogos em 4 rodadas, 1 adversário por pote, 2 em casa e 2 fora (execução %i)',
    () => {
      const matches = drawLeaguePhaseMatches(pots, new Set());

      expect(matches).toHaveLength(48);
      expect(
        matches.every((match) => match.groupLabel === LEAGUE_PHASE.groupLabel),
      ).toBe(true);

      for (const teamId of teamIds) {
        const own = matchesOf(matches, teamId);
        const opponents = own.map((match) => opponentOf(match, teamId));

        expect(own).toHaveLength(4);
        expect(new Set(opponents).size).toBe(4);
        expect(opponents.map(potOf).sort()).toEqual([0, 1, 2, 3]);
        expect(own.filter((match) => match.homeTeamId === teamId)).toHaveLength(
          2,
        );
        expect(own.map((match) => match.round).sort()).toEqual([1, 2, 3, 4]);
      }
    },
  );

  it.each(runs)(
    'participantes em potes diferentes sempre se enfrentam (execução %i)',
    () => {
      const owned = new Set(['t1', 't7', 't13', 't19']);

      const matches = drawLeaguePhaseMatches(pots, owned);

      const ownedList = [...owned];
      for (let i = 0; i < ownedList.length; i++)
        for (let j = i + 1; j < ownedList.length; j++)
          expect(faced(matches, ownedList[i], ownedList[j])).toBe(true);
    },
  );

  it.each(runs)(
    'dois participantes no mesmo pote se enfrentam no confronto interno do pote (execução %i)',
    () => {
      const matches = drawLeaguePhaseMatches(pots, new Set(['t0', 't3']));

      expect(faced(matches, 't0', 't3')).toBe(true);
    },
  );
});

describe('buildLeaguePhaseQualifiersBracket', () => {
  const ranked = Array.from({ length: 24 }, (_, i) => `p${i + 1}`);

  it('dá bye pro top 4 e cruza 5º–12º, com os slots montando 1º x (8x9) ... e 1º/2º em lados opostos', () => {
    expect(buildLeaguePhaseQualifiersBracket(ranked)).toEqual([
      { homeTeamId: 'p1', awayTeamId: null },
      { homeTeamId: 'p8', awayTeamId: 'p9' },
      { homeTeamId: 'p4', awayTeamId: null },
      { homeTeamId: 'p5', awayTeamId: 'p12' },
      { homeTeamId: 'p3', awayTeamId: null },
      { homeTeamId: 'p6', awayTeamId: 'p11' },
      { homeTeamId: 'p2', awayTeamId: null },
      { homeTeamId: 'p7', awayTeamId: 'p10' },
    ]);
  });

  it('deixa 13º–24º de fora', () => {
    const teamsInBracket = buildLeaguePhaseQualifiersBracket(ranked).flatMap(
      (match) => [match.homeTeamId, match.awayTeamId],
    );

    for (const eliminated of ranked.slice(12))
      expect(teamsInBracket).not.toContain(eliminated);
  });
});
