import { Injectable } from '@nestjs/common';
import { TournamentFormat } from '../../../generated/prisma/client';
import { TournamentsRepository } from '../tournaments.repository';
import { HallOfFameEdition, TeamOwner } from '../types';
import { collectTeamsById } from '../utils';

// Base comum dos endpoints de hall da fama: torneios encerrados do formato
// na temporada (torneio em andamento não conta, o placar ainda pode mudar)
// e o dono de cada time que aparece neles.
@Injectable()
export class LoadHallOfFameEditionsUseCase {
  constructor(private readonly tournamentsRepository: TournamentsRepository) {}

  async execute(
    seasonId: string,
    format: TournamentFormat,
  ): Promise<{
    editions: HallOfFameEdition[];
    ownerByTeamId: Map<string, TeamOwner>;
  }> {
    const editions = await this.tournamentsRepository.findHallOfFameEditions(
      seasonId,
      format,
    );
    const ownerByTeamId = await this.tournamentsRepository.findOwnersByTeamIds(
      [...collectTeamsById(editions).keys()],
      seasonId,
    );

    return { editions, ownerByTeamId };
  }
}
