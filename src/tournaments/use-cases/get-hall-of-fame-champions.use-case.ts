import { Injectable } from '@nestjs/common';
import { TournamentFormat } from '../../../generated/prisma/client';
import { HallOfFameChampionEdition } from '../types';
import { buildChampionGallery } from '../utils';
import { LoadHallOfFameEditionsUseCase } from './load-hall-of-fame-editions.use-case';

@Injectable()
export class GetHallOfFameChampionsUseCase {
  constructor(
    private readonly loadHallOfFameEditionsUseCase: LoadHallOfFameEditionsUseCase,
  ) {}

  async execute(
    seasonId: string,
    format: TournamentFormat,
  ): Promise<HallOfFameChampionEdition[]> {
    const { editions, ownerByTeamId } =
      await this.loadHallOfFameEditionsUseCase.execute(seasonId, format);

    return buildChampionGallery(editions, format, ownerByTeamId);
  }
}
