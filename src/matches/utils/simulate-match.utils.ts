import { PositionCode } from 'generated/prisma/enums';
import {
  SimulatedGoal,
  SimulatedMatchResult,
  SimulationPlayer,
} from '../types';

const BASE_LAMBDA = 1.4;
const MAX_GOALS_PER_TEAM = 10;
const ASSIST_CHANCE = 0.64;
const LINEUP_SIZE = 11;
// Quanto maior, menos zebra: com 0.04, 10 pontos de diferença dão ~64% de vitória ao melhor.
const OVERALL_DIFF_FACTOR = 0.04;
const PLAYER_SKILL_FACTOR = 0.06;

type PositionTier = 'ATTACK' | 'MIDFIELD' | 'DEFENSE' | 'GK';

const POSITION_TIER: Record<PositionCode, PositionTier> = {
  ATA: 'ATTACK',
  PD: 'ATTACK',
  PE: 'ATTACK',
  MEI: 'MIDFIELD',
  MC: 'MIDFIELD',
  MD: 'MIDFIELD',
  ME: 'MIDFIELD',
  VOL: 'MIDFIELD',
  ZAG: 'DEFENSE',
  LD: 'DEFENSE',
  LE: 'DEFENSE',
  GOL: 'GK',
};

const SCORER_TIER_WEIGHT: Record<PositionTier, number> = {
  ATTACK: 5,
  MIDFIELD: 2,
  DEFENSE: 1,
  GK: 0,
};

const ASSIST_TIER_WEIGHT: Record<PositionTier, number> = {
  ATTACK: 2,
  MIDFIELD: 4,
  DEFENSE: 1,
  GK: 0,
};

export const samplePoisson = (lambda: number, rng: () => number): number => {
  const threshold = Math.exp(-lambda);

  let count = 0;
  let product = 1;

  do {
    count++;
    product *= rng();
  } while (product > threshold);

  return count - 1;
};

export const selectLineup = <T extends SimulationPlayer>(roster: T[]): T[] =>
  [...roster]
    .sort((a, b) => b.overallRating - a.overallRating)
    .slice(0, LINEUP_SIZE);

const averageOverall = (roster: SimulationPlayer[]): number => {
  if (roster.length === 0) return 0;

  return (
    roster.reduce((sum, player) => sum + player.overallRating, 0) /
    roster.length
  );
};

export const computeExpectedGoals = (
  homeOverall: number,
  awayOverall: number,
): { homeLambda: number; awayLambda: number } => {
  const diff = homeOverall - awayOverall;

  return {
    homeLambda: BASE_LAMBDA * Math.exp(OVERALL_DIFF_FACTOR * diff),
    awayLambda: BASE_LAMBDA * Math.exp(-OVERALL_DIFF_FACTOR * diff),
  };
};

const generateTeamGoals = (
  roster: SimulationPlayer[],
  goalsCount: number,
  rng: () => number,
): SimulatedGoal[] => {
  if (roster.length === 0) return [];

  const goals: SimulatedGoal[] = [];
  for (let i = 0; i < goalsCount; i++) {
    const scorer = pickWeightedPlayer(roster, SCORER_TIER_WEIGHT, rng);
    const assistCandidates = roster.filter((p) => p.id !== scorer.id);

    const assist =
      assistCandidates.length > 0 && rng() < ASSIST_CHANCE
        ? pickWeightedPlayer(assistCandidates, ASSIST_TIER_WEIGHT, rng)
        : null;

    goals.push({ scorerId: scorer.id, assistId: assist?.id ?? null });
  }
  return goals;
};

export const simulateMatch = (
  homeRoster: SimulationPlayer[],
  awayRoster: SimulationPlayer[],
  rng: () => number = Math.random,
): SimulatedMatchResult => {
  const homeLineup = selectLineup(homeRoster);
  const awayLineup = selectLineup(awayRoster);

  const { homeLambda, awayLambda } = computeExpectedGoals(
    averageOverall(homeLineup),
    averageOverall(awayLineup),
  );

  const homeGoalsCount = Math.min(
    samplePoisson(homeLambda, rng),
    MAX_GOALS_PER_TEAM,
  );
  const awayGoalsCount = Math.min(
    samplePoisson(awayLambda, rng),
    MAX_GOALS_PER_TEAM,
  );

  return {
    homeGoals: generateTeamGoals(homeLineup, homeGoalsCount, rng),
    awayGoals: generateTeamGoals(awayLineup, awayGoalsCount, rng),
  };
};

export const pickWeightedPlayer = (
  players: SimulationPlayer[],
  weightTable: Record<PositionTier, number>,
  rng: () => number,
): SimulationPlayer => {
  const teamAverage = averageOverall(players);
  const weights = players.map(
    (player) =>
      weightTable[POSITION_TIER[player.position]] *
      Math.exp(PLAYER_SKILL_FACTOR * (player.overallRating - teamAverage)),
  );

  const total = weights.reduce((sum, weight) => sum + weight, 0);

  if (total === 0) return players[Math.floor(rng() * players.length)];

  let threshold = rng() * total;

  for (let i = 0; i < players.length; i++) {
    threshold -= weights[i];
    if (threshold <= 0) return players[i];
  }

  return players[players.length - 1];
};
