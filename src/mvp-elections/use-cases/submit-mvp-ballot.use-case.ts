import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { MvpElectionsRepository } from '../mvp-elections.repository';
import { ballotBlockReason, toRulesCandidate } from '../utils';
import { AdvanceMvpElectionUseCase } from './advance-mvp-election.use-case';
import { GetOrCreateMvpElectionUseCase } from './get-or-create-mvp-election.use-case';

// Registra (ou substitui) o voto [1º, 2º, 3º] de um técnico. O último voto
// que faltava encerra a eleição e torna os votos públicos.
@Injectable()
export class SubmitMvpBallotUseCase {
  constructor(
    private readonly repository: MvpElectionsRepository,
    private readonly getOrCreateMvpElectionUseCase: GetOrCreateMvpElectionUseCase,
    private readonly advanceMvpElectionUseCase: AdvanceMvpElectionUseCase,
  ) {}

  @Transactional()
  async execute(
    tournamentId: string,
    userId: string,
    candidateIds: string[],
  ): Promise<void> {
    const { tournament, election } =
      await this.getOrCreateMvpElectionUseCase.execute(tournamentId);

    if (election.stage === 'NOMINATION')
      throw new ConflictException('A votação ainda não começou');
    if (election.stage === 'CLOSED')
      throw new ConflictException('A votação já foi encerrada');

    const coaches = await this.repository.findCoaches(
      tournament.id,
      tournament.seasonId,
    );
    const coach = coaches.find((item) => item.user.id === userId);
    if (!coach)
      throw new ForbiddenException('Só técnicos do torneio podem votar');

    const candidates = (await this.repository.findCandidates(election.id)).map(
      toRulesCandidate,
    );
    const blockReason = ballotBlockReason(
      candidateIds,
      candidates,
      coach.team.id,
    );
    if (blockReason) throw new BadRequestException(blockReason);

    await this.repository.replaceBallot(election.id, userId, candidateIds);
    await this.advanceMvpElectionUseCase.execute(election, tournament);
  }
}
