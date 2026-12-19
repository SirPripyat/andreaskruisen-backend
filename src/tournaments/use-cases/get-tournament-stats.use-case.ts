import { Injectable } from '@nestjs/common';
import { TournamentsRepository } from '../tournaments.repository';
import {
  GoalLeader,
  GoalLeaderRow,
  MatchWithTeams,
  PhaseSummary,
  TournamentStats,
} from '../types';
import { computeRoundProgress, rankGoalLeaderRows } from '../utils';
import { GetTournamentLeaderTiebreakUseCase } from './get-tournament-leader-tiebreak.use-case';
import { ResolveGoalLeadersUseCase } from './resolve-goal-leaders.use-case';

// Quantos artilheiros vão no detalhe (ver TournamentStats.topScorers).
const DETAIL_TOP_SCORERS_LIMIT = 5;

// Estatísticas da fase atual (partidas, rodada, artilheiro/garçom e o próximo
// jogo de algum time com dono) — compõem o GET /tournaments/:id (ver
// GetTournamentUseCase), que já resolveu o torneio, a fase atual e as
// partidas dela.
@Injectable()
export class GetTournamentStatsUseCase {
  constructor(
    private readonly tournamentsRepository: TournamentsRepository,
    private readonly resolveGoalLeadersUseCase: ResolveGoalLeadersUseCase,
    private readonly getTournamentLeaderTiebreakUseCase: GetTournamentLeaderTiebreakUseCase,
  ) {}

  async execute(
    tournament: { id: string; seasonId: string },
    currentPhase: PhaseSummary | null,
    matches: MatchWithTeams[],
  ): Promise<TournamentStats> {
    const ownerByTeamId = await this.tournamentsRepository.findOwnersByTeamIds(
      [
        ...new Set(
          matches.flatMap((m) =>
            m.awayTeam ? [m.homeTeam.id, m.awayTeam.id] : [m.homeTeam.id],
          ),
        ),
      ],
      tournament.seasonId,
    );

    const nextMatch = matches.find(
      (match) =>
        match.playedAt === null &&
        (ownerByTeamId.has(match.homeTeam.id) ||
          (match.awayTeam && ownerByTeamId.has(match.awayTeam.id))),
    );

    const [scorerRows, assistRows, tiebreak] = await Promise.all([
      this.tournamentsRepository.findTopScorers(tournament.id),
      this.tournamentsRepository.findTopAssists(tournament.id),
      this.getTournamentLeaderTiebreakUseCase.execute(tournament.id),
    ]);
    const [topAssist] = rankGoalLeaderRows(assistRows, tiebreak, 1);

    const [topScorers, topAssistLeader] = await Promise.all([
      this.resolveGoalLeadersUseCase.execute(
        rankGoalLeaderRows(scorerRows, tiebreak, DETAIL_TOP_SCORERS_LIMIT),
      ),
      this.resolveGoalLeader(topAssist),
    ]);

    const playedMatches = matches.filter(
      (match) => match.playedAt !== null,
    ).length;

    const getNextMatch = () => {
      if (!nextMatch || !currentPhase) return null;

      return {
        id: nextMatch.id,
        phaseName: currentPhase.name,
        groupLabel: nextMatch.groupLabel,
        round: nextMatch.round,
        homeTeam: nextMatch.homeTeam,
        awayTeam: nextMatch.awayTeam,
      };
    };

    return {
      totalMatches: matches.length,
      playedMatches,
      remainingMatches: matches.length - playedMatches,
      ...computeRoundProgress(matches),
      topScorer: topScorers[0] ?? null,
      topScorers,
      topAssist: topAssistLeader,
      nextMatch: getNextMatch(),
    };
  }

  private async resolveGoalLeader(
    leader: GoalLeaderRow | undefined,
  ): Promise<GoalLeader | null> {
    if (!leader) return null;

    const [resolved] = await this.resolveGoalLeadersUseCase.execute([leader]);
    return resolved ?? null;
  }
}
