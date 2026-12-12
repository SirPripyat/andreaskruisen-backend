import { fillTeamsByConfederationQuota } from '../confederation-quota.utils';
import { fillTeamsFreely } from '../free-team-draw.utils';
import { pickStrongestPool } from '../strongest-pool.utils';

const strengthByTeamId = new Map([
  ['t1', 80],
  ['t2', 70],
  ['t3', 90],
  ['t4', 60],
  ['t5', 85],
]);

describe('pickStrongestPool', () => {
  it('sem pool devolve os candidatos como estão', () => {
    expect(pickStrongestPool(['t1', 't2'], 1)).toEqual(['t1', 't2']);
  });

  it('com pool devolve só os slots * factor mais fortes', () => {
    const pool = pickStrongestPool(['t1', 't2', 't3', 't4', 't5'], 1, {
      strengthByTeamId,
      factor: 2,
    });

    expect(pool).toEqual(['t3', 't5']);
  });
});

describe('sorteio restrito aos mais fortes', () => {
  it('fillTeamsFreely só sorteia dentro da faixa dos mais fortes', () => {
    const result = fillTeamsFreely({
      maxTeams: 2,
      chosenTeamIds: ['t3'],
      candidateTeamIds: ['t1', 't2', 't3', 't4', 't5'],
      strongestPool: { strengthByTeamId, factor: 2 },
    });

    if (!('teamIds' in result)) throw new Error(result.error);
    expect(result.teamIds[0]).toBe('t3');
    expect(['t5', 't1']).toContain(result.teamIds[1]);
  });

  it('fillTeamsByConfederationQuota aplica a faixa por confederação', () => {
    const result = fillTeamsByConfederationQuota({
      quotas: { UEFA: 1, CONMEBOL: 1 },
      chosenTeamIds: [],
      confederationByTeamId: new Map(),
      candidatesByConfederation: new Map([
        ['UEFA', ['t1', 't2', 't3']],
        ['CONMEBOL', ['t4', 't5']],
      ]),
      strongestPool: { strengthByTeamId, factor: 1 },
    });

    expect(result).toEqual({ teamIds: ['t3', 't5'] });
  });
});
