import { PositionCode } from 'generated/prisma/client';
import { NegotiationResponseDTO } from 'src/negotiations/dto/response';
import { MatchOutcome, SeasonCampaign } from 'src/teams/utils';
import {
  MyStanding,
  MyTournamentSummary,
  TeamSummary,
} from 'src/tournaments/types';
import { TransferPlayerMovementResponseDTO } from 'src/transfers/dto';

export type DashboardRecentMatchResponseDTO = {
  result: MatchOutcome;
  opponentName: string;
  goalsFor: number;
  goalsAgainst: number;
};

export type DashboardTeamResponseDTO = {
  id: string;
  name: string;
  crestUrl: string;
  leagueName: string;
  formation: string | null;
  coins: number;
  couponBalance: number;
  pointsPercentage: number | null;
  campaign: Pick<
    SeasonCampaign,
    | 'games'
    | 'wins'
    | 'draws'
    | 'losses'
    | 'goalsFor'
    | 'goalsAgainst'
    | 'points'
  >;
  lastMatches: DashboardRecentMatchResponseDTO[];
};

export type DashboardNegotiationsResponseDTO = {
  pendingCount: number;
  latestPending: NegotiationResponseDTO[];
};

export type DashboardSquadPlayerResponseDTO = {
  name: string;
  photoUrl: string;
  overallRating: number;
  position: PositionCode;
};

export type DashboardSquadResponseDTO = {
  playerCount: number;
  startersAverageOverall: number | null;
  averages: Record<'GOL' | 'DEF' | 'MEI' | 'ATA', number | null>;
  topPlayer: DashboardSquadPlayerResponseDTO | null;
};

export type DashboardNextMatchResponseDTO = {
  id: string;
  phaseName: string;
  isHome: boolean;
  opponent: TeamSummary;
};

export type DashboardUpcomingMatchResponseDTO = {
  id: string;
  tournamentName: string;
  phaseName: string;
  round: number | null;
  isHome: boolean;
  opponent: Pick<TeamSummary, 'name' | 'crestUrl'>;
};

export type DashboardTournamentResponseDTO = Pick<
  MyTournamentSummary,
  'id' | 'name' | 'format'
> & {
  myStanding: MyStanding | null;
  nextMatch: DashboardNextMatchResponseDTO | null;
};

export type DashboardMarketResponseDTO = {
  latestTransfers: TransferPlayerMovementResponseDTO[];
};

export type GetDashboardResponseDTO =
  | { hasTeam: false }
  | {
      hasTeam: true;
      team: DashboardTeamResponseDTO;
      negotiations: DashboardNegotiationsResponseDTO;
      squad: DashboardSquadResponseDTO;
      tournament: DashboardTournamentResponseDTO | null;
      nextMatches: DashboardUpcomingMatchResponseDTO[];
      market: DashboardMarketResponseDTO;
    };
