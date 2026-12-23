import { Injectable } from '@nestjs/common';
import { MvpCandidateView } from '../dto';
import { MvpElectionsRepository } from '../mvp-elections.repository';
import { GetOrCreateMvpElectionUseCase } from './get-or-create-mvp-election.use-case';

const SEARCH_LIMIT = 30;

// Seletor da vaga dos técnicos: jogadores fora das vagas do índice,
// filtrados por nome, na ordem do índice.
@Injectable()
export class SearchMvpCandidatesUseCase {
  constructor(
    private readonly repository: MvpElectionsRepository,
    private readonly getOrCreateMvpElectionUseCase: GetOrCreateMvpElectionUseCase,
  ) {}

  async execute(
    tournamentId: string,
    search: string,
  ): Promise<MvpCandidateView[]> {
    const { election } =
      await this.getOrCreateMvpElectionUseCase.execute(tournamentId);

    return this.repository.searchCandidates(
      election.id,
      search.trim(),
      SEARCH_LIMIT,
    );
  }
}
