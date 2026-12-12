import { Injectable } from '@nestjs/common';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { Prisma, PrismaClient, Season } from '../../generated/prisma/client';
import { InitialBalance, SquadOveralls } from './utils/initial-balance.utils';

const SEED_BATCH_SIZE = 5000;

@Injectable()
export class SeasonsRepository {
  constructor(
    private readonly txHost: TransactionHost<
      TransactionalAdapterPrisma<PrismaClient>
    >,
  ) {}

  create(data: { name: string }): Promise<Season> {
    return this.txHost.tx.season.create({ data });
  }

  findAll(): Promise<Season[]> {
    return this.txHost.tx.season.findMany({ orderBy: { startedAt: 'desc' } });
  }

  findById(id: string): Promise<Season | null> {
    return this.txHost.tx.season.findUnique({ where: { id } });
  }

  findActive(): Promise<Season | null> {
    return this.txHost.tx.season.findFirst({ where: { isActive: true } });
  }

  async setActive(id: string): Promise<Season> {
    await this.txHost.tx.season.updateMany({
      where: { isActive: true },
      data: { isActive: false },
    });

    return this.txHost.tx.season.update({
      where: { id },
      data: { isActive: true },
    });
  }

  selectForAllUsers(seasonId: string): Promise<Prisma.BatchPayload> {
    return this.txHost.tx.user.updateMany({
      data: { selectedSeasonId: seasonId },
    });
  }

  update(id: string, data: { name?: string }): Promise<Season> {
    return this.txHost.tx.season.update({ where: { id }, data });
  }

  // Apaga em cascata tudo que está vinculado à temporada, na ordem que a
  // FK exige (quem referencia primeiro, quem é referenciado depois) — ver
  // mapa de dependências no schema.prisma. Postgres é RESTRICT por padrão
  // em todas essas relações, então a ordem errada vira P2003.
  async delete(id: string): Promise<Season> {
    await this.txHost.tx.goal.deleteMany({
      where: { match: { phase: { tournament: { seasonId: id } } } },
    });
    await this.txHost.tx.coinTransaction.deleteMany({
      where: {
        OR: [
          { squad: { seasonId: id } },
          { transfer: { seasonId: id } },
          { match: { phase: { tournament: { seasonId: id } } } },
          { phase: { tournament: { seasonId: id } } },
        ],
      },
    });
    await this.txHost.tx.couponTransaction.deleteMany({
      where: {
        OR: [{ squad: { seasonId: id } }, { transfer: { seasonId: id } }],
      },
    });
    await this.txHost.tx.directNegotiationClause.deleteMany({
      where: { negotiation: { seasonId: id } },
    });
    await this.txHost.tx.directNegotiationOutgoingPlayer.deleteMany({
      where: { negotiation: { seasonId: id } },
    });
    await this.txHost.tx.directNegotiationIncomingPlayer.deleteMany({
      where: { negotiation: { seasonId: id } },
    });
    await this.txHost.tx.transferOutgoingPlayer.deleteMany({
      where: { transfer: { seasonId: id } },
    });
    await this.txHost.tx.transferIncomingPlayer.deleteMany({
      where: { transfer: { seasonId: id } },
    });
    await this.txHost.tx.transfer.deleteMany({ where: { seasonId: id } });
    await this.txHost.tx.directNegotiation.deleteMany({
      where: { seasonId: id },
    });
    await this.txHost.tx.match.deleteMany({
      where: { phase: { tournament: { seasonId: id } } },
    });
    await this.txHost.tx.tournamentTeam.deleteMany({
      where: { tournament: { seasonId: id } },
    });
    await this.txHost.tx.phase.deleteMany({
      where: { tournament: { seasonId: id } },
    });
    await this.txHost.tx.tournament.deleteMany({ where: { seasonId: id } });
    await this.txHost.tx.playerTeamAssignment.deleteMany({
      where: { seasonId: id },
    });
    await this.txHost.tx.favoritePlayer.deleteMany({ where: { seasonId: id } });
    await this.txHost.tx.squad.deleteMany({ where: { seasonId: id } });
    await this.txHost.tx.negotiationWindow.deleteMany({
      where: { seasonId: id },
    });
    await this.txHost.tx.notification.deleteMany({ where: { seasonId: id } });
    await this.txHost.tx.ruleset.deleteMany({ where: { seasonId: id } });

    return this.txHost.tx.season.delete({ where: { id } });
  }

  createSquads(
    seasonId: string,
    squads: { userId: string; teamId: string }[],
  ): Promise<Prisma.BatchPayload> {
    return this.txHost.tx.squad.createMany({
      data: squads.map((squad) => ({
        seasonId,
        userId: squad.userId,
        teamId: squad.teamId,
      })),
    });
  }

  async seedPlayerAssignmentsFromRealTeams(seasonId: string): Promise<number> {
    const players = await this.txHost.tx.player.findMany({
      select: {
        id: true,
        teamId: true,
        lineupSlots: { select: { position: true }, take: 1 },
      },
    });

    for (let i = 0; i < players.length; i += SEED_BATCH_SIZE) {
      const batch = players.slice(i, i + SEED_BATCH_SIZE);
      await this.txHost.tx.playerTeamAssignment.createMany({
        data: batch.map((player) => ({
          seasonId,
          playerId: player.id,
          teamId: player.teamId,
          isStarter: player.lineupSlots.length > 0,
          lineupPosition: player.lineupSlots[0]?.position,
        })),
      });
    }

    return players.length;
  }

  // Elenco completo de cada squad (titulares e banco), pra alimentar o
  // cálculo do saldo inicial (ver docs/regras-temporada/saldo-inicial.md).
  async findSquadsWithPlayerOveralls(
    seasonId: string,
  ): Promise<SquadOveralls[]> {
    const [squads, assignments] = await Promise.all([
      this.txHost.tx.squad.findMany({
        where: { seasonId },
        select: { id: true, teamId: true },
      }),
      this.txHost.tx.playerTeamAssignment.findMany({
        where: { seasonId },
        select: {
          teamId: true,
          player: { select: { latestOverallRating: true } },
        },
      }),
    ]);

    const overallsByTeamId = new Map<string, number[]>();
    for (const assignment of assignments) {
      const overalls = overallsByTeamId.get(assignment.teamId) ?? [];
      overalls.push(assignment.player.latestOverallRating);
      overallsByTeamId.set(assignment.teamId, overalls);
    }

    return squads.map((squad) => ({
      squadId: squad.id,
      playerOveralls: overallsByTeamId.get(squad.teamId) ?? [],
    }));
  }

  async recordInitialBalances(
    seasonId: string,
    initialBalances: InitialBalance[],
  ): Promise<Season> {
    await this.txHost.tx.coinTransaction.createMany({
      data: initialBalances.map((balance) => ({
        squadId: balance.squadId,
        type: 'INITIAL',
        amount: balance.initialBalance,
      })),
    });

    return this.txHost.tx.season.update({
      where: { id: seasonId },
      data: { economyStartedAt: new Date() },
    });
  }
}
