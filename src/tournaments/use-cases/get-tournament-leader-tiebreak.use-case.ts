import { Injectable } from '@nestjs/common';
import { TournamentsRepository } from '../tournaments.repository';
import {
  buildTeamProgress,
  compareTeamProgress,
  countMatchesPerTeam,
  GoalLeaderTiebreak,
} from '../utils';

// Desempate do ranking de artilheiros/assistências de um torneio: o time
// que foi mais longe e, depois, menos jogos do time (ver
// rankGoalLeaderRows). Byes e partidas ainda não jogadas não contam jogo.
@Injectable()
export class GetTournamentLeaderTiebreakUseCase {
  constructor(private readonly tournamentsRepository: TournamentsRepository) {}

  async execute(tournamentId: string): Promise<GoalLeaderTiebreak> {
    const phases =
      await this.tournamentsRepository.findPhasesWithMatches(tournamentId);

    const playedMatches = phases
      .flatMap((phase) => phase.matches)
      .flatMap((match) =>
        match.playedAt && match.awayTeam
          ? [{ homeTeamId: match.homeTeam.id, awayTeamId: match.awayTeam.id }]
          : [],
      );

    const progressByTeamId = buildTeamProgress(phases);

    return {
      matchesByTeam: countMatchesPerTeam(playedMatches),
      compareTeams: (teamIdA, teamIdB) =>
        compareTeamProgress(
          progressByTeamId.get(teamIdA),
          progressByTeamId.get(teamIdB),
        ),
    };
  }
}
