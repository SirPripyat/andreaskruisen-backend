import { Injectable } from '@nestjs/common';
import { TournamentFormat } from '../../../generated/prisma/client';
import { TournamentsRepository } from '../tournaments.repository';
import { HallOfFamePlayers } from '../types';
import {
  buildDecisiveScorers,
  buildGoalContributions,
  buildGoldenBoots,
  collectPlayerIds,
  collectTeamsById,
  findHatTricks,
  toPlayerOption,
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
    };
  }
}
