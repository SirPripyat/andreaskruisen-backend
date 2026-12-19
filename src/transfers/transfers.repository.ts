import { Injectable } from '@nestjs/common';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import {
  CoinTransactionType,
  CouponTransactionType,
  PositionCode,
  Prisma,
  PrismaClient,
  TransferOriginType,
} from '../../generated/prisma/client';
import { TransferResponseDTO } from './dto/response';
import {
  TransferAssignment,
  TransferAssignmentWithPricingSnapshot,
} from './types';
import { canGrantCoupon } from './utils/transfer-coupon.utils';

const buildTeamWhere = (teamId?: string): Prisma.TransferWhereInput =>
  teamId
    ? { OR: [{ outgoingTeamId: teamId }, { incomingTeamId: teamId }] }
    : {};

const TRANSFER_INCLUDE = {
  requestedBy: { select: { id: true, name: true } },
  outgoingPlayers: {
    select: {
      overall: true,
      player: { select: { id: true, name: true, photoUrl: true } },
    },
  },
  outgoingTeam: { select: { id: true, name: true, crestUrl: true } },
  incomingPlayers: {
    select: {
      overall: true,
      player: { select: { id: true, name: true, photoUrl: true } },
    },
  },
  incomingTeam: { select: { id: true, name: true, crestUrl: true } },
  coinTransactions: { select: { amount: true } },
} as const;

// Prisma devolve cada linha de TransferOutgoingPlayer/TransferIncomingPlayer
// como { overall, player: {...} } — achata pro formato que o resto da API
// espera (ver TransferPlayerMovementSummaryResponseDTO).
const toPlayerSummaries = (
  rows: Array<{
    overall: number;
    player: { id: string; name: string; photoUrl: string };
  }>,
) => rows.map(({ player, overall }) => ({ ...player, overall }));

// CoinTransaction.amount é negativo (saiu do saldo); cost é o valor
// positivo que o front mostra. No mercado tradicional sempre existe
// exatamente 1 lançamento, então isso é só -amount; numa negociação pode
// haver mais de um (coinAmount dos dois lados + taxa), e o resultado é o
// saldo líquido de moedas movido pela operação como um todo.
const toCost = (coinTransactions: { amount: number }[]): number =>
  -coinTransactions.reduce(
    (total, transaction) => total + transaction.amount,
    0,
  );

@Injectable()
export class TransfersRepository {
  constructor(
    private readonly txHost: TransactionHost<
      TransactionalAdapterPrisma<PrismaClient>
    >,
  ) {}

  async findAssignment(
    seasonId: string,
    playerId: string,
  ): Promise<TransferAssignment | null> {
    const assignment = await this.txHost.tx.playerTeamAssignment.findUnique({
      where: { seasonId_playerId: { seasonId, playerId } },
      select: {
        player: {
          select: {
            id: true,
            name: true,
            photoUrl: true,
            latestOverallRating: true,
            teamId: true,
            nationalityId: true,
            positions: { select: { position: true, isPrimary: true } },
          },
        },
        team: { select: { id: true, name: true, crestUrl: true } },
        arrivedInWindow: { select: { sequence: true } },
      },
    });

    if (!assignment) return null;

    const primary =
      assignment.player.positions.find((position) => position.isPrimary) ??
      assignment.player.positions[0];

    return {
      player: {
        id: assignment.player.id,
        name: assignment.player.name,
        photoUrl: assignment.player.photoUrl,
        overall: assignment.player.latestOverallRating,
        realTeamId: assignment.player.teamId,
        nationalityId: assignment.player.nationalityId,
      },
      team: assignment.team,
      position: primary?.position ?? 'ATA',
      arrivedInWindowSequence: assignment.arrivedInWindow?.sequence ?? null,
    };
  }

  // Soma do ledger do squad (ver docs/regras-temporada/saldo-inicial.md) —
  // saldo nunca é um campo, é sempre recalculado a partir das transações.
  async findSquadBalance(squadId: string): Promise<number> {
    const result = await this.txHost.tx.coinTransaction.aggregate({
      where: { squadId },
      _sum: { amount: true },
    });

    return result._sum.amount ?? 0;
  }

  // Soma do ledger de cupons do squad (ver transfer-coupon.utils) — mesmo
  // princípio do saldo de moedas: nunca um campo, sempre recalculado.
  async findSquadCouponBalance(squadId: string): Promise<number> {
    const result = await this.txHost.tx.couponTransaction.aggregate({
      where: { squadId },
      _sum: { amount: true },
    });

    return result._sum.amount ?? 0;
  }

