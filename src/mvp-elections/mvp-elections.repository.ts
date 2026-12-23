import { Injectable } from '@nestjs/common';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import {
  MvpNomineeSource,
  PrismaClient,
  Tournament,
} from '../../generated/prisma/client';
import { normalizeSearchTerm } from '../commons/normalize-search-term';
import { HallOfFameEdition } from '../tournaments/types';
import {
  MATCH_SELECT_FOR_LIST,
  PLAYER_SUMMARY_SELECT,
  toMatchWithTeams,
  toPlayerSummary,
} from '../tournaments/utils';
import {
  MvpCandidateRow,
  MvpCoach,
  MvpElectionRecord,
  MvpIndexEntry,
  MvpNominationRow,
  MvpRosterPlayer,
  MvpVoteRow,
} from './types';

const ELECTION_SELECT = {
  id: true,
  tournamentId: true,
  stage: true,
  votingStartedAt: true,
  closedAt: true,
} as const;

const CANDIDATE_SELECT = {
  id: true,
  indexRank: true,
  indexScore: true,
  goals: true,
  assists: true,
  knockoutContributions: true,
  cleanSheets: true,
  isChampion: true,
  isRunnerUp: true,
  games: true,
  nomineeSource: true,
  player: { select: PLAYER_SUMMARY_SELECT },
  team: { select: { id: true, name: true, crestUrl: true } },
} as const;

const toCandidateRow = ({
  player,
  ...candidate
}: Omit<MvpCandidateRow, 'player'> & {
  player: Parameters<typeof toPlayerSummary>[0];
}): MvpCandidateRow => {
  const { teamId: _teamId, ...summary } = toPlayerSummary(player);
  return { ...candidate, player: summary };
};

@Injectable()
export class MvpElectionsRepository {
  constructor(
    private readonly txHost: TransactionHost<
      TransactionalAdapterPrisma<PrismaClient>
    >,
  ) {}

