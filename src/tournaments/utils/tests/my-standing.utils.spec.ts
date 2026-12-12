import { MatchWithTeams } from '../../types';
import {
  resolveGroupStatus,
  resolveKnockoutStatus,
} from '../my-standing.utils';

const team = (id: string) => ({ id, name: id, crestUrl: `${id}.png` });

const match = (data: Partial<MatchWithTeams> = {}): MatchWithTeams => ({
  id: 'match-1',
  groupLabel: null,
  round: null,
  playedAt: new Date('2026-01-01'),
  goalScorerTeamIds: [],
  penalties: null,
  homeTeam: team('home'),
  awayTeam: team('away'),
  ...data,
});

describe('resolveKnockoutStatus', () => {
  it('segue vivo quando a partida ainda não foi jogada', () => {
    expect(
      resolveKnockoutStatus('home', match({ playedAt: null }), false),
    ).toBe('ALIVE');
  });

  it('segue vivo no bye', () => {
    expect(
      resolveKnockoutStatus('home', match({ awayTeam: null }), false),
    ).toBe('ALIVE');
  });

  it('segue vivo quando vence fora da final', () => {
    expect(
      resolveKnockoutStatus(
        'away',
        match({ goalScorerTeamIds: ['away', 'away', 'home'] }),
        false,
      ),
    ).toBe('ALIVE');
  });

  it('é eliminado quando perde', () => {
    expect(
      resolveKnockoutStatus(
        'home',
        match({ goalScorerTeamIds: ['away'] }),
        false,
      ),
    ).toBe('ELIMINATED');
  });

  it('decide pelos pênaltis quando o placar empata', () => {
    const tied = match({
      goalScorerTeamIds: ['home', 'away'],
      penalties: { homeScore: 3, awayScore: 4, winnerTeamId: 'away' },
    });

    expect(resolveKnockoutStatus('home', tied, false)).toBe('ELIMINATED');
    expect(resolveKnockoutStatus('away', tied, false)).toBe('ALIVE');
  });

  it('é campeão quando vence a final', () => {
    expect(
      resolveKnockoutStatus(
        'home',
        match({ goalScorerTeamIds: ['home'] }),
        true,
      ),
    ).toBe('CHAMPION');
  });
});

describe('resolveGroupStatus', () => {
  const base = {
    position: 1,
    hasLaterPhase: false,
    format: 'GROUP_STAGE_KNOCKOUT' as const,
    finished: false,
  };

  it('segue vivo enquanto a fase de grupos está em andamento', () => {
    expect(resolveGroupStatus(base)).toBe('ALIVE');
  });

  it('é eliminado quando já existe fase seguinte sem o time', () => {
    expect(resolveGroupStatus({ ...base, hasLaterPhase: true })).toBe(
      'ELIMINATED',
    );
  });

  it('é campeão quando termina em 1º numa LEAGUE encerrada', () => {
    expect(
      resolveGroupStatus({ ...base, format: 'LEAGUE', finished: true }),
    ).toBe('CHAMPION');
  });

  it('só terminou quando fica fora do 1º numa LEAGUE encerrada', () => {
    expect(
      resolveGroupStatus({
        ...base,
        position: 3,
        format: 'LEAGUE',
        finished: true,
      }),
    ).toBe('FINISHED');
  });

  it('segue vivo numa LEAGUE ainda não encerrada', () => {
    expect(resolveGroupStatus({ ...base, format: 'LEAGUE' })).toBe('ALIVE');
  });
});
