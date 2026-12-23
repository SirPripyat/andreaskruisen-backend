import { Injectable } from '@nestjs/common';
import { TournamentFormat } from '../../../generated/prisma/client';
import { MVP_BALLOT_POINTS, rankBallots } from '../../mvp-elections/utils';
import { TournamentsRepository } from '../tournaments.repository';
import {
  HallOfFameEdition,
  HallOfFameMvp,
  HallOfFamePlayers,
  TeamOwner,
} from '../types';
import {
  buildDecisiveScorers,
  buildGoalContributions,
  buildGoldenBoots,
  collectPlayerIds,
  collectTeamsById,
  findHatTricks,
  toPlayerOption,
  toPlayerSummary,
} from '../utils';
import { LoadHallOfFameEditionsUseCase } from './load-hall-of-fame-editions.use-case';

const GOAL_CONTRIBUTIONS_LIMIT = 20;
const DECISIVE_SCORERS_LIMIT = 20;

@Injectable()
export class GetHallOfFamePlayersUseCase {
  constructor(
    private readonly tournamentsRepository: TournamentsRepository,
    private readonly loadHallOfFameEditionsUseCase: LoadHallOfFameEditionsUseCase,
  ) {}

  async execute(
    seasonId: string,
    format: TournamentFormat,
  ): Promise<HallOfFamePlayers> {
    const { editions, ownerByTeamId } =
      await this.loadHallOfFameEditionsUseCase.execute(seasonId, format);

    const players = await this.tournamentsRepository.findPlayersByIds(
      collectPlayerIds(editions),
    );
    const lookup = {
      playerById: new Map(
        players.map((player) => [player.id, toPlayerOption(player)]),
      ),
      teamById: collectTeamsById(editions),
    };

    return {
      goalContributions: buildGoalContributions(
        editions,
        lookup,
        GOAL_CONTRIBUTIONS_LIMIT,
      ),
      hatTricks: findHatTricks(editions, lookup, ownerByTeamId),
      goldenBoots: buildGoldenBoots(editions, lookup),
      decisiveGoals: buildDecisiveScorers(
        editions,
        format,
        lookup,
        DECISIVE_SCORERS_LIMIT,
      ),
      mvps: await this.buildMvps(editions, ownerByTeamId),
    };
  }

  // Craque eleito de cada edição, na ordem das edições. Edição sem eleição
  // encerrada (ou sem indicados) fica de fora.
  private async buildMvps(
    editions: HallOfFameEdition[],
    ownerByTeamId: Map<string, TeamOwner>,
  ): Promise<HallOfFameMvp[]> {
    const elections = await this.tournamentsRepository.findClosedMvpElections(
      editions.map((edition) => edition.tournament.id),
    );
    const electionByTournament = new Map(
      elections.map((election) => [election.tournamentId, election]),
    );

    return editions.flatMap((edition) => {
      const election = electionByTournament.get(edition.tournament.id);
      if (!election) return [];

      const [winnerRow] = rankBallots(election.candidates, election.votes);
      const winner = election.candidates.find(
        (candidate) => candidate.id === winnerRow?.candidateId,
      );
      if (!winner || !winnerRow) return [];

      const voters = new Set(election.votes.map((vote) => vote.userId)).size;
      return [
        {
          tournament: edition.tournament,
          player: toPlayerOption(toPlayerSummary(winner.player)),
          team: winner.team,
          owner: ownerByTeamId.get(winner.team.id) ?? null,
          points: winnerRow.points,
          maxPoints: voters * MVP_BALLOT_POINTS[0],
          firstVotes: winnerRow.firstVotes,
        },
      ];
    });
  }
}
