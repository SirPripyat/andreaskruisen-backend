import {
  PositionCode,
  TournamentFormat,
} from '../../../generated/prisma/client';
import { GroupStanding } from '../utils/group-standings.utils';
import {
  MatchPenalties,
  PhaseSummary,
  TeamOwner,
  TeamSummary,
} from './tournaments.type';

// ALIVE = ainda disputando (ou já classificado pra próxima fase, que só
// não foi gerada ainda); ELIMINATED = caiu nessa fase; CHAMPION = ganhou
// a final (mata-mata) ou terminou em 1º uma LEAGUE encerrada; FINISHED =
// LEAGUE encerrada fora do 1º lugar (a posição final fica em `position`).
export type MyStandingStatus = 'ALIVE' | 'ELIMINATED' | 'CHAMPION' | 'FINISHED';

// Situação do meu time na última fase em que ele jogou (não
// necessariamente a fase atual do torneio — quem caiu nos grupos fica com
// a classificação do grupo). GROUP traz a posição na tabela; KNOCKOUT traz
// só a fase (ex.: "Quartas de final") e o status.
export type MyStanding =
  | ({
      type: 'GROUP';
      phaseName: string;
      groupLabel: string;
      status: MyStandingStatus;
    } & Pick<GroupStanding, 'position' | 'points' | 'goalDifference' | 'last5'>)
  | {
      type: 'KNOCKOUT';
      phaseName: string;
      status: MyStandingStatus;
    };

export type TournamentSummary = {
  id: string;
  seasonId: string;
  name: string;
  format: TournamentFormat;
  maxTeams: number;
  createdAt: Date;
  // null = em andamento; setado só via FinishTournamentUseCase.
  finishedAt: Date | null;
  // Fase em que o torneio está agora (a de maior order). Fases seguintes só
  // existem depois que a atual termina — ver geração por fase na criação.
  currentPhase: PhaseSummary | null;
  // Fases já geradas, ordenadas por order.
  phases: PhaseSummary[];
  // Mandantes dos jogos sem adversário (bye) no 1º mata-mata — vazio
  // enquanto o mata-mata não existe.
  byeTeamIds: string[];
  // Quantos times de cada grupo avançam pro mata-mata — null pra LEAGUE e
  // KNOCKOUT, 12 fixo pra CHAMPIONS (ver readQualifiersPerGroup). Usado só
  // pela UI pra saber quantas linhas da tabela de grupos marcar como
  // classificadas.
  qualifiersPerGroup: number | null;
};

export type StandingWithOwner = GroupStanding & { owner: TeamOwner | null };

export type MatchupTeam = TeamSummary & {
  owner: TeamOwner | null;
};

// Time que venceu a fase decisiva do torneio (ver GetChampionTeamIdUseCase);
// null enquanto o torneio não foi encerrado (FinishTournamentUseCase) ou se
// a fase decisiva não tem como ter um campeão único.
export type TournamentListItem = TournamentSummary & {
  champion: MatchupTeam | null;
};

export type Matchup = {
  id: string;
  homeTeam: MatchupTeam;
  // null = bye (ver buildGroupStageQualifiersBracket).
  awayTeam: MatchupTeam | null;
};

export type TournamentSituation = {
  phase: PhaseSummary;
} & (
  | { groups: Record<string, StandingWithOwner[]>; matches?: never }
  | { matches: Matchup[]; groups?: never }
);

export type TournamentGroupSituation = {
  phase: PhaseSummary;
  groupLabel: string;
  standings: StandingWithOwner[];
};

export type MatchListItem = {
  id: string;
  groupLabel: string | null;
  round: number | null;
  // null = partida ainda não jogada (ver Match.playedAt).
  homeScore: number | null;
  awayScore: number | null;
  // Resultado dos pênaltis quando a partida é de mata-mata e empata no
  // tempo normal (ver tournament-champion.ts) — null quando não houve.
  penalties: MatchPenalties | null;
  homeTeam: MatchupTeam;
  // null = bye (ver buildGroupStageQualifiersBracket) — sem placar, sem
  // ação de registrar gols.
  awayTeam: MatchupTeam | null;
  // true = a fase seguinte já foi gerada a partir desta (ver
  // AdvancePhaseUseCase); resultado não pode mais ser editado.
  locked: boolean;
};

export type MatchesByPhase = {
  phase: PhaseSummary;
  matches: MatchListItem[];
};

export type MatchPlayerOption = {
  id: string;
  name: string;
  photoUrl: string;
  position: PositionCode;
};

export type MatchTeamWithPlayers = TeamSummary & {
  players: MatchPlayerOption[];
};

export type MatchGoal = {
  id: string;
  scorer: MatchPlayerOption;
  assist: MatchPlayerOption | null;
};

export type GoalLeader = {
  player: MatchPlayerOption;
  team: TeamSummary;
  count: number;
};

export type NextMatchSummary = {
  id: string;
  phaseName: string;
  groupLabel: string | null;
  round: number | null;
  homeTeam: TeamSummary;
  // null = bye (ver buildGroupStageQualifiersBracket).
  awayTeam: TeamSummary | null;
};

// Visão do torneio do ponto de vista do meu time (ver ListMyTournamentsUseCase):
// mesmos campos de TournamentSummary, mais minha posição na fase atual e meu
// próximo confronto. myStanding é null quando ainda não há fase gerada com
// o meu time.
export type MyTournamentSummary = TournamentSummary & {
  myStanding: MyStanding | null;
  nextMatch: NextMatchSummary | null;
};

// Estatísticas da fase atual do torneio (ver GetTournamentStatsUseCase).
export type TournamentStats = {
  totalMatches: number;
  playedMatches: number;
  remainingMatches: number;
  // Maior round entre as partidas disputadas da fase atual (0 se nenhuma) e
  // maior round entre todas — null quando a fase não tem rodada (mata-mata).
  // Byes entram nas contagens de partidas (só existem no mata-mata).
  currentRound: number | null;
  totalRounds: number | null;
  topScorer: GoalLeader | null;
  topAssist: GoalLeader | null;
  nextMatch: NextMatchSummary | null;
};

// GET /tournaments/:id — o torneio com as estatísticas da fase atual.
export type TournamentDetail = TournamentSummary & TournamentStats;

export type TeamTitle = {
  tournamentId: string;
  tournamentName: string;
  format: TournamentFormat;
  seasonId: string;
  seasonName: string;
};

// GoalLeader de hall da fama, acrescido de quantos jogos e títulos o TIME
// dele (não o jogador: não existe registro de presença em partida nem de
// quem estava no elenco campeão, só de quem marcou/assistiu — ver
// GetHallOfFameUseCase) teve no formato dentro da temporada, e da média de
// gol/assistência por partida resultante. Serve só de aproximação: um
// jogador que trocou de time no meio do caminho tem média e títulos
// calculados sobre o time que mais o viu balançar as redes.
// Quantas posições o jogador subiu (positivo) ou desceu (negativo) nesse
// ranking desde antes do último torneio encerrado do formato entrar na
// conta — ver GetHallOfFameUseCase. Null quando ele não aparecia no
// ranking anterior (estreante ou saiu da lista e voltou).
export type HallOfFameLeader = GoalLeader & {
  matchesPlayed: number;
  average: number;
  titles: number;
  positionChange: number | null;
};

// Líderes de gols/assistências de uma temporada, somados entre todos os
// torneios já encerrados daquele formato (ver GetHallOfFameUseCase) — não
// de um torneio só, como GoalLeader em TournamentStats.
export type HallOfFame = {
  topScorers: HallOfFameLeader[];
  topAssists: HallOfFameLeader[];
};
