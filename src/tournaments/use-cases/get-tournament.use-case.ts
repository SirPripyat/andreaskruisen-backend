import { Injectable } from '@nestjs/common';
import { TournamentsRepository } from '../tournaments.repository';
import { TournamentDetail } from '../types';
import { readQualifiersPerGroup, toPhaseOverview } from '../utils';
import { FindTournamentOrThrowUseCase } from './find-tournament-or-throw.use-case';
import { GetTournamentStatsUseCase } from './get-tournament-stats.use-case';

@Injectable()
export class GetTournamentUseCase {
  constructor(
    private readonly tournamentsRepository: TournamentsRepository,
    private readonly findTournamentOrThrowUseCase: FindTournamentOrThrowUseCase,
    private readonly getTournamentStatsUseCase: GetTournamentStatsUseCase,
  ) {}

  async execute(tournamentId: string): Promise<TournamentDetail> {
    const tournament =
      await this.findTournamentOrThrowUseCase.execute(tournamentId);

    const phaseOverview = toPhaseOverview(
      await this.tournamentsRepository.findPhasesWithByes(tournamentId),
    );

    const stats = await this.getTournamentStatsUseCase.execute(
      tournament,
      phaseOverview.currentPhase,
    );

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
    };
  }
}
