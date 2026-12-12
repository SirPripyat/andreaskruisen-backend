import { PhaseWithByes } from '../../types';
import { computeRoundProgress, toPhaseOverview } from '../phase-overview.utils';

const group: PhaseWithByes = {
  id: 'p1',
  type: 'GROUP',
  order: 1,
  name: 'Fase de grupos',
  byeTeamIds: [],
};
const quarters: PhaseWithByes = {
  id: 'p2',
  type: 'KNOCKOUT',
  order: 2,
  name: 'Quartas de final',
  byeTeamIds: ['team-a', 'team-b'],
};
const semis: PhaseWithByes = {
  id: 'p3',
  type: 'KNOCKOUT',
  order: 3,
  name: 'Semifinal',
  byeTeamIds: ['team-c'],
};

describe('toPhaseOverview', () => {
  it('sem fases devolve currentPhase null e listas vazias', () => {
    expect(toPhaseOverview([])).toEqual({
      currentPhase: null,
      phases: [],
      byeTeamIds: [],
    });
  });

  it('usa a última fase como atual e os byes só do 1º mata-mata', () => {
    const result = toPhaseOverview([group, quarters, semis]);

    expect(result.currentPhase).toEqual({
      id: 'p3',
      type: 'KNOCKOUT',
      order: 3,
      name: 'Semifinal',
    });
    expect(result.phases.map((phase) => phase.id)).toEqual(['p1', 'p2', 'p3']);
    expect(result.phases[0]).not.toHaveProperty('byeTeamIds');
    expect(result.byeTeamIds).toEqual(['team-a', 'team-b']);
  });

  it('byeTeamIds vazio enquanto o mata-mata não existe', () => {
    expect(toPhaseOverview([group]).byeTeamIds).toEqual([]);
  });
});

describe('computeRoundProgress', () => {
  const played = new Date();

  it('null quando a fase não tem rodada', () => {
    expect(computeRoundProgress([{ round: null, playedAt: played }])).toEqual({
      currentRound: null,
      totalRounds: null,
    });
  });

  it('currentRound 0 quando nenhuma partida foi disputada', () => {
    expect(
      computeRoundProgress([
        { round: 1, playedAt: null },
        { round: 2, playedAt: null },
      ]),
    ).toEqual({ currentRound: 0, totalRounds: 2 });
  });

  it('currentRound = maior round disputado', () => {
    expect(
      computeRoundProgress([
        { round: 1, playedAt: played },
        { round: 3, playedAt: played },
        { round: 2, playedAt: null },
        { round: 19, playedAt: null },
      ]),
    ).toEqual({ currentRound: 3, totalRounds: 19 });
  });
});
