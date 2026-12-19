import { Injectable } from '@nestjs/common';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import { PrismaClient, Season, User } from '../../generated/prisma/client';
import {
  DashboardSquadPlayerResponseDTO,
  DashboardTeamResponseDTO,
  DashboardUpcomingMatchResponseDTO,
  SelectSeasonResponseDTO,
  UpdateMeResponseDTO,
} from './dto';
import { SquadBalance, UpdateMe } from './types';

@Injectable()
export class MeRepository {
  constructor(
    private readonly txHost: TransactionHost<
      TransactionalAdapterPrisma<PrismaClient>
    >,
  ) {}

  findByName(name: string): Promise<User | null> {
    return this.txHost.tx.user.findUnique({
      where: { name },
    });
  }

  update(id: string, data: UpdateMe): Promise<UpdateMeResponseDTO> {
    return this.txHost.tx.user.update({
      where: { id },
      data,
      select: {
        id: true,
        name: true,
        role: true,
      },
    });
  }

  selectSeason(id: string, seasonId: string): Promise<SelectSeasonResponseDTO> {
    return this.txHost.tx.user.update({
      where: { id },
      data: { selectedSeasonId: seasonId },
      select: {
        id: true,
        name: true,
        role: true,
        avatarPath: true,
        selectedSeasonId: true,
      },
    });
  }

  async findSelectedSeason(id: string): Promise<Season | null> {
    const user = await this.txHost.tx.user.findUnique({
      where: { id },
      select: { selectedSeason: true },
    });

    return user?.selectedSeason ?? null;
  }

  updateAvatarPath(id: string, avatarPath: string): Promise<User> {
    return this.txHost.tx.user.update({ where: { id }, data: { avatarPath } });
  }

  async findAvatarUrl(id: string): Promise<string | null> {
    const { avatarPath } = await this.txHost.tx.user.findUnique({
      where: { id },
      select: { avatarPath: true },
    });

    return avatarPath;
  }

  async findSquadTeamId(
    userId: string,
    seasonId: string,
  ): Promise<string | null> {
    const user = await this.txHost.tx.user.findUnique({
      where: { id: userId },
      select: { squads: { where: { seasonId }, select: { teamId: true } } },
    });

    return user?.squads[0]?.teamId ?? null;
  }

  async findDashboardTeam(
    userId: string,
    seasonId: string,
  ): Promise<Omit<
    DashboardTeamResponseDTO,
    'pointsPercentage' | 'campaign' | 'lastMatches'
  > | null> {
    const [team] = await this.txHost.tx.$queryRaw<
      Omit<
        DashboardTeamResponseDTO,
        'pointsPercentage' | 'campaign' | 'lastMatches'
      >[]
    >`
      SELECT
        t.id,
        t.name,
        t."crestUrl",
        l.name AS "leagueName",
        COALESCE(sq.formation, t.formation)::text AS formation,
        (
          SELECT COALESCE(SUM(ct.amount), 0)::int
          FROM "CoinTransaction" ct
          WHERE ct."squadId" = sq.id
        ) AS coins,
        (
          SELECT COALESCE(SUM(cp.amount), 0)::int
          FROM "CouponTransaction" cp
          WHERE cp."squadId" = sq.id
        ) AS "couponBalance"
      FROM "Squad" sq
      JOIN "Team" t ON t.id = sq."teamId"
      JOIN "League" l ON l.id = t."leagueId"
      WHERE sq."userId" = ${userId}::uuid AND sq."seasonId" = ${seasonId}::uuid
    `;

    return team ?? null;
  }

  findDashboardSquadPlayers(
    teamId: string,
    seasonId: string,
  ): Promise<(DashboardSquadPlayerResponseDTO & { isStarter: boolean })[]> {
    return this.txHost.tx.playerTeamAssignment
      .findMany({
        where: { seasonId, teamId },
        select: {
          isStarter: true,
          player: {
            select: {
              name: true,
              photoUrl: true,
              latestOverallRating: true,
              positions: { select: { position: true, isPrimary: true } },
            },
          },
        },
      })
      .then((assignments) =>
        assignments.map(({ player, isStarter }) => ({
          isStarter,
          name: player.name,
          photoUrl: player.photoUrl,
          overallRating: player.latestOverallRating,
          position:
            (
              player.positions.find((position) => position.isPrimary) ??
              player.positions[0]
            )?.position ?? 'ATA',
        })),
      );
  }

  // Sem data marcada no Match: "próxima" = ainda não jogada, na ordem
  // torneio (mais antigo primeiro) → fase → rodada → posição no chaveamento.
  // Só enxerga fases já geradas (a próxima rodada de mata-mata só existe
  // depois que a atual avança).
  findUpcomingMatches(
    teamId: string,
    seasonId: string,
    limit: number,
  ): Promise<DashboardUpcomingMatchResponseDTO[]> {
    return this.txHost.tx.match
      .findMany({
        where: {
          playedAt: null,
          awayTeamId: { not: null },
          OR: [{ homeTeamId: teamId }, { awayTeamId: teamId }],
          phase: { tournament: { seasonId, finishedAt: null } },
        },
        orderBy: [
          { phase: { tournament: { createdAt: 'asc' } } },
          { phase: { order: 'asc' } },
          { round: 'asc' },
          { bracketSlot: 'asc' },
        ],
        take: limit,
        select: {
          id: true,
          round: true,
          homeTeamId: true,
          homeTeam: { select: { name: true, crestUrl: true } },
          awayTeam: { select: { name: true, crestUrl: true } },
          phase: {
            select: { name: true, tournament: { select: { name: true } } },
          },
        },
      })
      .then((matches) =>
        matches.flatMap((match) => {
          const isHome = match.homeTeamId === teamId;
          const opponent = isHome ? match.awayTeam : match.homeTeam;

          return opponent
            ? [
                {
                  id: match.id,
                  tournamentName: match.phase.tournament.name,
                  phaseName: match.phase.name,
                  round: match.round,
                  isHome,
                  opponent,
                },
              ]
            : [];
        }),
      );
  }

  // Saldo = soma do ledger (append-only) do squad do usuário na temporada.
  // Null quando o usuário não tem squad nessa temporada.
  async findSquadBalance(
    userId: string,
    seasonId: string,
  ): Promise<SquadBalance | null> {
    const squad = await this.txHost.tx.squad.findUnique({
      where: { seasonId_userId: { seasonId, userId } },
      select: { id: true },
    });

    if (!squad) return null;

    const [coins, coupons] = await Promise.all([
      this.txHost.tx.coinTransaction.aggregate({
        where: { squadId: squad.id },
        _sum: { amount: true },
      }),
      this.txHost.tx.couponTransaction.aggregate({
        where: { squadId: squad.id },
        _sum: { amount: true },
      }),
    ]);

    return {
      coins: coins._sum.amount ?? 0,
      couponBalance: coupons._sum.amount ?? 0,
    };
  }
}
