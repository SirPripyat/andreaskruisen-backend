import {
  buildAttackDefenseByEdition,
  buildHallOfFameCampaigns,
  buildOwnerRecords,
} from '../hall-of-fame-campaigns.utils';
import { buildHallOfFameRecords } from '../hall-of-fame-records.utils';
import {
  knockoutEditions,
  leagueEdition,
  owners,
} from './hall-of-fame.fixtures';

describe('buildHallOfFameRecords', () => {
  const records = buildHallOfFameRecords(knockoutEditions, owners, 2);

  it('maior goleada pela diferença de gols', () => {
    expect(records.biggestWins.map((item) => item.matchId)).toEqual([
      't2-s2',
      't1-f',
    ]);
  });

  it('jogo com mais gols desempata pela diferença', () => {
    expect(
      records.highestScoringMatches.map((item) => [
        item.matchId,
        item.homeGoals + item.awayGoals,
      ]),
    ).toEqual([
      ['t2-s2', 4],
      ['t1-f', 4],
    ]);
  });

  it('rei dos pênaltis por dono, sem time de CPU', () => {
    expect(records.penaltyKings).toEqual([
      {
        owner: { id: 'leo', name: 'Leo' },
        shootoutsWon: 1,
        shootoutsPlayed: 1,
      },
      {
        owner: { id: 'bia', name: 'Bia' },
        shootoutsWon: 1,
        shootoutsPlayed: 2,
      },
    ]);
  });
});

describe('hall da fama — campanhas', () => {
  it('melhor campanha de fase de grupos por pontos', () => {
    const campaigns = buildHallOfFameCampaigns([leagueEdition], owners, 1);

    expect(campaigns.bestGroupCampaignsByPoints).toHaveLength(1);
    expect(campaigns.bestGroupCampaignsByPoints[0]).toMatchObject({
      team: { id: 'ajax' },
      owner: { id: 'leo' },
      tournament: { id: 'l1' },
      standing: { points: 6, goalDifference: 3, position: 1 },
    });
  });

  it('mata-mata puro não tem campanha de fase de grupos', () => {
    expect(
      buildHallOfFameCampaigns(knockoutEditions, owners, 5)
        .bestGroupCampaignsByPoints,
    ).toEqual([]);
  });

  it('melhor ataque e defesa por média, ignorando quem jogou pouco', () => {
    const [t2] = buildAttackDefenseByEdition(knockoutEditions, owners);

    // t2: ajax 1x0, 0x0 (2 jogos, 1 GF, 0 GA); twente 4x0, 0x0 (2 jogos,
    // 4 GF, 0 GA); psv e az com 1 jogo cada — elegíveis (mín. 1).
    expect(t2.tournament.id).toBe('t2');
    expect(t2.bestAttack).toMatchObject({ team: { id: 'twente' }, average: 2 });
    expect(t2.bestDefense?.average).toBe(0);
  });

  it('aproveitamento do dono soma todas as edições; pênaltis = empate', () => {
    const [leo, bia, caio] = buildOwnerRecords(knockoutEditions, owners);

    expect(leo).toEqual({
      owner: { id: 'leo', name: 'Leo' },
      editions: 2,
      played: 4,
      wins: 3,
      draws: 1,
      losses: 0,
      goalsFor: 6,
      goalsAgainst: 1,
      goalDifference: 5,
      points: 10,
      winPercentage: 83.3,
    });
    expect(bia).toMatchObject({ played: 4, wins: 1, draws: 2, losses: 1 });
    expect(caio).toMatchObject({ played: 2, wins: 0, losses: 2 });
  });
});
