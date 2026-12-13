import { MatchWithTeams, PhaseWithMatches } from '../../types';
import { buildTeamProgress, compareTeamProgress } from '../team-progress.utils';

const team = (id: string) => ({ id, name: id, crestUrl: '' });

const match = (
  homeId: string,
  awayId: string | null,
  goals: string[],
  options: {
    groupLabel?: string;
    penaltyWinner?: string;
    played?: boolean;
  } = {},
): MatchWithTeams => ({
  id: `${homeId}-${awayId}`,
  groupLabel: options.groupLabel ?? null,
  round: null,
  playedAt: options.played === false ? null : new Date('2026-01-01'),
  goalScorerTeamIds: goals,
  penalties: options.penaltyWinner
    ? { homeScore: 5, awayScore: 4, winnerTeamId: options.penaltyWinner }
    : null,
  homeTeam: team(homeId),
  awayTeam: awayId ? team(awayId) : null,
});

const groupPhase: PhaseWithMatches = {
  id: 'phase-1',
  type: 'GROUP',
  order: 1,
  name: 'Grupos',
  matches: [
    match('ajax', 'psv', ['ajax'], { groupLabel: 'A' }),
    match('psv', 'az', ['psv'], { groupLabel: 'A' }),
    match('az', 'ajax', [], { groupLabel: 'A' }),
    match('feyenoord', 'twente', ['feyenoord'], { groupLabel: 'B' }),
  ],
};

const semiPhase: PhaseWithMatches = {
  id: 'phase-2',
  type: 'KNOCKOUT',
  order: 2,
  name: 'Semifinal',
  matches: [
    match('ajax', 'feyenoord', ['ajax'], {}),
    match('psv', 'twente', ['psv', 'twente'], { penaltyWinner: 'twente' }),
  ],
};

const finalPhase: PhaseWithMatches = {
  id: 'phase-3',
  type: 'KNOCKOUT',
  order: 3,
  name: 'Final',
  matches: [match('ajax', 'twente', ['twente'])],
};

const rank = (phases: PhaseWithMatches[], teamIds: string[]) => {
  const progress = buildTeamProgress(phases);
  return [...teamIds].sort((a, b) =>
    compareTeamProgress(progress.get(a), progress.get(b)),
  );
};

describe('buildTeamProgress / compareTeamProgress', () => {
  it('quem foi mais longe vem antes; campeão antes do vice', () => {
    expect(
      rank(
        [groupPhase, semiPhase, finalPhase],
        ['az', 'feyenoord', 'ajax', 'psv', 'twente'],
      ),
    ).toEqual(['twente', 'ajax', 'feyenoord', 'psv', 'az']);
  });

  it('eliminado nos pênaltis fica atrás de quem venceu o confronto', () => {
    const progress = buildTeamProgress([groupPhase, semiPhase]);

    expect(progress.get('twente')).toMatchObject({
      phaseOrder: 2,
      advanced: true,
    });
    expect(progress.get('psv')).toMatchObject({
      phaseOrder: 2,
      advanced: false,
    });
  });

  it('na mesma fase de grupos, desempata pela posição no grupo', () => {
    expect(rank([groupPhase], ['az', 'psv', 'ajax'])).toEqual([
      'ajax',
      'psv',
      'az',
    ]);
  });

  it('bye conta como avançar; partida não jogada não', () => {
    const progress = buildTeamProgress([
      {
        id: 'phase-1',
        type: 'KNOCKOUT',
        order: 1,
        name: 'Oitavas',
        matches: [
          match('ajax', null, []),
          match('psv', 'az', [], { played: false }),
        ],
      },
    ]);

    expect(progress.get('ajax')?.advanced).toBe(true);
    expect(progress.get('psv')?.advanced).toBe(false);
    expect(progress.get('az')?.advanced).toBe(false);
  });

  it('time sem progresso fica por último', () => {
    expect(
      compareTeamProgress(undefined, {
        phaseOrder: 1,
        advanced: false,
        groupPosition: 4,
      }),
    ).toBeGreaterThan(0);
  });
});