  findTournament(
    id: string,
  ): Promise<Pick<
    Tournament,
    'id' | 'name' | 'seasonId' | 'format' | 'finishedAt'
  > | null> {
    return this.txHost.tx.tournament.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        seasonId: true,
        format: true,
        finishedAt: true,
      },
    });
  }

  findElection(tournamentId: string): Promise<MvpElectionRecord | null> {
    return this.txHost.tx.mvpElection.findUnique({
      where: { tournamentId },
      select: ELECTION_SELECT,
    });
  }

  // Todas as fases/partidas/gols do torneio no mesmo formato que o hall da
  // fama lê (ver TournamentsRepository.findHallOfFameEditions), pra poder
  // reaproveitar resolveEditionPodium no cálculo de campeão e vice.
  async findEdition(
    tournament: Pick<Tournament, 'id' | 'name'> & { finishedAt: Date },
  ): Promise<HallOfFameEdition> {
    const phases = await this.txHost.tx.phase.findMany({
      where: { tournamentId: tournament.id },
      orderBy: { order: 'asc' },
      select: {
        id: true,
        type: true,
        order: true,
        name: true,
        matches: {
          orderBy: [{ bracketSlot: 'asc' }, { createdAt: 'asc' }],
          select: {
            ...MATCH_SELECT_FOR_LIST,
            goals: {
              select: { teamId: true, scorerId: true, assistId: true },
            },
          },
        },
      },
    });

    return {
      tournament,
      phases: phases.map(({ matches, ...phase }) => ({
        ...phase,
        matches: matches.map((match) => ({
          ...toMatchWithTeams(match),
          goals: match.goals,
        })),
      })),
    };
  }

  findRoster(
    tournamentId: string,
    seasonId: string,
  ): Promise<MvpRosterPlayer[]> {
    return this.txHost.tx.playerTeamAssignment.findMany({
      where: {
        seasonId,
        team: { tournamentEntries: { some: { tournamentId } } },
      },
      select: {
        playerId: true,
        teamId: true,
        isStarter: true,
        lineupPosition: true,
      },
    });
  }

  // Técnicos da eleição: donos de Squad na temporada do torneio cujo time
  // joga o torneio. Times de CPU não votam.
  async findCoaches(
    tournamentId: string,
    seasonId: string,
  ): Promise<MvpCoach[]> {
    const squads = await this.txHost.tx.squad.findMany({
      where: {
        seasonId,
        team: { tournamentEntries: { some: { tournamentId } } },
      },
      orderBy: { user: { name: 'asc' } },
      select: {
        user: { select: { id: true, name: true } },
        team: { select: { id: true, name: true, crestUrl: true } },
      },
    });

    return squads;
  }

  async createElection(
    tournamentId: string,
    entries: MvpIndexEntry[],
  ): Promise<MvpElectionRecord> {
    const election = await this.txHost.tx.mvpElection.create({
      data: { tournamentId },
      select: ELECTION_SELECT,
    });

    await this.txHost.tx.mvpCandidate.createMany({
      data: entries.map((entry) => ({ ...entry, electionId: election.id })),
    });

    return election;
  }

  // Nunca a lista inteira (pode passar de mil jogadores): os indicados,
  // mais o topo do índice até maxIndexRank e os ids pedidos.
  async findCandidates(
    electionId: string,
    include: { ids?: string[]; maxIndexRank?: number } = {},
  ): Promise<MvpCandidateRow[]> {
    const candidates = await this.txHost.tx.mvpCandidate.findMany({
      where: {
        electionId,
        OR: [
          { nomineeSource: { not: null } },
          { id: { in: include.ids ?? [] } },
          { indexRank: { lte: include.maxIndexRank ?? 0 } },
        ],
      },
      orderBy: { indexRank: 'asc' },
      select: CANDIDATE_SELECT,
    });

    return candidates.map(toCandidateRow);
  }

  // Busca do seletor da vaga dos técnicos: só quem não é indicado, na ordem
  // do índice.
  async searchCandidates(
    electionId: string,
    search: string,
    limit: number,
  ): Promise<MvpCandidateRow[]> {
    const candidates = await this.txHost.tx.mvpCandidate.findMany({
      where: {
        electionId,
        nomineeSource: null,
        ...(search && {
          player: { nameSearch: { contains: normalizeSearchTerm(search) } },
        }),
      },
      orderBy: { indexRank: 'asc' },
      take: limit,
      select: CANDIDATE_SELECT,
    });

    return candidates.map(toCandidateRow);
  }

  findNominations(electionId: string): Promise<MvpNominationRow[]> {
    return this.txHost.tx.mvpNomination.findMany({
      where: { electionId },
      select: { userId: true, candidateId: true },
    });
  }

  findVotes(electionId: string): Promise<MvpVoteRow[]> {
    return this.txHost.tx.mvpVote.findMany({
      where: { electionId },
      orderBy: { rank: 'asc' },
      select: { userId: true, candidateId: true, rank: true },
    });
  }

  async upsertNomination(
    electionId: string,
    userId: string,
    candidateId: string,
  ): Promise<void> {
    await this.txHost.tx.mvpNomination.upsert({
      where: { electionId_userId: { electionId, userId } },
      create: { electionId, userId, candidateId },
      update: { candidateId },
    });
  }

  async replaceBallot(
    electionId: string,
    userId: string,
    candidateIds: string[],
  ): Promise<void> {
    await this.txHost.tx.mvpVote.deleteMany({ where: { electionId, userId } });
    await this.txHost.tx.mvpVote.createMany({
      data: candidateIds.map((candidateId, index) => ({
        electionId,
        userId,
        candidateId,
        rank: index + 1,
      })),
    });
  }

  async startVoting(
    electionId: string,
    coachNomineeId: string | null,
  ): Promise<void> {
    if (coachNomineeId)
      await this.txHost.tx.mvpCandidate.update({
        where: { id: coachNomineeId },
        data: { nomineeSource: MvpNomineeSource.COACHES },
      });

    await this.txHost.tx.mvpElection.update({
      where: { id: electionId },
      data: { stage: 'VOTING', votingStartedAt: new Date() },
    });
  }

  async close(electionId: string): Promise<void> {
    await this.txHost.tx.mvpElection.update({
      where: { id: electionId },
      data: { stage: 'CLOSED', closedAt: new Date() },
    });
  }
}
