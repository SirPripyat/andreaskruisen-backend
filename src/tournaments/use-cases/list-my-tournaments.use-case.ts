import { Injectable, NotFoundException } from '@nestjs/common';
import { Tournament } from '../../../generated/prisma/client';
import { SquadsRepository } from '../../squads/squads.repository';
import { TournamentsRepository } from '../tournaments.repository';
import {
  MatchWithTeams,
  MyStanding,
  MyTournamentSummary,
  PhaseSummary,
} from '../types';
import {
  readQualifiersPerGroup,
  resolveGroupStatus,
  resolveKnockoutStatus,
  toPhaseOverview,
} from '../utils';
import { BuildGroupStandingsUseCase } from './build-group-standings.use-case';

// Torneios em que o meu time tem squad, com minha situação (posição no
// grupo ou fase do mata-mata em que estou/caí) e
// meu próximo confronto já resolvidos — pro card de torneios do dashboard
// (ver ListMyTournamentsUseCase, GetTournamentStatsUseCase pro
// equivalente "qualquer time com dono" dentro de um único torneio).
@Injectable()
export class ListMyTournamentsUseCase {
  constructor(
    private readonly tournamentsRepository: TournamentsRepository,
    private readonly squadsRepository: SquadsRepository,
    private readonly buildGroupStandingsUseCase: BuildGroupStandingsUseCase,
  ) {}

  async execute(
    seasonId: string,
    userId: string,
  ): Promise<MyTournamentSummary[]> {
    const squad = await this.squadsRepository.findByUserAndSeason(
      userId,
      seasonId,
    );

    if (!squad)
      throw new NotFoundException(
        'Você ainda não escolheu um time nessa temporada',
      );

    const tournaments = await this.tournamentsRepository.findByTeamAndSeason(
      seasonId,
      squad.teamId,
    );

    return Promise.all(
      tournaments.map((tournament) =>
        this.buildSummary(tournament, squad.teamId),
      ),
    );
  }

  private async buildSummary(
    tournament: Tournament,
    teamId: string,
  ): Promise<MyTournamentSummary> {
    const phaseOverview = toPhaseOverview(
      await this.tournamentsRepository.findPhasesWithByes(tournament.id),
    );
    const { currentPhase } = phaseOverview;

    const [myStanding, nextMatch] = await Promise.all([
      this.getMyStanding(tournament, currentPhase, teamId),
      this.getNextMatch(currentPhase, teamId),
    ]);

    return {
      id: tournament.id,
      seasonId: tournament.seasonId,
      name: tournament.name,
      format: tournament.format,
      maxTeams: tournament.maxTeams,
      createdAt: tournament.createdAt,
      finishedAt: tournament.finishedAt,
      ...phaseOverview,
      qualifiersPerGroup: readQualifiersPerGroup(tournament),
      myStanding,
      nextMatch,
    };
  }

  private async getMyStanding(
    tournament: Tournament,
    currentPhase: PhaseSummary | null,
    teamId: string,
  ): Promise<MyStanding | null> {
    const phase = await this.tournamentsRepository.findLatestPhaseForTeam(
      tournament.id,
      teamId,
    );

    if (!phase) return null;

    return phase.type === 'KNOCKOUT'
      ? this.getKnockoutStanding(phase, teamId)
      : this.getGroupStanding(tournament, phase, currentPhase, teamId);
  }

  private async getKnockoutStanding(
    phase: PhaseSummary,
    teamId: string,
  ): Promise<MyStanding | null> {
    const matches = await this.tournamentsRepository.findMatchesByPhase(
      phase.id,
    );
    const mine = matches.find(
      (match) => match.homeTeam.id === teamId || match.awayTeam?.id === teamId,
    );

    if (!mine) return null;

    return {
      type: 'KNOCKOUT',
      phaseName: phase.name,
      status: resolveKnockoutStatus(teamId, mine, matches.length === 1),
    };
  }

  private async getGroupStanding(
    tournament: Tournament,
    phase: PhaseSummary,
    currentPhase: PhaseSummary | null,
    teamId: string,
  ): Promise<MyStanding | null> {
    const groupMatches = await this.tournamentsRepository.findGroupMatches(
      phase.id,
    );
    const standingsByGroup =
      await this.buildGroupStandingsUseCase.execute(groupMatches);

    for (const [groupLabel, standings] of Object.entries(standingsByGroup)) {
      const mine = standings.find((standing) => standing.teamId === teamId);
      if (mine)
        return {
          type: 'GROUP',
          phaseName: phase.name,
          groupLabel,
          status: resolveGroupStatus({
            position: mine.position,
            hasLaterPhase: (currentPhase?.order ?? phase.order) > phase.order,
            format: tournament.format,
            finished: tournament.finishedAt !== null,
          }),
          position: mine.position,
          points: mine.points,
          goalDifference: mine.goalDifference,
          last5: mine.last5,
        };
    }

    return null;
  }

  private async getNextMatch(
    phase: PhaseSummary | null,
    teamId: string,
  ): Promise<MyTournamentSummary['nextMatch']> {
    if (!phase) return null;

    const matches = await this.tournamentsRepository.findMatchesByPhase(
      phase.id,
    );
    const next = matches.find(
      (match) =>
        match.playedAt === null &&
        (match.homeTeam.id === teamId || match.awayTeam?.id === teamId),
    );

    return next ? this.toNextMatch(next, phase.name) : null;
  }

  private toNextMatch(
    match: MatchWithTeams,
    phaseName: string,
  ): NonNullable<MyTournamentSummary['nextMatch']> {
    return {
      id: match.id,
      phaseName,
      groupLabel: match.groupLabel,
      round: match.round,
      homeTeam: match.homeTeam,
      awayTeam: match.awayTeam,
    };
  }
}
