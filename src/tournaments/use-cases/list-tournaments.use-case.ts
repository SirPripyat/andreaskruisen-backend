import { Injectable } from '@nestjs/common';
import { Tournament } from '../../../generated/prisma/client';
import { SquadsRepository } from '../../squads/squads.repository';
import { TournamentsRepository } from '../tournaments.repository';
import {
  MatchupTeam,
  MatchWithTeams,
  TournamentListItem,
  TournamentPhaseOverview,
  TournamentProgress,
} from '../types';
import {
  computeRoundProgress,
  readQualifiersPerGroup,
  toPhaseOverview,
} from '../utils';
import { GetChampionTeamIdUseCase } from './get-champion-team-id.use-case';
import {
  GetMyTournamentCampaignUseCase,
  MyTournamentCampaign,
} from './get-my-tournament-campaign.use-case';

const NO_CAMPAIGN: MyTournamentCampaign = { myStanding: null, nextMatch: null };

const toProgress = (matches: MatchWithTeams[]): TournamentProgress => ({
  totalMatches: matches.length,
  playedMatches: matches.filter((match) => match.playedAt !== null).length,
  ...computeRoundProgress(matches),
});

// GET /tournaments — tudo que a tela de torneios precisa numa chamada só:
// fases, campeão, progresso da fase atual e a campanha do time do usuário
// (posição e próximo jogo) nos torneios que ele disputa.
@Injectable()
export class ListTournamentsUseCase {
  constructor(
    private readonly tournamentsRepository: TournamentsRepository,
    private readonly squadsRepository: SquadsRepository,
    private readonly getChampionTeamIdUseCase: GetChampionTeamIdUseCase,
    private readonly getMyTournamentCampaignUseCase: GetMyTournamentCampaignUseCase,
  ) {}

  async execute(
    seasonId: string,
    userId: string,
  ): Promise<TournamentListItem[]> {
    const [tournaments, squad] = await Promise.all([
      this.tournamentsRepository.findBySeason(seasonId),
      this.squadsRepository.findByUserAndSeason(userId, seasonId),
    ]);

    const myTournamentIds = squad
      ? new Set(
          (
            await this.tournamentsRepository.findByTeamAndSeason(
              seasonId,
              squad.teamId,
            )
          ).map((tournament) => tournament.id),
        )
      : new Set<string>();

    const [details, championTeamIds] = await Promise.all([
      Promise.all(
        tournaments.map((tournament) =>
          this.buildDetails(
            tournament,
            myTournamentIds.has(tournament.id) ? (squad?.teamId ?? null) : null,
          ),
        ),
      ),
      Promise.all(
        tournaments.map((tournament) =>
          tournament.finishedAt
            ? this.getChampionTeamIdUseCase.execute(tournament.id)
            : null,
        ),
      ),
    ]);

    const champions = await this.findChampions(championTeamIds, seasonId);

    return tournaments.map((tournament, index) => {
      const championTeamId = championTeamIds[index];
      const { phaseOverview, progress, campaign } = details[index];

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
        champion: championTeamId
          ? (champions.get(championTeamId) ?? null)
          : null,
        isParticipating: myTournamentIds.has(tournament.id),
        ...campaign,
        progress,
      };
    });
  }

  // myTeamId = time do usuário quando ele disputa este torneio, senão null.
  private async buildDetails(
    tournament: Tournament,
    myTeamId: string | null,
  ): Promise<{
    phaseOverview: TournamentPhaseOverview;
    progress: TournamentProgress | null;
    campaign: MyTournamentCampaign;
  }> {
    const phaseOverview = toPhaseOverview(
      await this.tournamentsRepository.findPhasesWithByes(tournament.id),
    );
    const { currentPhase } = phaseOverview;
    const isFinished = tournament.finishedAt !== null;

    // Partidas da fase atual só são necessárias pro progresso (torneio em
    // andamento) ou pra campanha do usuário.
    const needsMatches = !!currentPhase && (!isFinished || !!myTeamId);
    const currentPhaseMatches = needsMatches
      ? await this.tournamentsRepository.findMatchesByPhase(currentPhase.id)
      : [];

    const campaign = myTeamId
      ? await this.getMyTournamentCampaignUseCase.execute({
          tournament,
          currentPhase,
          currentPhaseMatches,
          teamId: myTeamId,
        })
      : NO_CAMPAIGN;

    return {
      phaseOverview,
      progress: isFinished ? null : toProgress(currentPhaseMatches),
      campaign,
    };
  }

  private async findChampions(
    championTeamIds: (string | null)[],
    seasonId: string,
  ): Promise<Map<string, MatchupTeam>> {
    const teamIds = [
      ...new Set(championTeamIds.filter((id): id is string => id !== null)),
    ];
    if (teamIds.length === 0) return new Map();

    const [teams, owners] = await Promise.all([
      this.tournamentsRepository.findTeamsByIds(teamIds),
      this.tournamentsRepository.findOwnersByTeamIds(teamIds, seasonId),
    ]);

    return new Map(
      teams.map((team) => [
        team.id,
        { ...team, owner: owners.get(team.id) ?? null },
      ]),
    );
  }
}
