import { TeamMatchRow, toTeamMatchListItem } from '../team-matches.utils';

const team = (id: string) => ({ id, name: id, crestUrl: `${id}.png` });

const row = (data: Partial<TeamMatchRow> = {}): TeamMatchRow => ({
  id: 'match-1',
  playedAt: new Date('2026-01-01'),
  groupLabel: null,
  round: null,
  homeTeamId: 'home',
  awayTeamId: 'away',
  penaltyHomeScore: null,
  penaltyAwayScore: null,
  penaltyWinnerTeamId: null,
  homeTeam: team('home'),
  awayTeam: team('away'),
  goals: [],
  phase: {
    id: 'phase-1',
    type: 'KNOCKOUT',
    order: 1,
    name: 'Final',
    tournament: {
      id: 'tournament-1',
      name: 'Copa',
      format: 'KNOCKOUT',
      seasonId: 'season-1',
    },
  },
  ...data,
});

describe('toTeamMatchListItem', () => {
  it('resolve gols pró/contra e vitória do ponto de vista do mandante', () => {
    const item = toTeamMatchListItem(
      'home',
      row({
        goals: [{ teamId: 'home' }, { teamId: 'home' }, { teamId: 'away' }],
      }),
    );

    expect(item).toMatchObject({
      isHome: true,
      opponent: team('away'),
      goalsFor: 2,
      goalsAgainst: 1,
      result: 'V',
    });
  });

  it('resolve do ponto de vista do visitante', () => {
    const item = toTeamMatchListItem(
      'away',
      row({
        goals: [{ teamId: 'home' }, { teamId: 'home' }, { teamId: 'away' }],
      }),
    );

    expect(item).toMatchObject({
      isHome: false,
      opponent: team('home'),
      goalsFor: 1,
      goalsAgainst: 2,
      result: 'D',
    });
  });

  it('retorna placar e resultado null quando a partida não foi jogada', () => {
    const item = toTeamMatchListItem('home', row({ playedAt: null }));

    expect(item).toMatchObject({
      goalsFor: null,
      goalsAgainst: null,
      result: null,
    });
  });

  it('separa o torneio da fase e mantém os pênaltis', () => {
    const item = toTeamMatchListItem(
      'home',
      row({
        goals: [{ teamId: 'home' }, { teamId: 'away' }],
        penaltyHomeScore: 4,
        penaltyAwayScore: 3,
        penaltyWinnerTeamId: 'home',
      }),
    );

    expect(item.result).toBe('E');
    expect(item.penalties).toEqual({
      homeScore: 4,
      awayScore: 3,
      winnerTeamId: 'home',
    });
    expect(item.tournament).toEqual({
      id: 'tournament-1',
      name: 'Copa',
      format: 'KNOCKOUT',
      seasonId: 'season-1',
    });
    expect(item.phase).toEqual({
      id: 'phase-1',
      type: 'KNOCKOUT',
      order: 1,
      name: 'Final',
    });
  });
});
