import { Injectable } from '@nestjs/common';
import { ListNegotiationsUseCase } from 'src/negotiations/use-cases';
import { TeamsRepository } from 'src/teams/teams.repository';
import { computeSeasonCampaign } from 'src/teams/utils';
import { ListMyTournamentsUseCase } from 'src/tournaments/use-cases';
import { ListTransfersUseCase } from 'src/transfers/use-cases';
import { GetDashboardResponseDTO } from '../dto';
import { MeRepository } from '../me.repository';
import {
  DASHBOARD_PREVIEW_LIMIT,
  pickDashboardTournament,
  summarizeReceivedNegotiations,
  summarizeSquad,
  toDashboardCampaign,
  toPointsPercentage,
  toRecentForm,
  UPCOMING_MATCHES_LIMIT,
} from '../utils';

@Injectable()
export class GetDashboardUseCase {
  constructor(
    private readonly meRepository: MeRepository,
    private readonly teamsRepository: TeamsRepository,
    private readonly listMyTournamentsUseCase: ListMyTournamentsUseCase,
    private readonly listNegotiationsUseCase: ListNegotiationsUseCase,
    private readonly listTransfersUseCase: ListTransfersUseCase,
  ) {}

  async execute(
    userId: string,
    seasonId: string,
  ): Promise<GetDashboardResponseDTO> {
    const team = await this.meRepository.findDashboardTeam(userId, seasonId);

    if (!team) return { hasTeam: false };

    const teamId = team.id;

    const [
      matches,
      squadPlayers,
      tournaments,
      receivedNegotiations,
      transfers,
      nextMatches,
    ] = await Promise.all([
      this.teamsRepository.findPlayedMatchesForTeam(teamId),
      this.meRepository.findDashboardSquadPlayers(teamId, seasonId),
      this.listMyTournamentsUseCase.execute(seasonId, userId),
      this.listNegotiationsUseCase.execute(seasonId, userId, 'received'),
      this.listTransfersUseCase.execute(seasonId, { teamId }),
      this.meRepository.findUpcomingMatches(
        teamId,
        seasonId,
        UPCOMING_MATCHES_LIMIT,
      ),
    ]);

    const seasonCampaign = computeSeasonCampaign(matches, seasonId);

    return {
      hasTeam: true,
      team: {
        ...team,
        pointsPercentage: toPointsPercentage(seasonCampaign),
        campaign: toDashboardCampaign(seasonCampaign),
        lastMatches: toRecentForm(matches),
      },
      negotiations: summarizeReceivedNegotiations(receivedNegotiations),
      squad: summarizeSquad(squadPlayers),
      tournament: pickDashboardTournament(tournaments, teamId),
      nextMatches,
      market: {
        latestTransfers: transfers.slice(0, DASHBOARD_PREVIEW_LIMIT),
      },
    };
  }
}
