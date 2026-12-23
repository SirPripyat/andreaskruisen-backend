import { ConflictException, Injectable } from '@nestjs/common';
import { Tournament } from '../../../generated/prisma/client';
import { GetOrCreateMvpElectionUseCase } from '../../mvp-elections/use-cases';
import { TournamentsRepository } from '../tournaments.repository';
import { FindTournamentOrThrowUseCase } from './find-tournament-or-throw.use-case';
import { IsTournamentFinishedUseCase } from './is-tournament-finished.use-case';

@Injectable()
export class FinishTournamentUseCase {
  constructor(
    private readonly tournamentsRepository: TournamentsRepository,
    private readonly findTournamentOrThrowUseCase: FindTournamentOrThrowUseCase,
    private readonly isTournamentFinishedUseCase: IsTournamentFinishedUseCase,
    private readonly getOrCreateMvpElectionUseCase: GetOrCreateMvpElectionUseCase,
  ) {}

  async execute(tournamentId: string): Promise<Tournament> {
    const tournament =
      await this.findTournamentOrThrowUseCase.execute(tournamentId);

    if (tournament.finishedAt)
      throw new ConflictException('Torneio já foi encerrado');

    const isFinished =
      await this.isTournamentFinishedUseCase.execute(tournament);

    if (!isFinished)
      throw new ConflictException(
        'Torneio ainda não terminou: a fase decisiva precisa ter todas as partidas jogadas',
      );

    const finished = await this.tournamentsRepository.finish(tournamentId);

    // Abre o Craque do Campeonato já no encerramento: o índice congela o
    // elenco e a escalação desse momento, antes de qualquer transferência.
    await this.getOrCreateMvpElectionUseCase.execute(tournamentId);

    return finished;
  }
}
