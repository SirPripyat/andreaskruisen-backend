import { Goal, Tournament } from '../../../generated/prisma/client';
import { GroupStanding } from '../utils/group-standings.utils';
import { MatchPlayerOption } from './tournament-views.type';
import {
  MatchPenalties,
  MatchWithTeams,
  PhaseSummary,
  TeamOwner,
  TeamSummary,
} from './tournaments.type';

// Matéria-prima de todos os endpoints de hall da fama: cada torneio
// encerrado do formato na temporada (uma "edição"), com todas as fases,
// partidas e gols — lido uma vez só (ver
// TournamentsRepository.findHallOfFameEditions) e processado em memória
// pelos utils hall-of-fame-*.
export type HallOfFameGoal = Pick<Goal, 'teamId' | 'scorerId' | 'assistId'>;

export type HallOfFameMatch = MatchWithTeams & { goals: HallOfFameGoal[] };

export type HallOfFamePhase = PhaseSummary & { matches: HallOfFameMatch[] };

export type HallOfFameTournament = Pick<Tournament, 'id' | 'name'> & {
  finishedAt: Date;
};

export type HallOfFameEdition = {
  tournament: HallOfFameTournament;
  phases: HallOfFamePhase[];
};

export type HallOfFameTeam = {
  team: TeamSummary;
  // null = time de CPU (sem Squad na temporada).
  owner: TeamOwner | null;
};

export type HallOfFameMatchSummary = {
  matchId: string;
  tournament: HallOfFameTournament;
  phaseName: string;
  home: HallOfFameTeam;
  away: HallOfFameTeam;
  homeGoals: number;
  awayGoals: number;
  penalties: MatchPenalties | null;
};

// Campeão, vice e semifinalistas de uma edição. LEAGUE não tem final nem
// semifinal: campeão e vice saem da tabela e semifinalTeamIds fica vazio.
export type EditionPodium = {
  championTeamId: string | null;
  runnerUpTeamId: string | null;
  semifinalTeamIds: string[];
  finalMatch: HallOfFameMatch | null;
};

// GET /tournaments/hall-of-fame/champions
export type HallOfFameChampionEdition = {
  tournament: HallOfFameTournament;
  champion: HallOfFameTeam | null;
  runnerUp: HallOfFameTeam | null;
  // null em LEAGUE (o título é decidido na tabela).
  final: HallOfFameMatchSummary | null;
};

// GET /tournaments/hall-of-fame/titles
export type TitleCount = {
  titles: number;
  runnerUps: number;
  semifinals: number;
};

export type OwnerTitleRanking = TitleCount & { owner: TeamOwner };

export type TeamTitleRanking = TitleCount & HallOfFameTeam;

export type TitleStreak = HallOfFameTeam & {
  length: number;
  tournaments: HallOfFameTournament[];
};

export type HallOfFameTitles = {
  byOwner: OwnerTitleRanking[];
  byTeam: TeamTitleRanking[];
  streaks: TitleStreak[];
};

// GET /tournaments/hall-of-fame/players
export type GoalContribution = {
  player: MatchPlayerOption;
  team: TeamSummary;
  goals: number;
  assists: number;
  total: number;
};

export type HatTrick = {
  player: MatchPlayerOption;
  team: TeamSummary;
  goals: number;
  match: HallOfFameMatchSummary;
};

export type GoldenBoot = {
  tournament: HallOfFameTournament;
  // Mais de um em caso de empate na artilharia.
  leaders: { player: MatchPlayerOption; team: TeamSummary; goals: number }[];
};

export type DecisiveScorer = {
  player: MatchPlayerOption;
  team: TeamSummary;
  knockoutGoals: number;
  finalGoals: number;
};

// Craque do Campeonato eleito numa edição (só eleição encerrada).
export type HallOfFameMvp = {
  tournament: HallOfFameTournament;
  player: MatchPlayerOption;
  team: TeamSummary;
  // Dono do time na temporada; null = time de CPU.
  owner: TeamOwner | null;
  points: number;
  maxPoints: number;
  firstVotes: number;
};

export type HallOfFamePlayers = {
  goalContributions: GoalContribution[];
  hatTricks: HatTrick[];
  goldenBoots: GoldenBoot[];
  decisiveGoals: DecisiveScorer[];
  mvps: HallOfFameMvp[];
};

// GET /tournaments/hall-of-fame/records
export type PenaltyKing = {
  owner: TeamOwner;
  shootoutsWon: number;
  shootoutsPlayed: number;
};

export type HallOfFameRecords = {
  biggestWins: HallOfFameMatchSummary[];
  highestScoringMatches: HallOfFameMatchSummary[];
  penaltyKings: PenaltyKing[];
};

// GET /tournaments/hall-of-fame/campaigns
export type GroupCampaign = HallOfFameTeam & {
  tournament: HallOfFameTournament;
  standing: Omit<GroupStanding, 'teamName' | 'teamCrestUrl' | 'last5'>;
};

export type EditionTeamGoals = HallOfFameTeam & {
  matches: number;
  goalsFor: number;
  goalsAgainst: number;
  // goalsFor/goalsAgainst por partida, 2 casas.
  average: number;
};

export type EditionAttackDefense = {
  tournament: HallOfFameTournament;
  bestAttack: EditionTeamGoals | null;
  bestDefense: EditionTeamGoals | null;
};

export type OwnerRecord = {
  owner: TeamOwner;
  editions: number;
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
  points: number;
  winPercentage: number;
};

export type HallOfFameCampaigns = {
  bestGroupCampaignsByPoints: GroupCampaign[];
  bestGroupCampaignsByGoalDifference: GroupCampaign[];
  attackDefenseByEdition: EditionAttackDefense[];
  ownerRecords: OwnerRecord[];
};
