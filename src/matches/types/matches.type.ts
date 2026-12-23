import {
  PhaseType,
  PositionCode,
  TournamentFormat,
} from '../../../generated/prisma/client';
import { PaginatedResult } from '../../commons/pagination';
import {
  MatchGoal,
  MatchListItem,
  MatchPenalties,
  MatchTeamWithPlayers,
  PhaseSummary,
  PlayerSummary,
  TeamSummary,
} from '../../tournaments/types';

export type MatchForGoals = {
  id: string;
  tournamentId: string;
  tournamentFinishedAt: Date | null;
  seasonId: string;
  tournamentFormat: TournamentFormat;
  phaseId: string;
  phaseOrder: number;
  phaseType: PhaseType;
  homeTeamId: string;
  // null = bye (ver buildGroupStageQualifiersBracket) — rejeitado logo no
  // início de ReplaceMatchGoalsUseCase/SimulateMatchUseCase.
  awayTeamId: string | null;
  playedAt: Date | null;
};

export type SimulationRosterPlayer = {
  id: string;
  teamId: string;
  overallRating: number;
  // Atributo "penalties" (0-99) mais recente do jogador — usado pra
  // calcular a chance de conversão de quem for sorteado pra cobrar na
  // disputa de pênaltis (ver simulatePenaltyShootout).
  penaltyRating: number;
  position: PositionCode;
};

export type GoalWithPlayers = {
  id: string;
  scorer: PlayerSummary;
  assist: PlayerSummary | null;
};

export type MatchDetail = {
  id: string;
  tournamentId: string;
  tournamentFinishedAt: Date | null;
  seasonId: string;
  phaseOrder: number;
  phaseType: PhaseType;
  phaseName: string;
  groupLabel: string | null;
  round: number | null;
  playedAt: Date | null;
  penalties: MatchPenalties | null;
  homeTeam: TeamSummary;
  awayTeam: TeamSummary | null;
  goals: GoalWithPlayers[];
};

export type MatchDetailResponse = {
  id: string;
  groupLabel: string | null;
  round: number | null;
  phaseType: PhaseType;
  // Nome da fase (ex.: "Fase de grupos", "Semifinal", "Fase de liga").
  phaseName: string;
  playedAt: Date | null;
  penalties: MatchPenalties | null;
  homeTeam: MatchTeamWithPlayers;
  awayTeam: MatchTeamWithPlayers | null;
  goals: MatchGoal[];
  locked: boolean;
};

export type MatchesPage = PaginatedResult<MatchListItem> & {
  phase: PhaseSummary;
};

export type Goal = {
  scorerId: string;
  assistId: string | null;
  teamId: string;
};

export type SimulatedPenaltyShootout = {
  homeScore: number;
  awayScore: number;
  homeWon: boolean;
};

export type SimulationPlayer = {
  id: string;
  position: PositionCode;
  overallRating: number;
  penaltyRating: number;
};

export type SimulatedGoal = {
  scorerId: string;
  assistId: string | null;
};

export type SimulatedMatchResult = {
  homeGoals: SimulatedGoal[];
  awayGoals: SimulatedGoal[];
};

// Partida já disputada entre os dois times de um confronto, como sai do
// banco pro retrospecto (ver MatchesRepository.findHeadToHeadMatches).
export type HeadToHeadMatchRow = {
  id: string;
  playedAt: Date;
  homeTeamId: string;
  awayTeamId: string;
  groupLabel: string | null;
  phaseName: string;
  tournamentName: string;
  goalScorerTeamIds: string[];
};

export type HeadToHeadMatch = {
  id: string;
  playedAt: Date;
  tournamentName: string;
  // Nome da fase, ou "Grupo X" nas fases de grupos.
  stageLabel: string;
  homeTeamId: string;
  awayTeamId: string;
  homeGoals: number;
  awayGoals: number;
};

// Retrospecto do confronto do ponto de vista do mandante da partida
// consultada (homeWins = vitórias dele, awayWins = do visitante). Conta
// só o placar no tempo normal: decisão por pênaltis entra como empate.
export type MatchHeadToHeadResponse = {
  matchesCount: number;
  homeWins: number;
  draws: number;
  awayWins: number;
  homeGoals: number;
  awayGoals: number;
  // Vitória com maior saldo; null se só houve empates (ou nenhum jogo).
  biggestWin: {
    teamId: string;
    goalsFor: number;
    goalsAgainst: number;
  } | null;
  // Mais recentes primeiro, no máximo HEAD_TO_HEAD_RECENT_LIMIT.
  recentMatches: HeadToHeadMatch[];
};
