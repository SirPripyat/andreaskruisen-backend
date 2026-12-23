import { MvpElectionStage } from '../../../../generated/prisma/client';
import { TeamOwner, TeamSummary } from '../../../tournaments/types';
import {
  MvpCandidateRow,
  MvpCandidateStatus,
  MvpRankingRow,
} from '../../types';

export type MvpCandidateView = MvpCandidateRow & {
  status: MvpCandidateStatus;
};

export type MvpCoachView = {
  user: TeamOwner;
  team: TeamSummary;
  // Se já fez a parte da etapa atual (indicou / votou). Em quem votou ou
  // indicou só aparece depois do encerramento, em result.ballots.
  hasNominated: boolean;
  hasVoted: boolean;
};

export type MvpBallotView = {
  user: TeamOwner;
  // Ordem do voto: [1º, 2º, 3º].
  candidateIds: string[];
};

export type MvpResultView = {
  winnerCandidateId: string | null;
  // Técnicos × 5 (todo mundo votando no mesmo jogador em 1º).
  maxPoints: number;
  ranking: MvpRankingRow[];
  ballots: MvpBallotView[];
};

// GET /tournaments/:id/mvp
export type GetMvpElectionResponseDTO = {
  tournament: { id: string; name: string };
  stage: MvpElectionStage;
  coaches: MvpCoachView[];
  me: {
    isCoach: boolean;
    teamId: string | null;
    nominationCandidateId: string | null;
    // Seu voto, na ordem [1º, 2º, 3º]; vazio se ainda não votou.
    ballot: string[];
  };
  // Todo jogador elegível, na ordem do índice.
  candidates: MvpCandidateView[];
  // Só depois do encerramento: os votos ficam públicos.
  result: MvpResultView | null;
};
