import { Injectable, NotFoundException } from '@nestjs/common';
import { Tournament } from '../../../generated/prisma/client';
import { SquadsRepository } from '../../squads/squads.repository';
import { TournamentsRepository } from '../tournaments.repository';
import { MyTournamentSummary } from '../types';
import { readQualifiersPerGroup, toPhaseOverview } from '../utils';
import { GetMyTournamentCampaignUseCase } from './get-my-tournament-campaign.use-case';

// Torneios em que o meu time tem squad, com minha situação e meu próximo
// confronto já resolvidos (ver GetMyTournamentCampaignUseCase) — pro card
// de torneios do dashboard (GET /me/dashboard). A listagem de torneios usa
// GET /tournaments, que traz os mesmos dados em cada item.
@Injectable()
export class ListMyTournamentsUseCase {
  constructor(
    private readonly tournamentsRepository: TournamentsRepository,
    private readonly squadsRepository: SquadsRepository,
    private readonly getMyTournamentCampaignUseCase: GetMyTournamentCampaignUseCase,
  ) {}

  async execute(
    seasonId: string,
    userId: string,
  ): Promise<MyTournamentSummary[]> {
    const squad = await this.squadsRepository.findByUserAndSeason(
      userId,
      seasonId,
    );

    if (!squad)
      throw new NotFoundException(
        'Você ainda não escolheu um time nessa temporada',
      );

    const tournaments = await this.tournamentsRepository.findByTeamAndSeason(
      seasonId,
      squad.teamId,
    );

    return Promise.all(
      tournaments.map((tournament) =>
        this.buildSummary(tournament, squad.teamId),
      ),
    );
  }

  private async buildSummary(
    tournament: Tournament,
    teamId: string,
  ): Promise<MyTournamentSummary> {
    const phaseOverview = toPhaseOverview(
      await this.tournamentsRepository.findPhasesWithByes(tournament.id),
    );
    const { currentPhase } = phaseOverview;
    const currentPhaseMatches = currentPhase
      ? await this.tournamentsRepository.findMatchesByPhase(currentPhase.id)
      : [];

    const campaign = await this.getMyTournamentCampaignUseCase.execute({
      tournament,
      currentPhase,
      currentPhaseMatches,
      teamId,
    });

    return {
      id: tournament.id,
      seasonId: tournament.seasonId,
      name: tournament.name,
      format: tournament.format,
      maxTeams: tournament.maxTeams,
      createdAt: tournament.createdAt,
      finishedAt: tournament.finishedAt,
      ...phaseOverview,
      qualifiersPerGroup: readQualifiersPerGroup(tournament),
      ...campaign,
    };
  }
}