  // Respeita o teto de acúmulo (seção 3 do regulamento) sem gravar nada —
  // quem decide conceder ou não já sabe de antemão se vale a pena chamar
  // record() com esse lançamento.
  async canGrantCoupon(squadId: string, cap: number): Promise<boolean> {
    const currentBalance = await this.findSquadCouponBalance(squadId);
    return canGrantCoupon(currentBalance, cap);
  }

  // Primitiva central de qualquer movimentação de jogador e/ou moeda (ver
  // Transfer.originType): move PlayerTeamAssignment, recalcula titulares,
  // cria o Transfer e grava exatamente os lançamentos de ledger recebidos —
  // não decide sozinha valores nem elegibilidade, isso já vem resolvido de
  // quem chama (CreateTransferUseCase para mercado, AcceptNegotiationUseCase
  // para negociação direta).
  async record(params: {
    seasonId: string;
    originType: TransferOriginType;
    requestedByUserId: string;
    negotiationId?: string;
    // Lado que detém o outgoing antes da movimentação e recebe o incoming
    // depois (ver DirectNegotiation: é o proposingTeam; no mercado, onde a
    // troca é sempre completa, é o outgoing.team.id).
    teamAId: string;
    // Lado que detém o incoming antes da movimentação e recebe o outgoing
    // depois (ver DirectNegotiation: é o targetTeam; no mercado é o
    // incoming.team.id).
    teamBId: string;
    // Vazio numa compra/venda pura nascida de negociação direta — 1
    // elemento no caso comum, até 2 no mercado tradicional multi-jogador
    // (ver v1-transferencias.md). Já com isFromStrongTeam/nationalityMatches
    // resolvidos (ver ResolveTransferUseCase/AcceptNegotiationUseCase) —
    // é esse valor que vai pro snapshot gravado em
    // TransferOutgoingPlayer/IncomingPlayer, nunca recalculado aqui.
    outgoing: TransferAssignmentWithPricingSnapshot[];
    incoming: TransferAssignmentWithPricingSnapshot[];
    feeEnabled: boolean;
    // Janela de negociação em que essa movimentação acontece — gravada em
    // PlayerTeamAssignment.arrivedInWindowId pra todo jogador que muda de
    // time aqui (ver transfer-cooldown.utils.ts). Vem de
    // GetOpenNegotiationWindowUseCase: ResolveTransferUseCase e
    // AcceptNegotiationUseCase já exigem uma janela aberta antes de chegar
    // aqui, então nunca é null.
    windowId: string;
    coinTransactions: Array<{
      squadId: string;
      type: CoinTransactionType;
      amount: number;
    }>;
    couponTransactions: Array<{
      squadId: string;
      type: CouponTransactionType;
      amount: number;
    }>;
  }) {
    const {
      seasonId,
      originType,
      requestedByUserId,
      negotiationId,
      teamAId,
      teamBId,
      outgoing,
      incoming,
      feeEnabled,
      windowId,
      coinTransactions,
      couponTransactions,
    } = params;

    for (const assignment of outgoing) {
      await this.txHost.tx.playerTeamAssignment.update({
        where: {
          seasonId_playerId: { seasonId, playerId: assignment.player.id },
        },
        data: { teamId: teamBId, arrivedInWindowId: windowId },
      });
    }

    for (const assignment of incoming) {
      await this.txHost.tx.playerTeamAssignment.update({
        where: {
          seasonId_playerId: { seasonId, playerId: assignment.player.id },
        },
        data: { teamId: teamAId, arrivedInWindowId: windowId },
      });
    }

    await this.applyLineupChanges(seasonId, teamAId, teamBId, {
      outgoing,
      incoming,
    });

    const transfer = await this.txHost.tx.transfer.create({
      data: {
        seasonId,
        originType,
        requestedByUserId,
        negotiationId,
        outgoingTeamId: teamAId,
        incomingTeamId: teamBId,
        feeEnabled,
        outgoingPlayers: {
          create: outgoing.map((assignment) => ({
            playerId: assignment.player.id,
            overall: assignment.player.overall,
            isFromStrongTeam: assignment.isFromStrongTeam,
            nationalityMatches: assignment.nationalityMatches,
          })),
        },
        incomingPlayers: {
          create: incoming.map((assignment) => ({
            playerId: assignment.player.id,
            overall: assignment.player.overall,
            isFromStrongTeam: assignment.isFromStrongTeam,
            nationalityMatches: assignment.nationalityMatches,
          })),
        },
      },
      include: TRANSFER_INCLUDE,
    });

    if (coinTransactions.length > 0) {
      await this.txHost.tx.coinTransaction.createMany({
        data: coinTransactions.map((transaction) => ({
          ...transaction,
          transferId: transfer.id,
        })),
      });
    }

    if (couponTransactions.length > 0) {
      await this.txHost.tx.couponTransaction.createMany({
        data: couponTransactions.map((transaction) => ({
          ...transaction,
          transferId: transfer.id,
        })),
      });
    }

    const { outgoingPlayers, incomingPlayers, ...transferData } = transfer;
    return {
      ...transferData,
      outgoingPlayers: toPlayerSummaries(outgoingPlayers),
      incomingPlayers: toPlayerSummaries(incomingPlayers),
    };
  }

