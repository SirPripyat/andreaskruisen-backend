import { Injectable } from '@nestjs/common';
import { MvpCandidateView } from '../dto';
import { MvpElectionsRepository } from '../mvp-elections.repository';
import { resolveCandidateStatuses, toRulesCandidate } from '../utils';
import { GetOrCreateMvpElectionUseCase } from './get-or-create-mvp-election.use-case';

const SEARCH_LIMIT = 30;

// Seletor da vaga dos técnicos: jogadores fora das vagas, filtrados por
// nome, na ordem do índice. Quem está no limite do clube vem marcado como
// CLUB_LIMIT pra aparecer desabilitado.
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

    const [nominees, results] = await Promise.all([
      this.repository.findCandidates(election.id),
      this.repository.searchCandidates(
        election.id,
        search.trim(),
        SEARCH_LIMIT,
      ),
    ]);

    const statuses = resolveCandidateStatuses(
      [...nominees, ...results].map(toRulesCandidate),
    );

    return results.map((candidate) => ({
      ...candidate,
      status: statuses.get(candidate.id) ?? 'ELIGIBLE',
    }));
  }
}
