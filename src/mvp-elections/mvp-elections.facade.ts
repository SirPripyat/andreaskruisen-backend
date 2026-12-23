import { Injectable } from '@nestjs/common';
import {
  GetMvpElectionResponseDTO,
  MvpCandidateView,
  SearchMvpCandidatesRequestDTO,
  SubmitMvpBallotRequestDTO,
  SubmitMvpNominationRequestDTO,
} from './dto';
import {
  GetMvpElectionUseCase,
  SearchMvpCandidatesUseCase,
  SubmitMvpBallotUseCase,
  SubmitMvpNominationUseCase,
} from './use-cases';

@Injectable()
export class MvpElectionsFacade {
  constructor(
    private readonly getMvpElectionUseCase: GetMvpElectionUseCase,
    private readonly searchMvpCandidatesUseCase: SearchMvpCandidatesUseCase,
    private readonly submitMvpNominationUseCase: SubmitMvpNominationUseCase,
    private readonly submitMvpBallotUseCase: SubmitMvpBallotUseCase,
  ) {}

  get(
    tournamentId: string,
    userId: string,
  ): Promise<GetMvpElectionResponseDTO> {
    return this.getMvpElectionUseCase.execute(tournamentId, userId);
  }

  searchCandidates(
    tournamentId: string,
    query: SearchMvpCandidatesRequestDTO,
  ): Promise<MvpCandidateView[]> {
    return this.searchMvpCandidatesUseCase.execute(tournamentId, query.search);
  }

  nominate(
    tournamentId: string,
    userId: string,
    dto: SubmitMvpNominationRequestDTO,
  ): Promise<void> {
    return this.submitMvpNominationUseCase.execute(
      tournamentId,
      userId,
      dto.candidateId,
    );
  }

  vote(
    tournamentId: string,
    userId: string,
    dto: SubmitMvpBallotRequestDTO,
  ): Promise<void> {
    return this.submitMvpBallotUseCase.execute(
      tournamentId,
      userId,
      dto.candidateIds,
    );
  }
}
