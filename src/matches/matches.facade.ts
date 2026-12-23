import { Injectable } from '@nestjs/common';
import {
  GetMatchDetailResponseDTO,
  GetMatchHeadToHeadResponseDTO,
  ListMatchesRequestDTO,
  ListMatchesResponseDTO,
  ReplaceMatchGoalsRequestDTO,
  ReplaceMatchGoalsResponseDTO,
  SimulateMatchesBulkResponseDTO,
  SimulateMatchResponseDTO,
} from './dto';
import {
  GetMatchDetailUseCase,
  GetMatchHeadToHeadUseCase,
  ListTournamentMatchesUseCase,
  ReplaceMatchGoalsUseCase,
  SimulateMatchesBulkUseCase,
  SimulateMatchUseCase,
} from './use-cases';

@Injectable()
export class MatchesFacade {
  constructor(
    private readonly listTournamentMatchesUseCase: ListTournamentMatchesUseCase,
    private readonly getMatchDetailUseCase: GetMatchDetailUseCase,
    private readonly getMatchHeadToHeadUseCase: GetMatchHeadToHeadUseCase,
    private readonly replaceMatchGoalsUseCase: ReplaceMatchGoalsUseCase,
    private readonly simulateMatchUseCase: SimulateMatchUseCase,
    private readonly simulateMatchesBulkUseCase: SimulateMatchesBulkUseCase,
  ) {}

  getMatches(query: ListMatchesRequestDTO): Promise<ListMatchesResponseDTO> {
    return this.listTournamentMatchesUseCase.execute(query);
  }

  getMatchDetail(matchId: string): Promise<GetMatchDetailResponseDTO> {
    return this.getMatchDetailUseCase.execute(matchId);
  }

  getMatchHeadToHead(matchId: string): Promise<GetMatchHeadToHeadResponseDTO> {
    return this.getMatchHeadToHeadUseCase.execute(matchId);
  }

  replaceMatchGoals(
    matchId: string,
    dto: ReplaceMatchGoalsRequestDTO,
  ): Promise<ReplaceMatchGoalsResponseDTO> {
    return this.replaceMatchGoalsUseCase.execute(matchId, dto);
  }

  simulateMatch(matchId: string): Promise<SimulateMatchResponseDTO> {
    return this.simulateMatchUseCase.execute(matchId);
  }

  simulateMatchesBulk(
    matchIds: string[],
  ): Promise<SimulateMatchesBulkResponseDTO> {
    return this.simulateMatchesBulkUseCase.execute(matchIds);
  }
}
