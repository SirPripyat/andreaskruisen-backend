import { TournamentFormat } from '../../../generated/prisma/client';
import { PhaseSummary, TeamSummary } from '../../tournaments/types';
import { toPenalties } from '../../tournaments/utils';
import { TeamMatchListItem } from '../types';
import { matchOutcome } from './team-campaign.utils';

export type TeamMatchRow = {
  id: string;
  playedAt: Date | null;
  groupLabel: string | null;
  round: number | null;
  homeTeamId: string;
  awayTeamId: string | null;
  penaltyHomeScore: number | null;
  penaltyAwayScore: number | null;
  penaltyWinnerTeamId: string | null;
  homeTeam: TeamSummary;
  awayTeam: TeamSummary | null;
  goals: { teamId: string }[];
  phase: PhaseSummary & {
    tournament: {
      id: string;
      name: string;
      format: TournamentFormat;
      seasonId: string;
    };
  };
};

// Bye (awayTeam null) é filtrado na query, então o adversário sempre existe.
export const toTeamMatchListItem = (
  teamId: string,
  match: TeamMatchRow,
): TeamMatchListItem => {
  const isHome = match.homeTeamId === teamId;
  const opponent = (isHome ? match.awayTeam : match.homeTeam) as TeamSummary;
  const { tournament, ...phase } = match.phase;

  const goalsFor = match.goals.filter((goal) => goal.teamId === teamId).length;
  const goalsAgainst = match.goals.filter(
    (goal) => goal.teamId === opponent.id,
  ).length;
  const played = match.playedAt !== null;

  return {
    id: match.id,
    playedAt: match.playedAt,
    tournament,
    phase,
    groupLabel: match.groupLabel,
    round: match.round,
    isHome,
    opponent,
    goalsFor: played ? goalsFor : null,
    goalsAgainst: played ? goalsAgainst : null,
    penalties: toPenalties(match),
    result: played ? matchOutcome(goalsFor, goalsAgainst) : null,
  };
};
