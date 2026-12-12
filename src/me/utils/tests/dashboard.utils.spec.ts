import { NegotiationResponseDTO } from 'src/negotiations/dto/response';
import { SeasonCampaign, TeamMatchResult } from 'src/teams/utils';
import { MyTournamentSummary, TeamSummary } from 'src/tournaments/types';
import {
  pickDashboardTournament,
  summarizeReceivedNegotiations,
  summarizeSquad,
  toDashboardCampaign,
  toPointsPercentage,
  toRecentForm,
} from '../dashboard.utils';

const negotiation = (id: string, status: NegotiationResponseDTO['status']) =>
  ({ id, status }) as NegotiationResponseDTO;

const team = (id: string): TeamSummary => ({
  id,
  name: id,
  crestUrl: `${id}.png`,
});

const tournament = (id: string, nextMatch: MyTournamentSummary['nextMatch']) =>
  ({
    id,
    name: id,
    format: 'LEAGUE',
    myStanding: null,
    nextMatch,
  }) as MyTournamentSummary;

const nextMatch = (
  homeTeam: TeamSummary,
  awayTeam: TeamSummary | null,
): MyTournamentSummary['nextMatch'] => ({
  id: 'match-1',
  phaseName: 'Fase de liga',
  groupLabel: null,
  round: 1,
  homeTeam,
  awayTeam,
});

describe('summarizeReceivedNegotiations', () => {
  it('conta só as pendentes e devolve as 2 mais recentes', () => {
    const result = summarizeReceivedNegotiations([
      negotiation('n1', 'PENDING'),
      negotiation('n2', 'ACCEPTED'),
      negotiation('n3', 'PENDING'),
      negotiation('n4', 'PENDING'),
      negotiation('n5', 'REJECTED'),
    ]);

    expect(result.pendingCount).toBe(3);
    expect(result.latestPending.map(({ id }) => id)).toEqual(['n1', 'n3']);
  });

  it('devolve zero pendentes quando não há nenhuma', () => {
    expect(
      summarizeReceivedNegotiations([negotiation('n1', 'ACCEPTED')]),
    ).toEqual({ pendingCount: 0, latestPending: [] });
  });
});

describe('summarizeSquad', () => {
  const players = [
    {
      name: 'Goleiro',
      photoUrl: 'goleiro.png',
      overallRating: 80,
      position: 'GOL' as const,
      isStarter: true,
    },
    {
      name: 'Zagueiro',
      photoUrl: 'zagueiro.png',
      overallRating: 75,
      position: 'ZAG' as const,
      isStarter: false,
    },
    {
      name: 'Lateral',
      photoUrl: 'lateral.png',
      overallRating: 78,
      position: 'LD' as const,
      isStarter: true,
    },
    {
      name: 'Atacante',
      photoUrl: 'atacante.png',
      overallRating: 90.4,
      position: 'ATA' as const,
      isStarter: true,
    },
  ];

  it('conta o elenco inteiro', () => {
    expect(summarizeSquad(players).playerCount).toBe(4);
  });

  it('calcula a média arredondada só dos titulares', () => {
    expect(summarizeSquad(players).startersAverageOverall).toBe(83);
  });

  it('usa o elenco inteiro na média quando não há titulares definidos', () => {
    const noStarters = players.map((player) => ({
      ...player,
      isStarter: false,
    }));

    expect(summarizeSquad(noStarters).startersAverageOverall).toBe(81);
  });

  it('calcula a média arredondada por setor, null pro setor vazio', () => {
    expect(summarizeSquad(players).averages).toEqual({
      GOL: 80,
      DEF: 77,
      MEI: null,
      ATA: 90,
    });
  });

  it('devolve o jogador de maior overall com nome, foto, overall e posição', () => {
    expect(summarizeSquad(players).topPlayer).toEqual({
      name: 'Atacante',
      photoUrl: 'atacante.png',
      overallRating: 90,
      position: 'ATA',
    });
  });

  it('lida com elenco vazio', () => {
    expect(summarizeSquad([])).toEqual({
      playerCount: 0,
      startersAverageOverall: null,
      averages: { GOL: null, DEF: null, MEI: null, ATA: null },
      topPlayer: null,
    });
  });
});

