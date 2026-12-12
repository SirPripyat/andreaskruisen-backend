import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { Prisma, Tournament } from '../../../generated/prisma/client';
import { SeasonsRepository } from '../../seasons/seasons.repository';
import { CreateTournamentRequestDTO } from '../dto/request';
import { TournamentsRepository } from '../tournaments.repository';
import {
  buildFirstPhase,
  buildStrengthPots,
  LEAGUE_PHASE,
  shuffle,
  squadStrength,
} from '../utils';
import { DrawTournamentTeamsUseCase } from './draw-tournament-teams.use-case';

const FOREIGN_KEY_VIOLATION = 'P2003';

@Injectable()
export class CreateTournamentUseCase {
  constructor(
    private readonly tournamentsRepository: TournamentsRepository,
    private readonly seasonsRepository: SeasonsRepository,
    private readonly drawTournamentTeamsUseCase: DrawTournamentTeamsUseCase,
  ) {}

  @Transactional()
  async execute(
    seasonId: string,
    dto: CreateTournamentRequestDTO,
  ): Promise<Tournament> {
    const season = await this.seasonsRepository.findById(seasonId);
    if (!season) throw new NotFoundException('Temporada não encontrada');

    const teamIds = dto.confederationQuotas
      ? await this.drawTournamentTeamsUseCase.execute({
          seasonId,
          maxTeams: dto.maxTeams,
          chosenTeamIds: dto.teamIds,
          confederationQuotas: dto.confederationQuotas,
        })
      : dto.teamIds;

    const tournament = await this.tournamentsRepository.create({
      seasonId,
      name: dto.name,
      format: dto.format,
      maxTeams: dto.maxTeams,
      groupStageConfig: dto.groupStageConfig,
    });

    await this.registerTeamsInTournament(tournament.id, teamIds);
    await this.generatePhase(seasonId, tournament.id, dto, teamIds);

    return tournament;
  }

  private registerTeamsInTournament(id: string, teamIds: string[]) {
    return this.tournamentsRepository
      .createTeams(id, teamIds)
      .catch((error) => {
        if (
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === FOREIGN_KEY_VIOLATION
        )
          throw new BadRequestException('Time não encontrado');

        throw error;
      });
  }

  private async generatePhase(
    seasonId: string,
    id: string,
    dto: CreateTournamentRequestDTO,
    teamIds: string[],
  ) {
    const shuffledTeamIds = shuffle(teamIds);
    const needsOwnership =
      dto.groupStageConfig !== undefined || dto.format === 'CHAMPIONS';

    const ownedTeamIds = needsOwnership
      ? new Set(
          (
            await this.tournamentsRepository.findSquadIdsByTeamIds(
              teamIds,
              seasonId,
            )
          ).keys(),
        )
      : new Set<string>();

    const groupStage = dto.groupStageConfig
      ? { config: dto.groupStageConfig, ownedTeamIds }
      : undefined;

    const leaguePhase =
      dto.format === 'CHAMPIONS'
        ? {
            pots: await this.buildPots(seasonId, teamIds),
            ownedTeamIds,
          }
        : undefined;

    const firstPhase = buildFirstPhase(
      dto.format,
      shuffledTeamIds,
      groupStage,
      leaguePhase,
    );

    await this.tournamentsRepository.createPhaseWithMatches({
      tournamentId: id,
      order: 1,
      ...firstPhase,
    });
  }

  private async buildPots(
    seasonId: string,
    teamIds: string[],
  ): Promise<string[][]> {
    const ratingsByTeamId =
      await this.tournamentsRepository.findSquadPlayerRatingsByTeamIds(
        teamIds,
        seasonId,
      );

    const strengthByTeamId = new Map(
      teamIds.map((teamId) => [
        teamId,
        squadStrength(ratingsByTeamId.get(teamId) ?? []),
      ]),
    );

    return buildStrengthPots(teamIds, strengthByTeamId, LEAGUE_PHASE.potsCount);
  }
}