  async swap(
    seasonId: string,
    outgoing: TransferAssignmentWithPricingSnapshot[],
    incoming: TransferAssignmentWithPricingSnapshot[],
    requestedByUserId: string,
    payingSquadId: string,
    cost: number,
    useCoupon: boolean,
    feeEnabled: boolean,
    windowId: string,
  ): Promise<TransferResponseDTO> {
    const transfer = await this.record({
      seasonId,
      originType: 'MARKET',
      requestedByUserId,
      teamAId: outgoing[0].team.id,
      teamBId: incoming[0].team.id,
      outgoing,
      incoming,
      feeEnabled,
      windowId,
      coinTransactions: [
        { squadId: payingSquadId, type: 'TRANSFER', amount: -cost },
      ],
      couponTransactions: useCoupon
        ? [{ squadId: payingSquadId, type: 'USED', amount: -1 }]
        : [],
    });

    // transfer.coinTransactions ainda não reflete os lançamentos recém-
    // criados (foi lido antes deles existirem) — usa o cost já calculado em
    // vez de reler.
    const { coinTransactions: _unused, ...transferData } = transfer;
    return { ...transferData, cost };
  }

  // Generalização do recálculo de titulares: outgoing/incoming podem vir
  // vazios (compra/venda pura nascida de negociação direta) ou ter mais de
  // 1 jogador (mercado tradicional multi-jogador).
  private async applyLineupChanges(
    seasonId: string,
    teamAId: string,
    teamBId: string,
    movement: {
      outgoing: TransferAssignment[];
      incoming: TransferAssignment[];
    },
  ): Promise<void> {
    const affectedPositions = [
      ...new Set(
        [...movement.outgoing, ...movement.incoming].map(
          (assignment) => assignment.position,
        ),
      ),
    ];

    const arrivedPlayerIdsByTeam: Record<string, string[]> = {
      [teamAId]: movement.incoming.map((assignment) => assignment.player.id),
      [teamBId]: movement.outgoing.map((assignment) => assignment.player.id),
    };

    for (const teamId of [teamAId, teamBId]) {
      const squad = await this.txHost.tx.squad.findUnique({
        where: { seasonId_teamId: { seasonId, teamId } },
        select: { hasManualLineup: true },
      });

      const arrivedPlayerIds = arrivedPlayerIdsByTeam[teamId];

      if (squad?.hasManualLineup) {
        if (arrivedPlayerIds.length > 0) {
          await this.txHost.tx.playerTeamAssignment.updateMany({
            where: { seasonId, playerId: { in: arrivedPlayerIds } },
            data: { isStarter: false, lineupPosition: null },
          });
        }
        continue;
      }

      for (const position of affectedPositions) {
        await this.recomputeStartersForPosition(seasonId, teamId, position);
      }

      await this.topUpStarters(seasonId, teamId);
    }
  }

  private async recomputeStartersForPosition(
    seasonId: string,
    teamId: string,
    position: PositionCode,
  ): Promise<void> {
    const [requiredSlots, candidates] = await Promise.all([
      this.txHost.tx.teamLineupSlot.count({ where: { teamId, position } }),
      this.txHost.tx.playerTeamAssignment.findMany({
        where: {
          seasonId,
          teamId,
          player: { positions: { some: { isPrimary: true, position } } },
          // Quem já é titular em OUTRO slot (ex: zagueiro de origem escalado
          // de LD) não disputa este: rebaixá-lo abriria um buraco no slot
          // dele, que topUpStarters não tem como preencher com a posição
          // certa sem desmontar a formação.
          OR: [{ isStarter: false }, { lineupPosition: position }],
        },
        select: { playerId: true },
        orderBy: { player: { latestOverallRating: 'desc' } },
      }),
    ]);

    const starterIds = candidates
      .slice(0, requiredSlots)
      .map((candidate) => candidate.playerId);
    const benchIds = candidates
      .slice(requiredSlots)
      .map((candidate) => candidate.playerId);

    if (starterIds.length > 0) {
      await this.txHost.tx.playerTeamAssignment.updateMany({
        where: { seasonId, teamId, playerId: { in: starterIds } },
        data: { isStarter: true, lineupPosition: position },
      });
    }
    if (benchIds.length > 0) {
      await this.txHost.tx.playerTeamAssignment.updateMany({
        where: { seasonId, teamId, playerId: { in: benchIds } },
        data: { isStarter: false, lineupPosition: null },
      });
    }
  }

