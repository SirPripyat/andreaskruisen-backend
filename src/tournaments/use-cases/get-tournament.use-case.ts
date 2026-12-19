import { Injectable } from '@nestjs/common';
import { Tournament } from '../../../generated/prisma/client';
import { SquadsRepository } from '../../squads/squads.repository';
import { TournamentsRepository } from '../tournaments.repository';
import {
  MatchupTeam,
  MatchWithTeams,
  MyTournamentCampaignDetail,
  PhaseSummary,
  TournamentDetail,
} from '../types';
import { readQualifiersPerGroup, toPhaseOverview } from '../utils';
import { FindTournamentOrThrowUseCase } from './find-tournament-or-throw.use-case';
import { GetChampionTeamIdUseCase } from './get-champion-team-id.use-case';
import { GetMyTournamentCampaignUseCase } from './get-my-tournament-campaign.use-case';
import { GetTournamentStatsUseCase } from './get-tournament-stats.use-case';

// GET /tournaments/:id — tudo que a tela de detalhe precisa pro topo da
// página numa chamada só: fases, estatísticas da fase atual (com o top 5
// da artilharia), o campeão e a campanha do time do usuário.
@Injectable()
export class GetTournamentUseCase {
  constructor(
    private readonly tournamentsRepository: TournamentsRepository,
    private readonly squadsRepository: SquadsRepository,
    private readonly findTournamentOrThrowUseCase: FindTournamentOrThrowUseCase,
    private readonly getTournamentStatsUseCase: GetTournamentStatsUseCase,
    private readonly getChampionTeamIdUseCase: GetChampionTeamIdUseCase,
    private readonly getMyTournamentCampaignUseCase: GetMyTournamentCampaignUseCase,
  ) {}

  async execute(
    tournamentId: string,
    userId: string,
  ): Promise<TournamentDetail> {
    const tournament =
      await this.findTournamentOrThrowUseCase.execute(tournamentId);

    const phaseOverview = toPhaseOverview(
      await this.tournamentsRepository.findPhasesWithByes(tournamentId),
    );
    const { currentPhase } = phaseOverview;

    const currentPhaseMatches = currentPhase
      ? await this.tournamentsRepository.findMatchesByPhase(currentPhase.id)
      : [];

    const [stats, champion, myCampaign] = await Promise.all([
      this.getTournamentStatsUseCase.execute(
        tournament,
        currentPhase,
        currentPhaseMatches,
      ),
      this.findChampion(tournament),
      this.findMyCampaign(
        tournament,
        currentPhase,
        currentPhaseMatches,
        userId,
      ),
    ]);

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
      ...stats,
      champion,
      myCampaign,
    };
  }

  private async findChampion(
    tournament: Tournament,
  ): Promise<MatchupTeam | null> {
    if (!tournament.finishedAt) return null;

    const teamId = await this.getChampionTeamIdUseCase.execute(tournament.id);
    if (!teamId) return null;

    const [[team], owners] = await Promise.all([
      this.tournamentsRepository.findTeamsByIds([teamId]),
      this.tournamentsRepository.findOwnersByTeamIds(
        [teamId],
        tournament.seasonId,
      ),
    ]);
    if (!team) return null;

    return { ...team, owner: owners.get(teamId) ?? null };
  }

  private async findMyCampaign(
    tournament: Tournament,
    currentPhase: PhaseSummary | null,
    currentPhaseMatches: MatchWithTeams[],
    userId: string,
  ): Promise<MyTournamentCampaignDetail | null> {
    const squad = await this.squadsRepository.findByUserAndSeason(
      userId,
      tournament.seasonId,
    );
    if (!squad) return null;

    const [isParticipating, [team]] = await Promise.all([
      this.tournamentsRepository.isTeamInTournament(
        tournament.id,
        squad.teamId,
      ),
      this.tournamentsRepository.findTeamsByIds([squad.teamId]),
    ]);
    if (!isParticipating || !team) return null;

    const campaign = await this.getMyTournamentCampaignUseCase.execute({
      tournament,
      currentPhase,
      currentPhaseMatches,
      teamId: squad.teamId,
    });

    return { team, ...campaign };
  }
}
