import { Injectable } from '@nestjs/common';
import { ClubsRepository } from '../../clubs/clubs.repository';
import { DrawPreviewRequestDTO } from '../dto/request';
import { DrawPreviewResponseDTO } from '../dto/response';
import { DrawTournamentTeamsUseCase } from './draw-tournament-teams.use-case';

// Sorteia as vagas que faltam (sem gravar nada) e devolve só os sorteados,
// no formato do GET /clubs, na ordem do sorteio.
@Injectable()
export class DrawPreviewUseCase {
  constructor(
    private readonly drawTournamentTeamsUseCase: DrawTournamentTeamsUseCase,
    private readonly clubsRepository: ClubsRepository,
  ) {}

  async execute(
    seasonId: string,
    dto: DrawPreviewRequestDTO,
  ): Promise<DrawPreviewResponseDTO> {
    const teamIds = await this.drawTournamentTeamsUseCase.execute({
      seasonId,
      maxTeams: dto.maxTeams,
      chosenTeamIds: dto.teamIds,
      confederationQuotas: dto.confederationQuotas,
      favorStrongest: true,
    });

    const drawnTeamIds = teamIds.slice(dto.teamIds.length);
    const clubs = await this.clubsRepository.findManyByIds(
      drawnTeamIds,
      seasonId,
    );
    const clubById = new Map(clubs.map((club) => [club.id, club]));

    return {
      teams: drawnTeamIds.flatMap((teamId) => clubById.get(teamId) ?? []),
    };
  }
}
