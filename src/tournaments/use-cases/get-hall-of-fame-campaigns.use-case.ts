import { Injectable } from '@nestjs/common';
import { TournamentFormat } from '../../../generated/prisma/client';
import { HallOfFameCampaigns } from '../types';
import { buildHallOfFameCampaigns } from '../utils';
import { LoadHallOfFameEditionsUseCase } from './load-hall-of-fame-editions.use-case';

const GROUP_CAMPAIGNS_LIMIT = 5;

@Injectable()
export class GetHallOfFameCampaignsUseCase {
  constructor(
    private readonly loadHallOfFameEditionsUseCase: LoadHallOfFameEditionsUseCase,
  ) {}

  async execute(
    seasonId: string,
    format: TournamentFormat,
  ): Promise<HallOfFameCampaigns> {
    const { editions, ownerByTeamId } =
      await this.loadHallOfFameEditionsUseCase.execute(seasonId, format);

    return buildHallOfFameCampaigns(
      editions,
      ownerByTeamId,
      GROUP_CAMPAIGNS_LIMIT,
    );
  }
}
