import {
  HallOfFameEdition,
  HallOfFameGoal,
  HallOfFameMatch,
  HallOfFamePhase,
  MatchPlayerOption,
  TeamOwner,
  TeamSummary,
} from '../../types';

export const team = (id: string): TeamSummary => ({
  id,
  name: id,
  crestUrl: '',
});

export const goal = (
  teamId: string,
  scorerId: string,
  assistId: string | null = null,
): HallOfFameGoal => ({ teamId, scorerId, assistId });

export const match = (
  id: string,
  homeId: string,
  awayId: string,
  goals: HallOfFameGoal[],
  options: { groupLabel?: string; penaltyWinner?: string } = {},
): HallOfFameMatch => ({
  id,
  groupLabel: options.groupLabel ?? null,
  round: null,
  playedAt: new Date('2026-01-01'),
  goalScorerTeamIds: goals.map((item) => item.teamId),
  penalties: options.penaltyWinner
    ? { homeScore: 5, awayScore: 4, winnerTeamId: options.penaltyWinner }
    : null,
  homeTeam: team(homeId),
  awayTeam: team(awayId),
  goals,
});

export const knockoutPhase = (
  order: number,
  name: string,
  matches: HallOfFameMatch[],
): HallOfFamePhase => ({
  id: `phase-${name}-${order}`,
  type: 'KNOCKOUT',
  order,
  name,
  matches,
});

export const groupPhase = (
  order: number,
  matches: HallOfFameMatch[],
): HallOfFamePhase => ({
  id: `phase-group-${order}`,
  type: 'GROUP',
  order,
  name: 'Grupos',
  matches,
});

export const edition = (
  id: string,
  finishedAt: string,
  phases: HallOfFamePhase[],
): HallOfFameEdition => ({
  tournament: { id, name: id, finishedAt: new Date(finishedAt) },
  phases,
});

export const owners = new Map<string, TeamOwner>([
  ['ajax', { id: 'leo', name: 'Leo' }],
  ['twente', { id: 'bia', name: 'Bia' }],
  ['psv', { id: 'caio', name: 'Caio' }],
]);

export const player = (id: string): MatchPlayerOption => ({
  id,
  name: id,
  photoUrl: '',
  position: 'ATA',
});

// Duas edições de mata-mata (az é time de CPU):
// t1: semis ajax 2x0 psv, az 1x1 twente (twente nos pênaltis);
//     final ajax 3x1 twente (hat-trick de p1).
// t2: semis ajax 1x0 az, psv 0x4 twente (4 gols de p9);
//     final ajax 0x0 twente (ajax nos pênaltis) — bicampeão.
export const knockoutEditions: HallOfFameEdition[] = [
  edition('t1', '2026-01-10', [
    knockoutPhase(1, 'Semifinal', [
      match('t1-s1', 'ajax', 'psv', [
        goal('ajax', 'p1', 'p2'),
        goal('ajax', 'p1'),
      ]),
      match(
        't1-s2',
        'az',
        'twente',
        [goal('az', 'p20'), goal('twente', 'p9')],
        {
          penaltyWinner: 'twente',
        },
      ),
    ]),
    knockoutPhase(2, 'Final', [
      match('t1-f', 'ajax', 'twente', [
        goal('ajax', 'p1', 'p2'),
        goal('ajax', 'p1'),
        goal('ajax', 'p1'),
        goal('twente', 'p9'),
      ]),
    ]),
  ]),
  edition('t2', '2026-02-10', [
    knockoutPhase(1, 'Semifinal', [
      match('t2-s1', 'ajax', 'az', [goal('ajax', 'p2', 'p1')]),
      match('t2-s2', 'psv', 'twente', [
        goal('twente', 'p9'),
        goal('twente', 'p9'),
        goal('twente', 'p9'),
        goal('twente', 'p9'),
      ]),
    ]),
    knockoutPhase(2, 'Final', [
      match('t2-f', 'ajax', 'twente', [], { penaltyWinner: 'ajax' }),
    ]),
  ]),
];

// Liga de 3 times: ajax 2x0 psv, psv 1x1 twente, twente 0x1 ajax.
export const leagueEdition = edition('l1', '2026-03-01', [
  groupPhase(1, [
    match('l1-1', 'ajax', 'psv', [goal('ajax', 'p1'), goal('ajax', 'p1')], {
      groupLabel: 'A',
    }),
    match('l1-2', 'psv', 'twente', [goal('psv', 'p5'), goal('twente', 'p9')], {
      groupLabel: 'A',
    }),
    match('l1-3', 'twente', 'ajax', [goal('ajax', 'p2')], { groupLabel: 'A' }),
  ]),
]);
