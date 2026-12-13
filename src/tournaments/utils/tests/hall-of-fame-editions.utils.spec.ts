import {
  buildChampionGallery,
  buildTitleRankings,
  resolveEditionPodium,
} from '../hall-of-fame-editions.utils';
import {
  edition,
  goal,
  knockoutEditions,
  knockoutPhase,
  leagueEdition,
  match,
  owners,
} from './hall-of-fame.fixtures';

describe('resolveEditionPodium', () => {
  it('mata-mata: campeão, vice e semifinalistas a partir da final', () => {
    const podium = resolveEditionPodium(knockoutEditions[0], 'KNOCKOUT');

    expect(podium.championTeamId).toBe('ajax');
    expect(podium.runnerUpTeamId).toBe('twente');
    expect(podium.semifinalTeamIds.sort()).toEqual(['az', 'psv']);
    expect(podium.finalMatch?.id).toBe('t1-f');
  });

  it('final decidida nos pênaltis usa o vencedor da disputa', () => {
    const podium = resolveEditionPodium(knockoutEditions[1], 'KNOCKOUT');

    expect(podium.championTeamId).toBe('ajax');
    expect(podium.runnerUpTeamId).toBe('twente');
  });

  it('liga: campeão e vice vêm da tabela, sem final nem semifinal', () => {
    const podium = resolveEditionPodium(leagueEdition, 'LEAGUE');

    expect(podium.championTeamId).toBe('ajax');
    expect(podium.runnerUpTeamId).toBe('twente');
    expect(podium.semifinalTeamIds).toEqual([]);
    expect(podium.finalMatch).toBeNull();
  });

  it('final direta (sem fase anterior) não tem semifinalistas', () => {
    const podium = resolveEditionPodium(
      edition('t3', '2026-04-01', [
        knockoutPhase(1, 'Final', [
          match('f', 'ajax', 'psv', [goal('psv', 'p5')]),
        ]),
      ]),
      'KNOCKOUT',
    );

    expect(podium.championTeamId).toBe('psv');
    expect(podium.semifinalTeamIds).toEqual([]);
  });

  it('edição sem fases não tem pódio', () => {
    expect(
      resolveEditionPodium(edition('t4', '2026-04-01', []), 'KNOCKOUT'),
    ).toEqual({
      championTeamId: null,
      runnerUpTeamId: null,
      semifinalTeamIds: [],
      finalMatch: null,
    });
  });
});

describe('buildChampionGallery', () => {
  it('lista as edições da mais recente pra mais antiga, com dono e final', () => {
    const gallery = buildChampionGallery(knockoutEditions, 'KNOCKOUT', owners);

    expect(gallery.map((entry) => entry.tournament.id)).toEqual(['t2', 't1']);
    expect(gallery[0].champion).toEqual({
      team: { id: 'ajax', name: 'ajax', crestUrl: '' },
      owner: { id: 'leo', name: 'Leo' },
    });
    expect(gallery[0].final?.penalties?.winnerTeamId).toBe('ajax');
    expect(gallery[1].final).toMatchObject({
      phaseName: 'Final',
      homeGoals: 3,
      awayGoals: 1,
      penalties: null,
    });
  });
});

describe('buildTitleRankings', () => {
  const rankings = buildTitleRankings(knockoutEditions, 'KNOCKOUT', owners);

  it('ranking por dono soma títulos, vices e semifinais e ignora CPU', () => {
    expect(rankings.byOwner).toEqual([
      {
        owner: { id: 'leo', name: 'Leo' },
        titles: 2,
        runnerUps: 0,
        semifinals: 0,
      },
      {
        owner: { id: 'bia', name: 'Bia' },
        titles: 0,
        runnerUps: 2,
        semifinals: 0,
      },
      {
        owner: { id: 'caio', name: 'Caio' },
        titles: 0,
        runnerUps: 0,
        semifinals: 2,
      },
    ]);
  });

  it('ranking por clube inclui time de CPU com owner null', () => {
    const az = rankings.byTeam.find((entry) => entry.team.id === 'az');

    expect(rankings.byTeam[0].team.id).toBe('ajax');
    expect(az).toMatchObject({ owner: null, semifinals: 2 });
  });

  it('detecta bicampeonato consecutivo', () => {
    expect(rankings.streaks).toHaveLength(1);
    expect(rankings.streaks[0]).toMatchObject({
      team: { id: 'ajax' },
      length: 2,
    });
    expect(rankings.streaks[0].tournaments.map((t) => t.id)).toEqual([
      't1',
      't2',
    ]);
  });

  it('título intercalado não conta como sequência', () => {
    const [t1, t2] = knockoutEditions;
    const psvTitle = edition('t-psv', '2026-01-20', [
      knockoutPhase(1, 'Final', [
        match('f', 'psv', 'ajax', [goal('psv', 'p5')]),
      ]),
    ]);

    expect(
      buildTitleRankings([t1, psvTitle, t2], 'KNOCKOUT', owners).streaks,
    ).toEqual([]);
  });
});
