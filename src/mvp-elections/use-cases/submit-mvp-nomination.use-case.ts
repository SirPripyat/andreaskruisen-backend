import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { MvpElectionsRepository } from '../mvp-elections.repository';
import { nominationBlockReason, toRulesCandidate } from '../utils';
import { AdvanceMvpElectionUseCase } from './advance-mvp-election.use-case';
import { GetOrCreateMvpElectionUseCase } from './get-or-create-mvp-election.use-case';

// Indica (ou troca a indicação de) um jogador pra vaga dos técnicos. A última
// indicação que faltava fecha a etapa e abre a votação.
@Injectable()
export class SubmitMvpNominationUseCase {
  constructor(
    private readonly repository: MvpElectionsRepository,
    private readonly getOrCreateMvpElectionUseCase: GetOrCreateMvpElectionUseCase,
    private readonly advanceMvpElectionUseCase: AdvanceMvpElectionUseCase,
  ) {}

  @Transactional()
  async execute(
    tournamentId: string,
    userId: string,
    candidateId: string,
  ): Promise<void> {
    const { tournament, election } =
      await this.getOrCreateMvpElectionUseCase.execute(tournamentId);

    if (election.stage !== 'NOMINATION')
      throw new ConflictException('A indicação já foi encerrada');

    const coaches = await this.repository.findCoaches(
      tournament.id,
      tournament.seasonId,
    );
    const coach = coaches.find((item) => item.user.id === userId);
    if (!coach)
      throw new ForbiddenException('Só técnicos do torneio podem indicar');

    const candidates = (
      await this.repository.findCandidates(election.id, { ids: [candidateId] })
    ).map(toRulesCandidate);
    const candidate = candidates.find((item) => item.id === candidateId);
    if (!candidate) throw new BadRequestException('Jogador não encontrado');

    const blockReason = nominationBlockReason(
      candidate,
      candidates,
      coach.team.id,
    );
    if (blockReason) throw new BadRequestException(blockReason);

    await this.repository.upsertNomination(election.id, userId, candidateId);
    await this.advanceMvpElectionUseCase.execute(election, tournament);
  }
}
