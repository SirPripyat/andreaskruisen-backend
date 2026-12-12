import { fillTeamsFreely } from '../free-team-draw.utils';

describe('fillTeamsFreely', () => {
  it('completa até maxTeams sem repetir os escolhidos', () => {
    const result = fillTeamsFreely({
      maxTeams: 4,
      chosenTeamIds: ['t1'],
      candidateTeamIds: ['t1', 't2', 't3', 't4', 't5'],
    });

    if (!('teamIds' in result)) throw new Error(result.error);
    expect(result.teamIds).toHaveLength(4);
    expect(result.teamIds[0]).toBe('t1');
    expect(new Set(result.teamIds).size).toBe(4);
  });

  it('não sorteia ninguém quando os escolhidos já completam o torneio', () => {
    const result = fillTeamsFreely({
      maxTeams: 2,
      chosenTeamIds: ['t1', 't2'],
      candidateTeamIds: ['t3'],
    });

    expect(result).toEqual({ teamIds: ['t1', 't2'] });
  });

  it('falha quando não há candidatos suficientes', () => {
    const result = fillTeamsFreely({
      maxTeams: 4,
      chosenTeamIds: ['t1'],
      candidateTeamIds: ['t1', 't2'],
    });

    expect(result).toEqual({
      error: 'Não há times suficientes para completar o torneio',
    });
  });
});
