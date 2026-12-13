import { Injectable } from '@nestjs/common';
import { TournamentFormat } from '../../../generated/prisma/client';
import { HallOfFameTitles } from '../types';
import { buildTitleRankings } from '../utils';
import { LoadHallOfFameEditionsUseCase } from './load-hall-of-fame-editions.use-case';

@Injectable()
export class GetHallOfFameTitlesUseCase {
  constructor(
    private readonly loadHallOfFameEditionsUseCase: LoadHallOfFameEditionsUseCase,
  ) {}

  async execute(
    seasonId: string,
    format: TournamentFormat,
  ): Promise<HallOfFameTitles> {
    const { editions, ownerByTeamId } =
      await this.loadHallOfFameEditionsUseCase.execute(seasonId, format);

    return buildTitleRankings(editions, format, ownerByTeamId);
  }
}
