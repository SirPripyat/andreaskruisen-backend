import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  AuthenticatedRequest,
  SessionAuthGuard,
} from '../auth/session-auth.guard';
import { ZodValidationPipe } from '../commons/pipes/zod-validation.pipe';
import {
  GetMvpElectionResponseDTO,
  MvpCandidateView,
  SearchMvpCandidatesRequestDTO,
  SearchMvpCandidatesSchema,
  SubmitMvpBallotRequestDTO,
  SubmitMvpBallotSchema,
  SubmitMvpNominationRequestDTO,
  SubmitMvpNominationSchema,
} from './dto';
import { MvpElectionsFacade } from './mvp-elections.facade';

// Craque do Campeonato. A temporada vem do próprio torneio, não da
// temporada selecionada pelo usuário.
@Controller('tournaments/:tournamentId/mvp')
@UseGuards(SessionAuthGuard)
export class MvpElectionsController {
  constructor(private readonly facade: MvpElectionsFacade) {}

  @Get()
  get(
    @Req() request: AuthenticatedRequest,
    @Param('tournamentId') tournamentId: string,
  ): Promise<GetMvpElectionResponseDTO> {
    return this.facade.get(tournamentId, request.user.id);
  }

  @Get('candidates')
  searchCandidates(
    @Param('tournamentId') tournamentId: string,
    @Query(new ZodValidationPipe(SearchMvpCandidatesSchema))
    query: SearchMvpCandidatesRequestDTO,
  ): Promise<MvpCandidateView[]> {
    return this.facade.searchCandidates(tournamentId, query);
  }

  @Put('nomination')
  @HttpCode(HttpStatus.NO_CONTENT)
  nominate(
    @Req() request: AuthenticatedRequest,
    @Param('tournamentId') tournamentId: string,
    @Body(new ZodValidationPipe(SubmitMvpNominationSchema))
    dto: SubmitMvpNominationRequestDTO,
  ): Promise<void> {
    return this.facade.nominate(tournamentId, request.user.id, dto);
  }

  @Put('ballot')
  @HttpCode(HttpStatus.NO_CONTENT)
  vote(
    @Req() request: AuthenticatedRequest,
    @Param('tournamentId') tournamentId: string,
    @Body(new ZodValidationPipe(SubmitMvpBallotSchema))
    dto: SubmitMvpBallotRequestDTO,
  ): Promise<void> {
    return this.facade.vote(tournamentId, request.user.id, dto);
  }
}
