import { collectTeamsById } from '../hall-of-fame-editions.utils';
import {
  buildDecisiveScorers,
  buildGoalContributions,
  buildGoldenBoots,
  collectPlayerIds,
  findHatTricks,
} from '../hall-of-fame-players.utils';
import { knockoutEditions, owners, player } from './hall-of-fame.fixtures';

const lookup = {
  playerById: new Map(
    collectPlayerIds(knockoutEditions).map((id) => [id, player(id)]),
  ),
  teamById: collectTeamsById(knockoutEditions),
};

describe('hall da fama — jogadores', () => {
  it('G+A: soma gols e assistências, desempata por gols', () => {
    const ranking = buildGoalContributions(knockoutEditions, lookup, 3);

    expect(
      ranking.map(({ player, team, goals, assists, total }) => ({
        id: player.id,
        team: team.id,
        goals,
        assists,
        total,
      })),
    ).toEqual([
      { id: 'p9', team: 'twente', goals: 6, assists: 0, total: 6 },
      { id: 'p1', team: 'ajax', goals: 5, assists: 1, total: 6 },
      { id: 'p2', team: 'ajax', goals: 1, assists: 2, total: 3 },
    ]);
  });

  it('hat-tricks: 3+ gols numa partida, mais gols primeiro', () => {
    const hatTricks = findHatTricks(knockoutEditions, lookup, owners);

    expect(
      hatTricks.map((item) => [item.player.id, item.goals, item.match.matchId]),
    ).toEqual([
      ['p9', 4, 't2-s2'],
      ['p1', 3, 't1-f'],
    ]);
    expect(hatTricks[1].match.home.owner).toEqual({ id: 'leo', name: 'Leo' });
  });

  it('chuteira de ouro por edição, mais recente primeiro', () => {
    const boots = buildGoldenBoots(knockoutEditions, lookup);

    expect(
      boots.map((boot) => [
        boot.tournament.id,
        boot.leaders.map((leader) => [leader.player.id, leader.goals]),
      ]),
    ).toEqual([
      ['t2', [['p9', 4]]],
      ['t1', [['p1', 5]]],
    ]);
  });

  it('chuteira de ouro lista todos os empatados', () => {
    const [, t2] = knockoutEditions;
    const tied = {
      ...t2,
      phases: t2.phases.map((phase) => ({
        ...phase,
        matches: phase.matches.map((item) =>
          item.id === 't2-s2'
            ? { ...item, goals: item.goals.slice(0, 1) }
            : item,
        ),
      })),
    };

    expect(
      buildGoldenBoots([tied], lookup)[0].leaders.map((l) => l.player.id),
    ).toEqual(['p2', 'p9']);
  });

  it('gols decisivos: mata-mata e finais', () => {
    const scorers = buildDecisiveScorers(
      knockoutEditions,
      'KNOCKOUT',
      lookup,
      2,
    );

    expect(
      scorers.map((item) => [
        item.player.id,
        item.knockoutGoals,
        item.finalGoals,
      ]),
    ).toEqual([
      ['p9', 6, 1],
      ['p1', 5, 3],
    ]);
  });
});
