import { Confederation } from '../../../../generated/prisma/client';
import { fillTeamsByConfederationQuota } from '../confederation-quota.utils';

const candidatesByConfederation = new Map<Confederation, string[]>([
  ['UEFA', ['u1', 'u2', 'u3', 'u4', 'u5']],
  ['CONMEBOL', ['c1', 'c2', 'c3']],
]);

describe('fillTeamsByConfederationQuota', () => {
  it('sorteia todas as vagas quando nenhum time foi escolhido', () => {
    const result = fillTeamsByConfederationQuota({
      quotas: { UEFA: 3, CONMEBOL: 2 },
      chosenTeamIds: [],
      confederationByTeamId: new Map(),
      candidatesByConfederation,
    });

    if (!('teamIds' in result)) throw new Error(result.error);
    expect(result.teamIds).toHaveLength(5);
    expect(result.teamIds.filter((id) => id.startsWith('u'))).toHaveLength(3);
    expect(result.teamIds.filter((id) => id.startsWith('c'))).toHaveLength(2);
  });

  it('desconta os times escolhidos da cota e não sorteia de novo quem já está', () => {
    const result = fillTeamsByConfederationQuota({
      quotas: { UEFA: 2, CONMEBOL: 3 },
      chosenTeamIds: ['u1', 'c1'],
      confederationByTeamId: new Map<string, Confederation>([
        ['u1', 'UEFA'],
        ['c1', 'CONMEBOL'],
      ]),
      candidatesByConfederation,
    });

    if (!('teamIds' in result)) throw new Error(result.error);
    expect(result.teamIds.slice(0, 2)).toEqual(['u1', 'c1']);
    expect(new Set(result.teamIds).size).toBe(5);
    expect(result.teamIds.filter((id) => id.startsWith('c')).sort()).toEqual([
      'c1',
      'c2',
      'c3',
    ]);
  });

  it('falha quando os escolhidos estouram a cota da confederação', () => {
    const result = fillTeamsByConfederationQuota({
      quotas: { UEFA: 1, CONMEBOL: 1 },
      chosenTeamIds: ['u1', 'u2'],
      confederationByTeamId: new Map<string, Confederation>([
        ['u1', 'UEFA'],
        ['u2', 'UEFA'],
      ]),
      candidatesByConfederation,
    });

    expect(result).toEqual({
      error: 'Times escolhidos excedem a cota da confederação UEFA',
    });
  });

  it('falha quando um escolhido não tem confederação', () => {
    const result = fillTeamsByConfederationQuota({
      quotas: { UEFA: 2 },
      chosenTeamIds: ['x'],
      confederationByTeamId: new Map([['x', null]]),
      candidatesByConfederation,
    });

    expect('error' in result).toBe(true);
  });

  it('falha quando não há candidatos suficientes', () => {
    const result = fillTeamsByConfederationQuota({
      quotas: { CONMEBOL: 4 },
      chosenTeamIds: [],
      confederationByTeamId: new Map(),
      candidatesByConfederation,
    });

    expect(result).toEqual({
      error:
        'Não há times suficientes da confederação CONMEBOL para completar a cota',
    });
  });
});
