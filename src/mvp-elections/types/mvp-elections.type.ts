import {
  MvpElectionStage,
  MvpNomineeSource,
  PhaseType,
  PositionCode,
} from '../../../generated/prisma/client';
import { TeamOwner, TeamSummary } from '../../tournaments/types';

// Jogador de um time do torneio no elenco da temporada — base dos
// candidatos e das regras de jogo sem sofrer gol (só titular GOL/ZAG).
export type MvpRosterPlayer = {
  playerId: string;
  teamId: string;
  isStarter: boolean;
  lineupPosition: PositionCode | null;
};

export type MvpMatchGoal = {
  teamId: string;
  scorerId: string;
  assistId: string | null;
};

export type MvpMatch = {
  phaseType: PhaseType;
  homeTeamId: string;
  // null = bye: não conta como jogo nem como jogo sem sofrer gol.
  awayTeamId: string | null;
  playedAt: Date | null;
  goals: MvpMatchGoal[];
};

export type MvpIndexInput = {
  roster: MvpRosterPlayer[];
  matches: MvpMatch[];
  championTeamId: string | null;
  runnerUpTeamId: string | null;
};

export type MvpIndexEntry = {
  playerId: string;
  teamId: string;
  indexRank: number;
  indexScore: number;
  goals: number;
  assists: number;
  knockoutContributions: number;
  cleanSheets: number;
  isChampion: boolean;
  isRunnerUp: boolean;
  games: number;
  nomineeSource: MvpNomineeSource | null;
};

// Linha de MvpCandidate já com jogador e time resolvidos.
export type MvpCandidateRow = Omit<MvpIndexEntry, 'playerId' | 'teamId'> & {
  id: string;
  player: {
    id: string;
    name: string;
    photoUrl: string;
    position: PositionCode;
  };
  team: TeamSummary;
};

export type MvpCoach = {
  user: TeamOwner;
  team: TeamSummary;
};

export type MvpElectionRecord = {
  id: string;
  tournamentId: string;
  stage: MvpElectionStage;
  votingStartedAt: Date | null;
  closedAt: Date | null;
};

export type MvpNominationRow = {
  userId: string;
  candidateId: string;
};

export type MvpVoteRow = {
  userId: string;
  candidateId: string;
  rank: number;
};

// INDEX/COACHES = indicado; CLUB_LIMIT = teria vaga pelo índice mas o clube
// já tem 2 indicados; ELIGIBLE = fora das vagas (pode receber a indicação
// dos técnicos).
export type MvpCandidateStatus = 'NOMINEE' | 'CLUB_LIMIT' | 'ELIGIBLE';

export type MvpRankingRow = {
  candidateId: string;
  points: number;
  firstVotes: number;
  secondVotes: number;
  thirdVotes: number;
};
