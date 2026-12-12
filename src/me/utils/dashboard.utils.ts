import { NegotiationResponseDTO } from 'src/negotiations/dto/response';
import { RosterBySector } from 'src/squads/types';
import { MyTournamentSummary } from 'src/tournaments/types';
import { SECTOR_POSITIONS } from '../../squads/utils';
import {
  matchOutcome,
  SeasonCampaign,
  TeamMatchResult,
} from '../../teams/utils';
import {
  DashboardNegotiationsResponseDTO,
  DashboardRecentMatchResponseDTO,
  DashboardSquadPlayerResponseDTO,
  DashboardSquadResponseDTO,
  DashboardTeamResponseDTO,
  DashboardTournamentResponseDTO,
} from '../dto';

export const DASHBOARD_PREVIEW_LIMIT = 2;

export const UPCOMING_MATCHES_LIMIT = 5;

const RECENT_FORM_LIMIT = 5;

const SECTOR_LABELS: Record<
  keyof RosterBySector,
  keyof DashboardSquadResponseDTO['averages']
> = {
  goalkeepers: 'GOL',
  defenders: 'DEF',
  midfielders: 'MEI',
  attackers: 'ATA',
};

const averageOverall = (
  players: DashboardSquadPlayerResponseDTO[],
): number | null =>
  players.length === 0
    ? null
    : Math.round(
        players.reduce((sum, player) => sum + player.overallRating, 0) /
          players.length,
      );

export const toPointsPercentage = (campaign: SeasonCampaign): number | null =>
  campaign.games === 0 ? null : Math.round(campaign.pointsPercentage);

export const toDashboardCampaign = (
  campaign: SeasonCampaign,
): DashboardTeamResponseDTO['campaign'] => ({
  games: campaign.games,
  wins: campaign.wins,
  draws: campaign.draws,
  losses: campaign.losses,
  goalsFor: campaign.goalsFor,
  goalsAgainst: campaign.goalsAgainst,
  points: campaign.points,
});

// Os 5 mais recentes, do mais antigo pro mais novo (ordem de exibição dos
// chips) — findPlayedMatchesForTeam devolve do mais novo pro mais antigo.
export const toRecentForm = (
  matches: TeamMatchResult[],
): DashboardRecentMatchResponseDTO[] =>
  matches
    .slice(0, RECENT_FORM_LIMIT)
    .map((match) => ({
      result: matchOutcome(match.goalsFor, match.goalsAgainst),
      opponentName: match.opponent.name,
      goalsFor: match.goalsFor,
      goalsAgainst: match.goalsAgainst,
    }))
    .reverse();

export const summarizeReceivedNegotiations = (
  negotiations: NegotiationResponseDTO[],
): DashboardNegotiationsResponseDTO => {
  const pending = negotiations.filter(
    (negotiation) => negotiation.status === 'PENDING',
  );

  return {
    pendingCount: pending.length,
    latestPending: pending.slice(0, DASHBOARD_PREVIEW_LIMIT),
  };
};

// Sem titulares definidos, a média cai pro elenco inteiro — mesma regra de
// buildOnlyStartersOrWholeSquad (ClubsRepository).
export const summarizeSquad = (
  players: (DashboardSquadPlayerResponseDTO & { isStarter: boolean })[],
): DashboardSquadResponseDTO => {
  const starters = players.filter((player) => player.isStarter);

  const averages = {} as DashboardSquadResponseDTO['averages'];

  for (const { key, positions } of SECTOR_POSITIONS)
    averages[SECTOR_LABELS[key]] = averageOverall(
      players.filter((player) => positions.includes(player.position)),
    );

  const topPlayer = players.reduce<DashboardSquadPlayerResponseDTO | null>(
    (best, player) =>
      !best || player.overallRating > best.overallRating ? player : best,
    null,
  );

  return {
    playerCount: players.length,
    startersAverageOverall: averageOverall(
      starters.length > 0 ? starters : players,
    ),
    averages,
    topPlayer: topPlayer && {
      name: topPlayer.name,
      photoUrl: topPlayer.photoUrl,
      overallRating: Math.round(topPlayer.overallRating),
      position: topPlayer.position,
    },
  };
};

// Prioriza o torneio em que o time ainda tem jogo pela frente; sem nenhum,
// cai no primeiro da lista.
export const pickDashboardTournament = (
  tournaments: MyTournamentSummary[],
  teamId: string,
): DashboardTournamentResponseDTO | null => {
  const tournament =
    tournaments.find((candidate) => candidate.nextMatch) ?? tournaments[0];

  if (!tournament) return null;

  const { nextMatch } = tournament;
  const isHome = nextMatch?.homeTeam.id === teamId;
  const opponent = isHome ? nextMatch?.awayTeam : nextMatch?.homeTeam;

  return {
    id: tournament.id,
    name: tournament.name,
    format: tournament.format,
    myStanding: tournament.myStanding,
    nextMatch:
      nextMatch && opponent
        ? {
            id: nextMatch.id,
            phaseName: nextMatch.phaseName,
            isHome,
            opponent,
          }
        : null,
  };
};
