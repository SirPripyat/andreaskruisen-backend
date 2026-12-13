import { Injectable } from '@nestjs/common';
import { TournamentsRepository } from '../tournaments.repository';
import { GoalLeader } from '../types';
import { rankGoalLeaderRows } from '../utils';
import { FindTournamentOrThrowUseCase } from './find-tournament-or-throw.use-case';
import { GetTournamentLeaderTiebreakUseCase } from './get-tournament-leader-tiebreak.use-case';
import { ResolveGoalLeadersUseCase } from './resolve-goal-leaders.use-case';

const TOP_STATS_LIMIT = 10;

@Injectable()
export class GetTopScorersUseCase {
  constructor(
    private readonly tournamentsRepository: TournamentsRepository,
    private readonly findTournamentOrThrowUseCase: FindTournamentOrThrowUseCase,
    private readonly getTournamentLeaderTiebreakUseCase: GetTournamentLeaderTiebreakUseCase,
    private readonly resolveGoalLeadersUseCase: ResolveGoalLeadersUseCase,
  ) {}

  async execute(tournamentId: string): Promise<GoalLeader[]> {
    await this.findTournamentOrThrowUseCase.execute(tournamentId);

    const [topScorers, tiebreak] = await Promise.all([
      this.tournamentsRepository.findTopScorers(tournamentId),
      this.getTournamentLeaderTiebreakUseCase.execute(tournamentId),
    ]);

    return this.resolveGoalLeadersUseCase.execute(
      rankGoalLeaderRows(topScorers, tiebreak, TOP_STATS_LIMIT),
    );
  }
}
