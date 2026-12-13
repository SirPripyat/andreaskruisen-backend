import { Injectable } from '@nestjs/common';
import { TournamentFormat } from '../../../generated/prisma/client';
import { TournamentsRepository } from '../tournaments.repository';
import { HallOfFame } from '../types';
import {
  buildPositionByPlayerId,
  countMatchesPerTeam,
  countTitlesPerTeam,
  GoalLeaderTiebreak,
  rankGoalLeaderRows,
  toHallOfFameLeaders,
} from '../utils';
import { GetChampionTeamIdUseCase } from './get-champion-team-id.use-case';
import { ResolveGoalLeadersUseCase } from './resolve-goal-leaders.use-case';

// Independente do TOP_STATS_LIMIT usado no ranking por torneio (ver
// GetTopScorersUseCase/GetTopAssistsUseCase): o hall da fama é histórico,
// por isso mostra mais nomes.
const HALL_OF_FAME_LIMIT = 20;

// Desempate do hall da fama: como não há uma posição única num conjunto de
// torneios, mais títulos do time no formato e, depois, menos jogos do time.
const buildHallOfFameTiebreak = (
  matchesPerTeam: Map<string, number>,
  titlesPerTeam: Map<string, number>,
): GoalLeaderTiebreak => ({
  matchesByTeam: matchesPerTeam,
  compareTeams: (teamIdA, teamIdB) =>
    (titlesPerTeam.get(teamIdB) ?? 0) - (titlesPerTeam.get(teamIdA) ?? 0),
});

// Artilheiros e assistentes da temporada, somados entre todos os torneios
// já encerrados daquele formato — ver findTopScorersByFormat/
// findTopAssistsByFormat (torneios em andamento não contam: o placar
// poderia mudar antes de virar estatística histórica).
@Injectable()
export class GetHallOfFameUseCase {
  constructor(
    private readonly tournamentsRepository: TournamentsRepository,
    private readonly resolveGoalLeadersUseCase: ResolveGoalLeadersUseCase,
    private readonly getChampionTeamIdUseCase: GetChampionTeamIdUseCase,
  ) {}

  async execute(
    seasonId: string,
    format: TournamentFormat,
  ): Promise<HallOfFame> {
    // Precisa vir antes do Promise.all: é o torneio que o ranking
    // "anterior" vai excluir, pra medir o efeito dele no ranking atual
    // (ver GoalLeader.positionChange).
    const latestFinishedTournamentId =
      await this.tournamentsRepository.findLatestFinishedTournamentIdByFormat(
        seasonId,
        format,
      );

    const [
      scorerRows,
      assistRows,
      playedMatchTeams,
      tournamentIds,
      previousScorerRows,
      previousAssistRows,
      previousPlayedMatchTeams,
    ] = await Promise.all([
      this.tournamentsRepository.findTopScorersByFormat(seasonId, format),
      this.tournamentsRepository.findTopAssistsByFormat(seasonId, format),
      this.tournamentsRepository.findPlayedMatchTeamsByFormat(seasonId, format),
      this.tournamentsRepository.findFinishedTournamentIdsByFormat(
        seasonId,
        format,
      ),
      latestFinishedTournamentId
        ? this.tournamentsRepository.findTopScorersByFormat(
            seasonId,
            format,
            latestFinishedTournamentId,
          )
        : Promise.resolve([]),
      latestFinishedTournamentId
        ? this.tournamentsRepository.findTopAssistsByFormat(
            seasonId,
            format,
            latestFinishedTournamentId,
          )
        : Promise.resolve([]),
      latestFinishedTournamentId
        ? this.tournamentsRepository.findPlayedMatchTeamsByFormat(
            seasonId,
            format,
            latestFinishedTournamentId,
          )
        : Promise.resolve([]),
    ]);

    const championTeamIds = await Promise.all(
      tournamentIds.map((tournamentId) =>
        this.getChampionTeamIdUseCase.execute(tournamentId),
      ),
    );

    const matchesPerTeam = countMatchesPerTeam(playedMatchTeams);
    const titlesPerTeam = countTitlesPerTeam(championTeamIds);
    const tiebreak = buildHallOfFameTiebreak(matchesPerTeam, titlesPerTeam);

    // O ranking "anterior" desempata com os jogos e títulos de antes do
    // último torneio, senão o sobe/desce mudaria só por causa do desempate.
    const previousTiebreak = buildHallOfFameTiebreak(
      countMatchesPerTeam(previousPlayedMatchTeams),
      countTitlesPerTeam(
        championTeamIds.filter(
          (_, index) => tournamentIds[index] !== latestFinishedTournamentId,
        ),
      ),
    );

    const [topScorers, topAssists] = await Promise.all([
      this.resolveGoalLeadersUseCase.execute(
        rankGoalLeaderRows(scorerRows, tiebreak, HALL_OF_FAME_LIMIT),
      ),
      this.resolveGoalLeadersUseCase.execute(
        rankGoalLeaderRows(assistRows, tiebreak, HALL_OF_FAME_LIMIT),
      ),
    ]);

    const previousScorerPositions = buildPositionByPlayerId(
      rankGoalLeaderRows(previousScorerRows, previousTiebreak),
    );
    const previousAssistPositions = buildPositionByPlayerId(
      rankGoalLeaderRows(previousAssistRows, previousTiebreak),
    );

    return {
      topScorers: toHallOfFameLeaders(
        topScorers,
        matchesPerTeam,
        titlesPerTeam,
        previousScorerPositions,
      ),
      topAssists: toHallOfFameLeaders(
        topAssists,
        matchesPerTeam,
        titlesPerTeam,
        previousAssistPositions,
      ),
    };
  }
}
