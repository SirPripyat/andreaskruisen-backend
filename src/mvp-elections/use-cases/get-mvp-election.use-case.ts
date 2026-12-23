import { Injectable } from '@nestjs/common';
import { GetMvpElectionResponseDTO } from '../dto';
import { MvpElectionsRepository } from '../mvp-elections.repository';
import { MvpCandidateRow, MvpVoteRow } from '../types';
import {
  MVP_BALLOT_POINTS,
  rankBallots,
  resolveCandidateStatuses,
  toRulesCandidate,
} from '../utils';
import { AdvanceMvpElectionUseCase } from './advance-mvp-election.use-case';
import { GetOrCreateMvpElectionUseCase } from './get-or-create-mvp-election.use-case';

const lastIndexNomineeRank = (nominees: MvpCandidateRow[]): number =>
  Math.max(
    0,
    ...nominees
      .filter((nominee) => nominee.nomineeSource === 'INDEX')
      .map((nominee) => nominee.indexRank),
  );

const groupBallots = (votes: MvpVoteRow[]): Map<string, string[]> => {
  const ballots = new Map<string, string[]>();
  for (const vote of [...votes].sort((a, b) => a.rank - b.rank))
    ballots.set(vote.userId, [
      ...(ballots.get(vote.userId) ?? []),
      vote.candidateId,
    ]);
  return ballots;
};

@Injectable()
export class GetMvpElectionUseCase {
  constructor(
    private readonly repository: MvpElectionsRepository,
    private readonly getOrCreateMvpElectionUseCase: GetOrCreateMvpElectionUseCase,
    private readonly advanceMvpElectionUseCase: AdvanceMvpElectionUseCase,
  ) {}

  async execute(
    tournamentId: string,
    userId: string,
  ): Promise<GetMvpElectionResponseDTO> {
    const { tournament, election: stored } =
      await this.getOrCreateMvpElectionUseCase.execute(tournamentId);
    const election = await this.advanceMvpElectionUseCase.execute(
      stored,
      tournament,
    );

    const [coaches, nominees, nominations, votes] = await Promise.all([
      this.repository.findCoaches(tournament.id, tournament.seasonId),
      this.repository.findCandidates(election.id),
      this.repository.findNominations(election.id),
      this.repository.findVotes(election.id),
    ]);

    const myNominationId =
      nominations.find((nomination) => nomination.userId === userId)
        ?.candidateId ?? null;
    // Topo do índice até o último indicado pelo índice (inclui quem perdeu a
    // vaga pelo limite de clube) + a sua indicação.
    const candidates = await this.repository.findCandidates(election.id, {
      ids: myNominationId ? [myNominationId] : [],
      maxIndexRank: lastIndexNomineeRank(nominees),
    });

    const statuses = resolveCandidateStatuses(candidates.map(toRulesCandidate));
    const nominatedBy = new Set(
      nominations.map((nomination) => nomination.userId),
    );
    const ballots = groupBallots(votes);
    const myCoach = coaches.find((coach) => coach.user.id === userId);
    const isClosed = election.stage === 'CLOSED';

    const ranking = isClosed
      ? rankBallots(nominees.map(toRulesCandidate), votes)
      : [];

    return {
      tournament: { id: tournament.id, name: tournament.name },
      stage: election.stage,
      coaches: coaches.map((coach) => ({
        ...coach,
        hasNominated: nominatedBy.has(coach.user.id),
        hasVoted: ballots.has(coach.user.id),
      })),
      me: {
        isCoach: !!myCoach,
        teamId: myCoach?.team.id ?? null,
        nominationCandidateId: myNominationId,
        ballot: ballots.get(userId) ?? [],
      },
      candidates: candidates.map((candidate) => ({
        ...candidate,
        status: statuses.get(candidate.id) ?? 'ELIGIBLE',
      })),
      result: isClosed
        ? {
            winnerCandidateId: ranking[0]?.candidateId ?? null,
            maxPoints: coaches.length * MVP_BALLOT_POINTS[0],
            ranking,
            ballots: coaches
              .filter((coach) => ballots.has(coach.user.id))
              .map((coach) => ({
                user: coach.user,
                candidateIds: ballots.get(coach.user.id) ?? [],
              })),
          }
        : null,
    };
  }
}