  // Completa os titulares preenchendo exatamente os slots que ficaram vagos
  // na escalação (TeamLineupSlot, a mesma base de recomputeStartersForPosition)
  // — nunca põe o reserva promovido na posição primária dele sem checar a
  // vaga, senão o time fica com uma formação impossível (ex: 3 ZAG num
  // 4-2-3-1 porque o melhor reserva por overall era zagueiro e a vaga aberta
  // era de LD). Pra cada vaga, prefere quem tem a posição como primária,
  // depois como secundária, e só então o melhor overall que sobrou.
  private async topUpStarters(seasonId: string, teamId: string): Promise<void> {
    const [requiredSlots, starters, bench] = await Promise.all([
      this.txHost.tx.teamLineupSlot.findMany({
        where: { teamId },
        select: { position: true },
      }),
      this.txHost.tx.playerTeamAssignment.findMany({
        where: { seasonId, teamId, isStarter: true },
        select: { lineupPosition: true },
      }),
      this.txHost.tx.playerTeamAssignment.findMany({
        where: { seasonId, teamId, isStarter: false },
        select: {
          playerId: true,
          player: {
            select: {
              positions: { select: { position: true, isPrimary: true } },
            },
          },
        },
        orderBy: { player: { latestOverallRating: 'desc' } },
      }),
    ]);

    const shortfall = requiredSlots.length - starters.length;
    if (shortfall <= 0) {
      return;
    }

    const openPositions = requiredSlots.map((slot) => slot.position);
    for (const { lineupPosition } of starters) {
      const index = lineupPosition ? openPositions.indexOf(lineupPosition) : -1;
      if (index !== -1) openPositions.splice(index, 1);
    }

    const available = [...bench];
    const promotions: { playerId: string; position: PositionCode }[] = [];

    const takeFor = (position: PositionCode) => {
      const primaryIndex = available.findIndex(({ player }) =>
        player.positions.some(
          (candidate) => candidate.isPrimary && candidate.position === position,
        ),
      );
      const anyIndex = available.findIndex(({ player }) =>
        player.positions.some((candidate) => candidate.position === position),
      );
      const index =
        primaryIndex !== -1 ? primaryIndex : anyIndex !== -1 ? anyIndex : 0;
      return available.splice(index, 1)[0];
    };

    for (const position of openPositions) {
      if (promotions.length >= shortfall || available.length === 0) break;
      const promoted = takeFor(position);
      promotions.push({ playerId: promoted.playerId, position });
    }

    await Promise.all(
      promotions.map(({ playerId, position }) =>
        this.txHost.tx.playerTeamAssignment.update({
          where: { seasonId_playerId: { seasonId, playerId } },
          data: { isStarter: true, lineupPosition: position },
        }),
      ),
    );
  }

  // Lista todas as movimentações da season — mercado tradicional e
  // negociação direta aceita (ver Transfer.originType), já que as duas
  // viram o mesmo registro de fato a partir da unificação do ledger.
  findBySeason(
    seasonId: string,
    filter: { teamId?: string },
  ): Promise<TransferResponseDTO[]> {
    return this.txHost.tx.transfer
      .findMany({
        where: { seasonId, ...buildTeamWhere(filter.teamId) },
        orderBy: { createdAt: 'desc' },
        include: TRANSFER_INCLUDE,
      })
      .then((transfers) =>
        transfers.map(
          ({
            coinTransactions,
            outgoingPlayers,
            incomingPlayers,
            ...transfer
          }) => ({
            ...transfer,
            outgoingPlayers: toPlayerSummaries(outgoingPlayers),
            incomingPlayers: toPlayerSummaries(incomingPlayers),
            cost: toCost(coinTransactions),
          }),
        ),
      );
  }
}
