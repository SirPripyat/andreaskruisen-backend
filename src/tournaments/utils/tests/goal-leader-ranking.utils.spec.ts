import { rankGoalLeaderRows } from '../goal-leader-ranking.utils';

const noTeamTiebreak = () => 0;

describe('rankGoalLeaderRows', () => {
  it('ordena por contagem desc e respeita o limit', () => {
    const result = rankGoalLeaderRows(
      [
        { playerId: 'vinicius', teamId: 'real-madrid', count: 3 },
        { playerId: 'mbappe', teamId: 'real-madrid', count: 8 },
        { playerId: 'bellingham', teamId: 'real-madrid', count: 7 },
      ],
      { matchesByTeam: new Map(), compareTeams: noTeamTiebreak },
      2,
    );

    expect(result.map((row) => row.playerId)).toEqual(['mbappe', 'bellingham']);
  });

  it('no empate, fica na frente o time que foi mais longe, mesmo com mais jogos', () => {
    const result = rankGoalLeaderRows(
      [
        { playerId: 'chavarria', teamId: 'chelsea', count: 2 },
        { playerId: 'munoz', teamId: 'liverpool', count: 2 },
      ],
      {
        matchesByTeam: new Map([
          ['chelsea', 1],
          ['liverpool', 3],
        ]),
        compareTeams: (a, b) =>
          a === 'liverpool' ? -1 : b === 'liverpool' ? 1 : 0,
      },
    );

    expect(result.map((row) => row.playerId)).toEqual(['munoz', 'chavarria']);
  });

  it('times empatados em progresso: fica na frente quem tem menos jogos', () => {
    const result = rankGoalLeaderRows(
      [
        { playerId: 'lewandowski', teamId: 'barcelona', count: 5 },
        { playerId: 'kane', teamId: 'bayern', count: 5 },
      ],
      {
        matchesByTeam: new Map([
          ['barcelona', 6],
          ['bayern', 4],
        ]),
        compareTeams: () => 0,
      },
    );

    expect(result.map((row) => row.playerId)).toEqual(['kane', 'lewandowski']);
  });

  it('empate total cai no playerId pra o corte do top N ser estável', () => {
    const result = rankGoalLeaderRows(
      [
        { playerId: 'b', teamId: 'bayern', count: 5 },
        { playerId: 'a', teamId: 'bayern', count: 5 },
      ],
      { matchesByTeam: new Map(), compareTeams: noTeamTiebreak },
      1,
    );

    expect(result.map((row) => row.playerId)).toEqual(['a']);
  });
});
