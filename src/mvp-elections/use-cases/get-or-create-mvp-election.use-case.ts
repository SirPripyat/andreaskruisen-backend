import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { Tournament } from '../../../generated/prisma/client';
import {
  isPrismaErrorCode,
  PRISMA_ERROR_CODE,
} from '../../commons/utils/prisma-error.utils';
import { resolveEditionPodium } from '../../tournaments/utils';
import { MvpElectionsRepository } from '../mvp-elections.repository';
import { MvpElectionRecord, MvpMatch } from '../types';
import { computeMvpIndex } from '../utils';

export type MvpTournament = Pick<
  Tournament,
  'id' | 'name' | 'seasonId' | 'format'
> & { finishedAt: Date };

// A eleição só existe pra torneio encerrado. Nasce na primeira leitura depois
// do encerramento (vale também pra torneios encerrados antes dessa feature),
// com o índice calculado e congelado nesse momento.
@Injectable()
export class GetOrCreateMvpElectionUseCase {
  constructor(private readonly repository: MvpElectionsRepository) {}

  async execute(tournamentId: string): Promise<{
    tournament: MvpTournament;
    election: MvpElectionRecord;
  }> {
    const tournament = await this.repository.findTournament(tournamentId);
    if (!tournament) throw new NotFoundException('Torneio não encontrado');

    const { finishedAt } = tournament;
    if (!finishedAt)
      throw new ConflictException(
        'O Craque do Campeonato só abre depois que o torneio é encerrado',
      );

    const finished = { ...tournament, finishedAt };
    const existing = await this.repository.findElection(tournamentId);
    if (existing) return { tournament: finished, election: existing };

    try {
      const election = await this.create(finished);
      return { tournament: finished, election };
    } catch (error) {
      // Duas leituras simultâneas tentando criar: a outra ganhou.
      if (
        !isPrismaErrorCode(error, PRISMA_ERROR_CODE.UNIQUE_CONSTRAINT_VIOLATION)
      )
        throw error;
      const created = await this.repository.findElection(tournamentId);
      if (!created) throw error;
      return { tournament: finished, election: created };
    }
  }

  @Transactional()
  private async create(tournament: MvpTournament): Promise<MvpElectionRecord> {
    const [edition, roster] = await Promise.all([
      this.repository.findEdition(tournament),
      this.repository.findRoster(tournament.id, tournament.seasonId),
    ]);
    const podium = resolveEditionPodium(edition, tournament.format);

    const matches: MvpMatch[] = edition.phases.flatMap((phase) =>
      phase.matches.map((match) => ({
        phaseType: phase.type,
        homeTeamId: match.homeTeam.id,
        awayTeamId: match.awayTeam?.id ?? null,
        playedAt: match.playedAt,
        goals: match.goals,
      })),
    );

    const entries = computeMvpIndex({
      roster,
      matches,
      championTeamId: podium.championTeamId,
      runnerUpTeamId: podium.runnerUpTeamId,
    });

    return this.repository.createElection(tournament.id, entries);
  }
}
