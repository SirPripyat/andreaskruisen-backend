import {
  computeGroupStandings,
  GroupStandingMatch,
} from '../group-standings.utils';

const teams = [
  { id: 't1', name: 'Ajax', crestUrl: 'https://example.com/ajax.png' },
  {
    id: 't2',
    name: 'Barcelona',
    crestUrl: 'https://example.com/barcelona.png',
  },
  { id: 't3', name: 'Chelsea', crestUrl: 'https://example.com/chelsea.png' },
  { id: 't4', name: 'Dortmund', crestUrl: 'https://example.com/dortmund.png' },
];

describe('computeGroupStandings', () => {
  it('sem resultados, zera tudo e decide a ordem por sorteio', () => {
    const standings = computeGroupStandings([teams[3], teams[0]], []);

    expect(standings.map((s) => s.position)).toEqual([1, 2]);
    expect(standings.map((s) => s.teamId).sort()).toEqual(['t1', 't4']);
    expect(standings[0]).toMatchObject({ played: 0 });
    expect(standings[0].last5).toEqual([]);
    expect(standings[0].winPercentage).toBe(0);
  });

  it('calcula pontos, saldo de gol e % de aproveitamento com resultados reais', () => {
    const matches: GroupStandingMatch[] = [
      {
        homeTeamId: 't1',
        awayTeamId: 't2',
        result: { homeGoals: 2, awayGoals: 1 },
      },
      {
        homeTeamId: 't1',
        awayTeamId: 't3',
        result: { homeGoals: 1, awayGoals: 1 },
      },
      {
        homeTeamId: 't1',
        awayTeamId: 't4',
        result: { homeGoals: 3, awayGoals: 0 },
      },
      {
        homeTeamId: 't2',
        awayTeamId: 't3',
        result: { homeGoals: 0, awayGoals: 2 },
      },
      {
        homeTeamId: 't2',
        awayTeamId: 't4',
        result: { homeGoals: 1, awayGoals: 1 },
      },
      {
        homeTeamId: 't3',
        awayTeamId: 't4',
        result: { homeGoals: 2, awayGoals: 2 },
      },
    ];

    const standings = computeGroupStandings(teams, matches);

    expect(standings.map((s) => s.teamId)).toEqual(['t1', 't3', 't4', 't2']);

    const ajax = standings[0];
    expect(ajax).toMatchObject({
      teamId: 't1',
      teamCrestUrl: 'https://example.com/ajax.png',
      played: 3,
      wins: 2,
      draws: 1,
      losses: 0,
      goalsFor: 6,
      goalsAgainst: 2,
      goalDifference: 4,
      points: 7,
      winPercentage: 77.8,
    });
  });

  it('desempata por saldo de gol quando os pontos empatam', () => {
    const matches: GroupStandingMatch[] = [
      // t1 e t2 terminam com os mesmos pontos (3), t1 com saldo melhor.
      {
        homeTeamId: 't1',
        awayTeamId: 't3',
        result: { homeGoals: 3, awayGoals: 0 },
      },
      {
        homeTeamId: 't2',
        awayTeamId: 't4',
        result: { homeGoals: 1, awayGoals: 0 },
      },
    ];

    const standings = computeGroupStandings(teams, matches);
    const [first, second] = standings;

    expect(first.teamId).toBe('t1');
    expect(second.teamId).toBe('t2');
  });

  it('guarda os últimos 5 jogos, mais recente por último', () => {
    const matches: GroupStandingMatch[] = [
      {
        homeTeamId: 't1',
        awayTeamId: 't2',
        result: { homeGoals: 1, awayGoals: 0 },
      }, // W
      {
        homeTeamId: 't1',
        awayTeamId: 't3',
        result: { homeGoals: 0, awayGoals: 1 },
      }, // L
      {
        homeTeamId: 't1',
        awayTeamId: 't4',
        result: { homeGoals: 1, awayGoals: 1 },
      }, // D
    ];

    const standings = computeGroupStandings(teams, matches);

    expect(standings[0]).toMatchObject({
      teamId: 't1',
      last5: ['W', 'L', 'D'],
    });
  });

  it('desempata por confronto direto quando pontos, saldo e gols empatam', () => {
    // t1 e t2: 3 pts, saldo 0, 1 gol; t2 venceu o confronto direto.
    const matches: GroupStandingMatch[] = [
      {
        homeTeamId: 't2',
        awayTeamId: 't1',
        result: { homeGoals: 1, awayGoals: 0 },
      },
      {
        homeTeamId: 't1',
        awayTeamId: 't3',
        result: { homeGoals: 1, awayGoals: 0 },
      },
      {
        homeTeamId: 't4',
        awayTeamId: 't2',
        result: { homeGoals: 1, awayGoals: 0 },
      },
    ];

    const standings = computeGroupStandings(teams, matches);
    const order = standings.map((s) => s.teamId);

    expect(order.indexOf('t2')).toBeLessThan(order.indexOf('t1'));
  });

  it('usa sorteio estável quando o confronto direto também empata', () => {
    const matches: GroupStandingMatch[] = [
      {
        homeTeamId: 't1',
        awayTeamId: 't2',
        result: { homeGoals: 1, awayGoals: 1 },
      },
    ];

    const first = computeGroupStandings(teams, matches).map((s) => s.teamId);
    const second = computeGroupStandings([...teams].reverse(), matches).map(
      (s) => s.teamId,
    );

    expect(first).toEqual(second);
  });
});
