import { Injectable } from '@nestjs/common';
import { Transactional } from '@nestjs-cls/transactional';
import { MvpElectionsRepository } from '../mvp-elections.repository';
import { MvpElectionRecord } from '../types';
import { resolveCoachNominee, toRulesCandidate } from '../utils';

// Sem prazo: a indicação fecha quando todo técnico indicou, a votação quando
// todo técnico votou. Roda depois de cada envio e também em toda leitura —
// assim a eleição não trava se um técnico sair do torneio (perder o Squad)
// ou se dois envios finais simultâneos não enxergarem um ao outro.
@Injectable()
export class AdvanceMvpElectionUseCase {
  constructor(private readonly repository: MvpElectionsRepository) {}

  @Transactional()
  async execute(
    election: MvpElectionRecord,
    tournament: { id: string; seasonId: string },
  ): Promise<MvpElectionRecord> {
    if (election.stage === 'CLOSED') return election;

    const coaches = await this.repository.findCoaches(
      tournament.id,
      tournament.seasonId,
    );
    const coachIds = new Set(coaches.map((coach) => coach.user.id));
    const hasEveryCoach = (userIds: string[]) => {
      const done = new Set(userIds.filter((userId) => coachIds.has(userId)));
      return done.size >= coachIds.size;
    };

    if (election.stage === 'NOMINATION') {
      const nominations = await this.repository.findNominations(election.id);
      if (!hasEveryCoach(nominations.map((nomination) => nomination.userId)))
        return election;

      const candidates = await this.repository.findCandidates(election.id, {
        ids: nominations.map((nomination) => nomination.candidateId),
      });
      const coachNomineeId = resolveCoachNominee(
        nominations.filter((nomination) => coachIds.has(nomination.userId)),
        candidates.map(toRulesCandidate),
      );
      await this.repository.startVoting(election.id, coachNomineeId);
    }

    const votes = await this.repository.findVotes(election.id);
    if (!hasEveryCoach(votes.map((vote) => vote.userId)))
      return { ...election, stage: 'VOTING' };

    await this.repository.close(election.id);
    return { ...election, stage: 'CLOSED' };
  }
}
