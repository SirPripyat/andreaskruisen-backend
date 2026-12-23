import { Injectable, NotFoundException } from '@nestjs/common';
import { MatchesRepository } from '../matches.repository';
import { MatchHeadToHeadResponse } from '../types';
import { buildHeadToHead } from '../utils';

// Retrospecto entre os dois times da partida na temporada dela, sem contar
// a própria partida. Partida de bye não tem confronto: volta vazio.
@Injectable()
export class GetMatchHeadToHeadUseCase {
  constructor(private readonly matchesRepository: MatchesRepository) {}

  async execute(matchId: string): Promise<MatchHeadToHeadResponse> {
    const match = await this.matchesRepository.findMatchDetail(matchId);
    if (!match) throw new NotFoundException('Partida não encontrada');

    const rows = match.awayTeam
      ? await this.matchesRepository.findHeadToHeadMatches({
          seasonId: match.seasonId,
          teamIds: [match.homeTeam.id, match.awayTeam.id],
          excludeMatchId: match.id,
        })
      : [];

    return buildHeadToHead(rows, match.homeTeam.id);
  }
}
