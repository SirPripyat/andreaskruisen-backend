import { BadRequestException, Injectable } from '@nestjs/common';
import { Confederation } from '../../../generated/prisma/client';
import { ConfederationQuotas } from '../schemas';
import { TournamentsRepository } from '../tournaments.repository';
import { StrongestPool } from '../types';
import {
  fillTeamsByConfederationQuota,
  fillTeamsFreely,
  squadStrength,
} from '../utils';

// Com N vagas, o draw-preview sorteia entre os N * 2 candidatos mais fortes.
const STRONGEST_POOL_FACTOR = 2;

// Completa os times escolhidos à mão até maxTeams, sorteando só entre times
// com elenco na temporada. Com cotas, respeita a cota de cada confederação;
// sem cotas, sorteia livre. Com favorStrongest (só o draw-preview usa), o
// sorteio fica restrito aos mais fortes; a criação do torneio sorteia
// uniforme. Devolve a lista completa (escolhidos primeiro).
@Injectable()
export class DrawTournamentTeamsUseCase {
  constructor(private readonly tournamentsRepository: TournamentsRepository) {}

  async execute(params: {
    seasonId: string;
    maxTeams: number;
    chosenTeamIds: string[];
    confederationQuotas?: ConfederationQuotas;
    favorStrongest?: boolean;
  }): Promise<string[]> {
    const result = params.confederationQuotas
      ? await this.fillByConfederationQuotas(
          params.seasonId,
          params.chosenTeamIds,
          params.confederationQuotas,
          params.favorStrongest,
        )
      : await this.fillFreely(
          params.seasonId,
          params.maxTeams,
          params.chosenTeamIds,
          params.favorStrongest,
        );

    if ('error' in result) throw new BadRequestException(result.error);

    return result.teamIds;
  }

  private async fillByConfederationQuotas(
    seasonId: string,
    chosenTeamIds: string[],
    quotas: ConfederationQuotas,
    favorStrongest?: boolean,
  ) {
    const confederationByTeamId =
      await this.tournamentsRepository.findConfederationsByTeamIds(
        chosenTeamIds,
      );

    if (confederationByTeamId.size !== chosenTeamIds.length)
      throw new BadRequestException('Time não encontrado');

    const candidatesByConfederation =
      await this.tournamentsRepository.findTeamIdsByConfederations(
        Object.keys(quotas) as Confederation[],
        seasonId,
      );

    return fillTeamsByConfederationQuota({
      quotas,
      chosenTeamIds,
      confederationByTeamId,
      candidatesByConfederation,
      strongestPool: favorStrongest
        ? await this.buildStrongestPool(
            seasonId,
            [...candidatesByConfederation.values()].flat(),
          )
        : undefined,
    });
  }

  private async fillFreely(
    seasonId: string,
    maxTeams: number,
    chosenTeamIds: string[],
    favorStrongest?: boolean,
  ) {
    const candidateTeamIds =
      await this.tournamentsRepository.findTeamIdsWithSquadInSeason(seasonId);

    return fillTeamsFreely({
      maxTeams,
      chosenTeamIds,
      candidateTeamIds,
      strongestPool: favorStrongest
        ? await this.buildStrongestPool(seasonId, candidateTeamIds)
        : undefined,
    });
  }

  private async buildStrongestPool(
    seasonId: string,
    teamIds: string[],
  ): Promise<StrongestPool> {
    const ratingsByTeamId =
      await this.tournamentsRepository.findSquadPlayerRatingsByTeamIds(
        teamIds,
        seasonId,
      );

    return {
      strengthByTeamId: new Map(
        teamIds.map((teamId) => [
          teamId,
          squadStrength(ratingsByTeamId.get(teamId) ?? []),
        ]),
      ),
      factor: STRONGEST_POOL_FACTOR,
    };
  }
}
