import { PositionCode } from 'generated/prisma/enums';
import { SimulationPlayer } from '../../types';
import {
  computeExpectedGoals,
  pickWeightedPlayer,
  selectLineup,
  simulateMatch,
} from '../simulate-match.utils';

const buildPlayer = (
  id: string,
  overallRating: number,
  position: PositionCode = 'ATA',
): SimulationPlayer => ({ id, overallRating, position, penaltyRating: 70 });

const buildTeam = (prefix: string, overall: number): SimulationPlayer[] =>
  Array.from({ length: 11 }, (_, i) => buildPlayer(`${prefix}-${i}`, overall));

const seededRng = (seed: number) => {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
};

describe('computeExpectedGoals', () => {
  it('gives equal lambdas for equal overalls', () => {
    const { homeLambda, awayLambda } = computeExpectedGoals(80, 80);

    expect(homeLambda).toBeCloseTo(1.4);
    expect(awayLambda).toBeCloseTo(1.4);
  });

  it('separates lambdas exponentially by overall difference', () => {
    const { homeLambda, awayLambda } = computeExpectedGoals(85, 75);

    expect(homeLambda).toBeCloseTo(1.4 * Math.exp(0.4));
    expect(awayLambda).toBeCloseTo(1.4 * Math.exp(-0.4));
    expect(homeLambda / awayLambda).toBeGreaterThan(2);
  });
});

describe('selectLineup', () => {
  it('keeps only the 11 highest overalls', () => {
    const roster = [
      ...buildTeam('starter', 85),
      buildPlayer('bench-1', 60),
      buildPlayer('bench-2', 62),
    ];

    const lineup = selectLineup(roster);

    expect(lineup).toHaveLength(11);
    expect(lineup.every((p) => p.overallRating === 85)).toBe(true);
  });

  it('returns the whole roster when it has 11 or fewer players', () => {
    const roster = [buildPlayer('a', 70), buildPlayer('b', 80)];

    expect(selectLineup(roster)).toHaveLength(2);
  });
});

describe('pickWeightedPlayer', () => {
  it('favors the higher overall between players of the same position', () => {
    const players = [buildPlayer('star', 90), buildPlayer('weak', 65)];
    const rng = seededRng(42);
    const picks = { star: 0, weak: 0 };

    for (let i = 0; i < 5000; i++)
      picks[
        pickWeightedPlayer(
          players,
          { ATTACK: 1, MIDFIELD: 1, DEFENSE: 1, GK: 0 },
          rng,
        ).id as 'star' | 'weak'
      ]++;

    expect(picks.star).toBeGreaterThan(picks.weak * 3);
  });

  it('never picks a goalkeeper as scorer weight is zero', () => {
    const players = [buildPlayer('gk', 99, 'GOL'), buildPlayer('st', 60)];
    const rng = seededRng(7);

    for (let i = 0; i < 500; i++)
      expect(
        pickWeightedPlayer(
          players,
          { ATTACK: 5, MIDFIELD: 2, DEFENSE: 1, GK: 0 },
          rng,
        ).id,
      ).toBe('st');
  });
});

describe('simulateMatch', () => {
  it('makes the stronger team win most matches', () => {
    const strong = buildTeam('strong', 85);
    const weak = buildTeam('weak', 75);
    const rng = seededRng(123);
    let strongWins = 0;
    let weakWins = 0;

    for (let i = 0; i < 5000; i++) {
      const result = simulateMatch(strong, weak, rng);
      if (result.homeGoals.length > result.awayGoals.length) strongWins++;
      if (result.homeGoals.length < result.awayGoals.length) weakWins++;
    }

    expect(strongWins / 5000).toBeGreaterThan(0.55);
    expect(weakWins / 5000).toBeLessThan(0.25);
  });

  it('ignores bench players when picking scorers', () => {
    const home = [...buildTeam('home', 85), buildPlayer('bench', 50)];
    const away = buildTeam('away', 85);
    const rng = seededRng(99);

    for (let i = 0; i < 300; i++) {
      const result = simulateMatch(home, away, rng);
      const ids = result.homeGoals.flatMap((g) => [g.scorerId, g.assistId]);
      expect(ids).not.toContain('bench');
    }
  });
});
