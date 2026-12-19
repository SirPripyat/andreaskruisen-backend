import { Injectable } from '@nestjs/common';
import { Tournament } from '../../../generated/prisma/client';
import { TournamentsRepository } from '../tournaments.repository';
import {
  MatchWithTeams,
  MyStanding,
  NextMatchSummary,
  PhaseSummary,
} from '../types';
import { resolveGroupStatus, resolveKnockoutStatus } from '../utils';
import { BuildGroupStandingsUseCase } from './build-group-standings.use-case';

export type MyTournamentCampaign = {
  myStanding: MyStanding | null;
  nextMatch: NextMatchSummary | null;
};

type GetMyTournamentCampaignInput = {
  tournament: Tournament;
  currentPhase: PhaseSummary | null;
  // Partidas da fase atual — quem chama normalmente já buscou (pro
  // progresso da fase), então reaproveita em vez de buscar de novo.
  currentPhaseMatches: MatchWithTeams[];
  teamId: string;
};

// Situação do meu time num torneio (posição no grupo ou fase do mata-mata
// em que estou/caí) e meu próximo confronto na fase atual — compartilhado
// entre GET /tournaments (ListTournamentsUseCase) e o dashboard
// (ListMyTournamentsUseCase).
@Injectable()
export class GetMyTournamentCampaignUseCase {
  constructor(
    private readonly tournamentsRepository: TournamentsRepository,
    private readonly buildGroupStandingsUseCase: BuildGroupStandingsUseCase,
  ) {}

  async execute({
    tournament,
    currentPhase,
    currentPhaseMatches,
    teamId,
  }: GetMyTournamentCampaignInput): Promise<MyTournamentCampaign> {
    const myStanding = await this.getMyStanding(
      tournament,
      currentPhase,
      teamId,
    );

    return {
      myStanding,
      nextMatch: this.getNextMatch(currentPhase, currentPhaseMatches, teamId),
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

  private getNextMatch(
    phase: PhaseSummary | null,
    matches: MatchWithTeams[],
    teamId: string,
  ): NextMatchSummary | null {
    if (!phase) return null;

    const next = matches.find(
      (match) =>
        match.playedAt === null &&
        (match.homeTeam.id === teamId || match.awayTeam?.id === teamId),
    );

    if (!next) return null;

    return {
      id: next.id,
      phaseName: phase.name,
      groupLabel: next.groupLabel,
      round: next.round,
      homeTeam: next.homeTeam,
      awayTeam: next.awayTeam,
    };
  }
}