describe('pickDashboardTournament', () => {
  it('devolve null sem torneios', () => {
    expect(pickDashboardTournament([], 'mine')).toBeNull();
  });

  it('prioriza o torneio com próximo jogo e resolve mando e adversário', () => {
    const result = pickDashboardTournament(
      [
        tournament('t1', null),
        tournament('t2', nextMatch(team('rival'), team('mine'))),
      ],
      'mine',
    );

    expect(result?.id).toBe('t2');
    expect(result?.nextMatch).toEqual({
      id: 'match-1',
      phaseName: 'Fase de liga',
      isHome: false,
      opponent: team('rival'),
    });
  });

  it('marca jogo em casa quando o time é o mandante', () => {
    const result = pickDashboardTournament(
      [tournament('t1', nextMatch(team('mine'), team('rival')))],
      'mine',
    );

    expect(result?.nextMatch?.isHome).toBe(true);
    expect(result?.nextMatch?.opponent).toEqual(team('rival'));
  });

  it('cai no primeiro torneio quando nenhum tem próximo jogo', () => {
    const result = pickDashboardTournament(
      [tournament('t1', null), tournament('t2', null)],
      'mine',
    );

    expect(result?.id).toBe('t1');
    expect(result?.nextMatch).toBeNull();
  });

  it('não expõe próximo jogo quando é bye (sem adversário)', () => {
    const result = pickDashboardTournament(
      [tournament('t1', nextMatch(team('mine'), null))],
      'mine',
    );

    expect(result?.nextMatch).toBeNull();
  });
});

describe('toPointsPercentage', () => {
  const campaign = (games: number, pointsPercentage: number) =>
    ({ games, pointsPercentage }) as SeasonCampaign;

  it('arredonda o aproveitamento', () => {
    expect(toPointsPercentage(campaign(3, 66.6667))).toBe(67);
  });

  it('devolve null quando o time ainda não jogou', () => {
    expect(toPointsPercentage(campaign(0, 0))).toBeNull();
  });
});

describe('toRecentForm', () => {
  const match = (id: string, goalsFor: number, goalsAgainst: number) =>
    ({
      matchId: id,
      playedAt: new Date(),
      seasonId: 'season-1',
      opponent: team('rival'),
      goalsFor,
      goalsAgainst,
    }) as TeamMatchResult;

  it('pega os 5 mais recentes em ordem cronológica', () => {
    const newestFirst = [
      match('m6', 2, 0),
      match('m5', 1, 1),
      match('m4', 0, 1),
      match('m3', 3, 1),
      match('m2', 0, 0),
      match('m1', 1, 0),
    ];

    expect(toRecentForm(newestFirst).map(({ result }) => result)).toEqual([
      'E',
      'V',
      'D',
      'E',
      'V',
    ]);
  });

  it('traz resultado, adversário e placar de cada jogo', () => {
    expect(toRecentForm([match('m1', 3, 1)])).toEqual([
      { result: 'V', opponentName: 'rival', goalsFor: 3, goalsAgainst: 1 },
    ]);
  });

  it('devolve lista vazia quando o time não jogou', () => {
    expect(toRecentForm([])).toEqual([]);
  });
});

describe('toDashboardCampaign', () => {
  it('devolve jogos, V/E/D, gols e pontos, sem o aproveitamento', () => {
    expect(
      toDashboardCampaign({
        games: 5,
        wins: 3,
        draws: 1,
        losses: 1,
        goalsFor: 9,
        goalsAgainst: 4,
        points: 10,
        pointsPercentage: 66.67,
      }),
    ).toEqual({
      games: 5,
      wins: 3,
      draws: 1,
      losses: 1,
      goalsFor: 9,
      goalsAgainst: 4,
      points: 10,
    });
  });
});
