import { TournamentFormat } from '../../../generated/prisma/client';
import { MatchWithTeams, MyStandingStatus } from '../types';
import { computeMatchScore } from './match-score.utils';

// Status no mata-mata a partir da partida do time na última fase em que ele
// jogou. Bye e partida ainda não jogada = segue vivo; ganhar a final
// (fase com uma partida só) = campeão.
export const resolveKnockoutStatus = (
  teamId: string,
  match: MatchWithTeams,
  isFinal: boolean,
): MyStandingStatus => {
  if (!match.playedAt || !match.awayTeam) return 'ALIVE';

  const { homeGoals, awayGoals } = computeMatchScore(
    match.homeTeam.id,
    match.awayTeam.id,
    match.goalScorerTeamIds,
  );

  const winnerTeamId =
    homeGoals === awayGoals
      ? match.penalties?.winnerTeamId
      : homeGoals > awayGoals
        ? match.homeTeam.id
        : match.awayTeam.id;

  if (!winnerTeamId) return 'ALIVE';
  if (winnerTeamId !== teamId) return 'ELIMINATED';

  return isFinal ? 'CHAMPION' : 'ALIVE';
};

// Se o torneio já gerou uma fase depois do grupo e o time não está nela,
// ele não se classificou. LEAGUE encerrada não tem fase seguinte: o 1º é
// o campeão e o resto só terminou.
export const resolveGroupStatus = (input: {
  position: number;
  hasLaterPhase: boolean;
  format: TournamentFormat;
  finished: boolean;
}): MyStandingStatus => {
  if (input.hasLaterPhase) return 'ELIMINATED';
  if (input.format !== 'LEAGUE' || !input.finished) return 'ALIVE';

  return input.position === 1 ? 'CHAMPION' : 'FINISHED';
};
