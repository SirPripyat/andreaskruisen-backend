import {
  Formation,
  PositionCode,
  TournamentFormat,
} from '../../../generated/prisma/client';
import { SortOrder } from '../../commons/pagination';
import {
  GoalLeader,
  MatchPenalties,
  PhaseSummary,
  TeamOwner,
  TeamSummary,
} from '../../tournaments/types';
import {
  HeadToHeadRecord,
  MatchOutcome,
  RecentMatchResult,
  SeasonCampaign,
} from '../utils';

export type TeamSortField =
  | 'name'
  | 'averageOverallRating'
  | 'averageDefenseRating'
  | 'averageMidfieldRating'
  | 'averageAttackRating';

export type TeamsSort = {
  sortBy: TeamSortField;
  sortOrder: SortOrder;
};

export type UpdateTeamData = {
  name?: string;
  crestUrl?: string;
  leagueId?: string;
  formation?: Formation;
};

export type LineupSlotInput = {
  playerId: string;
  position: PositionCode;
};

export type TeamCrestDimension = {
  id: string;
  leagueName: string;
};

export type TeamWithRatings = {
  id: string;
  name: string;
  crestUrl: string;
  formation: string | null;
  league: { id: string; name: string; logoUrl: string };
  averageOverallRating: number | null;
  averageDefenseRating: number | null;
  averageMidfieldRating: number | null;
  averageAttackRating: number | null;
};

// Resumo pra tela de gerenciamento de um time (ver GetTeamUseCase):
// quem controla, campanha da temporada ativa, últimos jogos, artilheiros e
// assistências do elenco atual, e o retrospecto histórico contra cada
// adversário (maior freguês/carrasco).
export type TeamStats = {
  owner: TeamOwner | null;
  // null = time sem squad nessa temporada (mesmo caso do owner null);
  // 0 é um saldo real.
  coins: number | null;
  // Mesmo raciocínio de coins, mas pro ledger de cupons de isenção de taxa
  // (ver transfer-coupon.utils.ts) — null = sem squad nessa temporada.
  couponBalance: number | null;
  // null = não há temporada ativa (não é "zero jogos"; ver
  // computeSeasonCampaign pro caso de zero jogos numa temporada que existe).
  seasonCampaign: SeasonCampaign | null;
  lastMatches: RecentMatchResult[];
  topScorers: GoalLeader[];
  topAssists: GoalLeader[];
  biggestVictim: HeadToHeadRecord | null;
  biggestTormentor: HeadToHeadRecord | null;
};

export type TeamRow = {
  id: string;
  name: string;
  crestUrl: string;
  formation: string | null;
  leagueId: string;
  leagueName: string;
  leagueLogo: string;
  averageOverallRating: number | null;
  averageDefenseRating: number | null;
  averageMidfieldRating: number | null;
  averageAttackRating: number | null;
};

// Uma partida do time do ponto de vista dele (ver
// TeamsRepository.findPaginatedMatchesForTeam). Placar e result são null
// enquanto a partida não foi jogada.
export type TeamMatchListItem = {
  id: string;
  playedAt: Date | null;
  tournament: {
    id: string;
    name: string;
    format: TournamentFormat;
    seasonId: string;
  };
  phase: PhaseSummary;
  groupLabel: string | null;
  round: number | null;
  isHome: boolean;
  opponent: TeamSummary;
  goalsFor: number | null;
  goalsAgainst: number | null;
  penalties: MatchPenalties | null;
  result: MatchOutcome | null;
};
