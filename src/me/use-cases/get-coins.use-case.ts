import { Injectable } from '@nestjs/common';
import { GetCoinsResponseDTO } from '../dto';
import { MeRepository } from '../me.repository';

@Injectable()
export class GetCoinsUseCase {
  constructor(private readonly repository: MeRepository) {}

  async execute(
    userId: string,
    seasonId: string,
  ): Promise<GetCoinsResponseDTO> {
    const balance = await this.repository.findSquadBalance(userId, seasonId);

    if (!balance) return { hasTeam: false };

    return { hasTeam: true, ...balance };
  }
}
