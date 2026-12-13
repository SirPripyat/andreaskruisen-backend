import { Injectable } from '@nestjs/common';
import { TournamentFormat } from '../../../generated/prisma/client';
import { HallOfFameRecords } from '../types';
import { buildHallOfFameRecords } from '../utils';
import { LoadHallOfFameEditionsUseCase } from './load-hall-of-fame-editions.use-case';

const RECORD_MATCHES_LIMIT = 5;

@Injectable()
export class GetHallOfFameRecordsUseCase {
  constructor(
    private readonly loadHallOfFameEditionsUseCase: LoadHallOfFameEditionsUseCase,
  ) {}

  async execute(
    seasonId: string,
    format: TournamentFormat,
  ): Promise<HallOfFameRecords> {
    const { editions, ownerByTeamId } =
      await this.loadHallOfFameEditionsUseCase.execute(seasonId, format);

    return buildHallOfFameRecords(
      editions,
      ownerByTeamId,
      RECORD_MATCHES_LIMIT,
    );
  }
}
