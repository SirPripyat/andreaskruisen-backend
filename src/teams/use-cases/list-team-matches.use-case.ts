import { Injectable } from '@nestjs/common';
import { ListTeamMatchesRequestDTO, ListTeamMatchesResponseDTO } from '../dto';
import { TeamsRepository } from '../teams.repository';
import { FindTeamOrThrowUseCase } from './find-team-or-throw.use-case';

@Injectable()
export class ListTeamMatchesUseCase {
  constructor(
    private readonly teamsRepository: TeamsRepository,
    private readonly findTeamOrThrowUseCase: FindTeamOrThrowUseCase,
  ) {}

  async execute(
    id: string,
    query: ListTeamMatchesRequestDTO,
  ): Promise<ListTeamMatchesResponseDTO> {
    await this.findTeamOrThrowUseCase.execute(id);
    return this.teamsRepository.findPaginatedMatchesForTeam(id, query);
  }
}
