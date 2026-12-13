import { Injectable } from '@nestjs/common';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import {
  Formation,
  Prisma,
  PrismaClient,
  Team,
} from '../../generated/prisma/client';
import { normalizeSearchTerm } from '../commons/normalize-search-term';
import {
  PaginatedResult,
  PaginationQuery,
  paginate,
} from '../commons/pagination';
import { GoalLeaderRow, TeamSummary } from '../tournaments/types';
import { ListTeamMatchesRequestDTO } from './dto';
import {
  LineupSlotInput,
  TeamCrestDimension,
  TeamMatchListItem,
  TeamRow,
  TeamSortField,
  TeamsSort,
  TeamWithRatings,
  UpdateTeamData,
} from './types';
import { TeamMatchResult, toTeamMatchListItem } from './utils';

const TEAM_SORT_COLUMN: Record<TeamSortField, string> = {
  name: 't.name',
  averageOverallRating: '"averageOverallRating"',
  averageDefenseRating: '"averageDefenseRating"',
  averageMidfieldRating: '"averageMidfieldRating"',
  averageAttackRating: '"averageAttackRating"',
};

const DEFENSE_POSITIONS = Prisma.sql`('ZAG', 'LD', 'LE')`;
const MIDFIELD_POSITIONS = Prisma.sql`('VOL', 'MC', 'MD', 'ME', 'MEI')`;
const ATTACK_POSITIONS = Prisma.sql`('PD', 'PE', 'ATA')`;

const ONLY_STARTERS_OR_WHOLE_SQUAD = Prisma.sql`(
  NOT EXISTS (SELECT 1 FROM "TeamLineupSlot" ls WHERE ls."teamId" = t.id)
  OR EXISTS (
    SELECT 1 FROM "TeamLineupSlot" ls
    WHERE ls."teamId" = t.id AND ls."playerId" = p.id
  )
)`;

@Injectable()
export class TeamsRepository {
  constructor(
    private readonly txHost: TransactionHost<
      TransactionalAdapterPrisma<PrismaClient>
    >,
  ) {}

  async findPaginated(
    filter: { name?: string; leagueId?: string },
    sort: TeamsSort,
    pagination: PaginationQuery,
  ): Promise<PaginatedResult<TeamWithRatings>> {
    const total = await this.txHost.tx.team.count({
      where: {
        ...(filter.name
          ? { nameSearch: { contains: normalizeSearchTerm(filter.name) } }
          : {}),
        ...(filter.leagueId ? { leagueId: filter.leagueId } : {}),
      },
    });

    const nameFilter = filter.name
      ? Prisma.sql`AND t."nameSearch" ILIKE ${`%${normalizeSearchTerm(filter.name)}%`}`
      : Prisma.empty;

    const leagueFilter = filter.leagueId
      ? Prisma.sql`AND l.id = ${filter.leagueId}::uuid`
      : Prisma.empty;

    const skip = (pagination.page - 1) * pagination.pageSize;
    const orderColumn = Prisma.raw(TEAM_SORT_COLUMN[sort.sortBy]);
    const orderDirection = Prisma.raw(sort.sortOrder);

    const rows = await this.txHost.tx.$queryRaw<TeamRow[]>`
      SELECT
        t.id,
        t.name,
        t."crestUrl",
        t.formation,
        l.id AS "leagueId",
        l.name AS "leagueName",
        l."logoUrl" AS "leagueLogo",
        ROUND(AVG(p."latestOverallRating")::numeric, 1)::float AS "averageOverallRating",
        ROUND(AVG(CASE WHEN pp.position IN ${DEFENSE_POSITIONS} THEN p."latestOverallRating" END)::numeric, 1)::float AS "averageDefenseRating",
        ROUND(AVG(CASE WHEN pp.position IN ${MIDFIELD_POSITIONS} THEN p."latestOverallRating" END)::numeric, 1)::float AS "averageMidfieldRating",
        ROUND(AVG(CASE WHEN pp.position IN ${ATTACK_POSITIONS} THEN p."latestOverallRating" END)::numeric, 1)::float AS "averageAttackRating"
      FROM "Team" t
      JOIN "League" l ON l.id = t."leagueId"
      LEFT JOIN "Player" p ON p."teamId" = t.id AND ${ONLY_STARTERS_OR_WHOLE_SQUAD}
      LEFT JOIN "PlayerPosition" pp ON pp."playerId" = p.id AND pp."isPrimary" = true
      WHERE true ${nameFilter} ${leagueFilter}
      GROUP BY t.id, t.name, t."crestUrl", t.formation, l.id, l.name
      ORDER BY ${orderColumn} ${orderDirection} NULLS LAST, t.name ASC
      LIMIT ${pagination.pageSize} OFFSET ${skip}
    `;

    return {
      data: rows.map((row) => ({
        id: row.id,
        name: row.name,
        crestUrl: row.crestUrl,
        formation: row.formation,
        league: {
          id: row.leagueId,
          name: row.leagueName,
          logoUrl: row.leagueLogo,
        },
        averageOverallRating: row.averageOverallRating,
        averageDefenseRating: row.averageDefenseRating,
        averageMidfieldRating: row.averageMidfieldRating,
        averageAttackRating: row.averageAttackRating,
      })),
      page: pagination.page,
      pageSize: pagination.pageSize,
      total,
      totalPages: Math.ceil(total / pagination.pageSize),
    };
  }

  async findById(id: string): Promise<TeamWithRatings | null> {
    const rows = await this.txHost.tx.$queryRaw<TeamRow[]>`
      SELECT
        t.id,
        t.name,
        t."crestUrl",
        t.formation,
        l.id AS "leagueId",
        l.name AS "leagueName",
        l."logoUrl" AS "leagueLogo",
        ROUND(AVG(p."latestOverallRating")::numeric, 1)::float AS "averageOverallRating",
        ROUND(AVG(CASE WHEN pp.position IN ${DEFENSE_POSITIONS} THEN p."latestOverallRating" END)::numeric, 1)::float AS "averageDefenseRating",
        ROUND(AVG(CASE WHEN pp.position IN ${MIDFIELD_POSITIONS} THEN p."latestOverallRating" END)::numeric, 1)::float AS "averageMidfieldRating",
        ROUND(AVG(CASE WHEN pp.position IN ${ATTACK_POSITIONS} THEN p."latestOverallRating" END)::numeric, 1)::float AS "averageAttackRating"
      FROM "Team" t
      JOIN "League" l ON l.id = t."leagueId"
      LEFT JOIN "Player" p ON p."teamId" = t.id AND ${ONLY_STARTERS_OR_WHOLE_SQUAD}
      LEFT JOIN "PlayerPosition" pp ON pp."playerId" = p.id AND pp."isPrimary" = true
      WHERE t.id = ${id}::uuid
      GROUP BY t.id, t.name, t."crestUrl", t.formation, l.id, l.name
    `;

    const row = rows[0];
    if (!row) {
      return null;
    }

    return {
      id: row.id,
      name: row.name,
      crestUrl: row.crestUrl,
      formation: row.formation,
      league: {
        id: row.leagueId,
        name: row.leagueName,
        logoUrl: row.leagueLogo,
      },
      averageOverallRating: row.averageOverallRating,
      averageDefenseRating: row.averageDefenseRating,
      averageMidfieldRating: row.averageMidfieldRating,
      averageAttackRating: row.averageAttackRating,
    };
  }

  async update(id: string, data: UpdateTeamData): Promise<void> {
    await this.txHost.tx.team.update({ where: { id }, data });
  }

  // update: {} de propósito — crestUrl aqui vem do JSON de jogadores do
  // scraper, qualidade inferior ao catálogo curado do import de escudos
  // (import-team-crests). Sobrescrever a cada import de jogadores destruía
  // o escudo já carregado; crestUrl só é setado na criação do time.
  upsertByNameAndLeague(data: {
    name: string;
    leagueId: string;
    crestUrl: string;
  }): Promise<Team> {
    return this.txHost.tx.team.upsert({
      where: { name_leagueId: { name: data.name, leagueId: data.leagueId } },
      create: data,
      update: {},
    });
  }

  async replaceLineup(
    teamId: string,
    formation: Formation,
    slots: LineupSlotInput[],
  ): Promise<void> {
    await this.txHost.tx.$transaction([
      this.txHost.tx.team.update({
        where: { id: teamId },
        data: { formation },
      }),
      this.txHost.tx.teamLineupSlot.deleteMany({ where: { teamId } }),
      this.txHost.tx.teamLineupSlot.createMany({
        data: slots.map((slot) => ({ teamId, ...slot })),
      }),
    ]);
  }

  async findIdsByNames(names: string[]): Promise<Map<string, string[]>> {
    const teams = await this.txHost.tx.team.findMany({
      where: { name: { in: names } },
      select: { id: true, name: true },
    });

    const idsByName = new Map<string, string[]>();
    for (const team of teams) {
      const ids = idsByName.get(team.name) ?? [];
      ids.push(team.id);
      idsByName.set(team.name, ids);
    }

    return idsByName;
  }

  async findCrestDimensionsByNames(
    names: string[],
  ): Promise<Map<string, TeamCrestDimension[]>> {
    const teams = await this.txHost.tx.team.findMany({
      where: { name: { in: names } },
      select: { id: true, name: true, league: { select: { name: true } } },
    });

    const dimensionsByName = new Map<string, TeamCrestDimension[]>();
    for (const team of teams) {
      const dimensions = dimensionsByName.get(team.name) ?? [];
      dimensions.push({ id: team.id, leagueName: team.league.name });
      dimensionsByName.set(team.name, dimensions);
    }

    return dimensionsByName;
  }

  async findIdsByAliases(aliases: string[]): Promise<Map<string, string>> {
    const teamAliases = await this.txHost.tx.teamAlias.findMany({
      where: { alias: { in: aliases } },
      select: { alias: true, teamId: true },
    });

    return new Map(
      teamAliases.map((teamAlias) => [teamAlias.alias, teamAlias.teamId]),
    );
  }

  async upsertAlias(alias: string, teamId: string): Promise<void> {
    await this.txHost.tx.teamAlias.upsert({
      where: { alias },
      create: { alias, teamId },
      update: { teamId },
    });
  }

  // Todo jogo já disputado pelo time (real, qualquer temporada/torneio),
  // do ponto de vista dele — já resolve quem foi o adversário e goals
  // pró/contra em vez de homeGoals/awayGoals. Ordenado do mais recente pro
  // mais antigo pra alimentar tanto "últimos 10 jogos" quanto a campanha da
  // temporada (ver computeSeasonCampaign/toRecentMatches/computeHeadToHead
  // em utils/team-campaign.utils.ts).
  async findPaginatedMatchesForTeam(
    teamId: string,
    query: ListTeamMatchesRequestDTO,
  ): Promise<PaginatedResult<TeamMatchListItem>> {
    const where: Prisma.MatchWhereInput = {
      // Exclui bye: não é uma partida de verdade (ver
      // buildGroupStageQualifiersBracket).
      awayTeamId: { not: null },
      OR: [{ homeTeamId: teamId }, { awayTeamId: teamId }],
      ...(query.status === 'played' && { playedAt: { not: null } }),
      ...(query.status === 'pending' && { playedAt: null }),
      phase: {
        ...(query.tournamentId && { tournamentId: query.tournamentId }),
        ...(query.seasonId && { tournament: { seasonId: query.seasonId } }),
      },
    };

    const result = await paginate(
      () => this.txHost.tx.match.count({ where }),
      ({ skip, take }) =>
        this.txHost.tx.match.findMany({
          where,
          skip,
          take,
          orderBy: [
            { playedAt: { sort: 'desc', nulls: 'first' } },
            { createdAt: 'desc' },
            { id: 'asc' },
          ],
          select: {
            id: true,
            playedAt: true,
            groupLabel: true,
            round: true,
            homeTeamId: true,
            awayTeamId: true,
            penaltyHomeScore: true,
            penaltyAwayScore: true,
            penaltyWinnerTeamId: true,
            homeTeam: { select: { id: true, name: true, crestUrl: true } },
            awayTeam: { select: { id: true, name: true, crestUrl: true } },
            goals: { select: { teamId: true } },
            phase: {
              select: {
                id: true,
                type: true,
                order: true,
                name: true,
                tournament: {
                  select: {
                    id: true,
                    name: true,
                    format: true,
                    seasonId: true,
                  },
                },
              },
            },
          },
        }),
      query,
    );

    return {
      ...result,
      data: result.data.map((match) => toTeamMatchListItem(teamId, match)),
    };
  }

  async findPlayedMatchesForTeam(teamId: string): Promise<TeamMatchResult[]> {
    const matches = await this.txHost.tx.match.findMany({
      where: {
        playedAt: { not: null },
        // Exclui bye: não é uma partida de verdade pra nenhum dos dois
        // lados (ver buildGroupStageQualifiersBracket).
        awayTeamId: { not: null },
        OR: [{ homeTeamId: teamId }, { awayTeamId: teamId }],
      },
      orderBy: { playedAt: 'desc' },
      select: {
        id: true,
        playedAt: true,
        homeTeamId: true,
        awayTeamId: true,
        homeTeam: { select: { id: true, name: true, crestUrl: true } },
        awayTeam: { select: { id: true, name: true, crestUrl: true } },
        goals: { select: { teamId: true } },
        phase: { select: { tournament: { select: { seasonId: true } } } },
      },
    });

    return matches.map((match) => {
      const isHome = match.homeTeamId === teamId;
      // awayTeamId: { not: null } no where acima garante que awayTeam
      // nunca é null aqui, mas o Prisma não propaga isso pro tipo.
      const opponent = (
        isHome ? match.awayTeam : match.homeTeam
      ) as TeamSummary;
      const opponentTeamId = (
        isHome ? match.awayTeamId : match.homeTeamId
      ) as string;

      let goalsFor = 0;
      let goalsAgainst = 0;
      for (const goal of match.goals) {
        if (goal.teamId === teamId) {
          goalsFor++;
        } else if (goal.teamId === opponentTeamId) {
          goalsAgainst++;
        }
      }

      return {
        matchId: match.id,
        playedAt: match.playedAt as Date,
        seasonId: match.phase.tournament.seasonId,
        opponent,
        goalsFor,
        goalsAgainst,
      };
    });
  }

  // Saldo de moedas do squad que controla esse time nessa temporada — soma
  // do ledger (ver docs/regras-temporada/saldo-inicial.md). null quando o
  // time não tem squad nessa temporada (igual ao owner: ver
  // TournamentsRepository.findOwnersByTeamIds).
  async findCoinsByTeamId(
    teamId: string,
    seasonId: string,
  ): Promise<number | null> {
    const squad = await this.txHost.tx.squad.findUnique({
      where: { seasonId_teamId: { seasonId, teamId } },
      select: { coinTransactions: { select: { amount: true } } },
    });

    if (!squad) return null;

    return squad.coinTransactions.reduce((total, t) => total + t.amount, 0);
  }

  // Mesmo raciocínio de findCoinsByTeamId, pro ledger de cupons.
  async findCouponBalanceByTeamId(
    teamId: string,
    seasonId: string,
  ): Promise<number | null> {
    const squad = await this.txHost.tx.squad.findUnique({
      where: { seasonId_teamId: { seasonId, teamId } },
      select: { couponTransactions: { select: { amount: true } } },
    });

    if (!squad) return null;

    return squad.couponTransactions.reduce((total, t) => total + t.amount, 0);
  }

  // teamId já vem fixo do parâmetro: o where filtra por Goal.teamId (o time
  // de fato naquele gol), não há ambiguidade de qual time exibir aqui.
  // Todos são do mesmo time, então jogos/fase do time não desempatam: o
  // id do jogador só deixa o corte do top N estável.
  async findTopScorersForTeam(
    teamId: string,
    limit: number,
  ): Promise<GoalLeaderRow[]> {
    const result = await this.txHost.tx.goal.groupBy({
      by: ['scorerId'],
      where: { teamId },
      _count: { scorerId: true },
      orderBy: [{ _count: { scorerId: 'desc' } }, { scorerId: 'asc' }],
      take: limit,
    });

    return result.map((row) => ({
      playerId: row.scorerId,
      teamId,
      count: row._count.scorerId,
    }));
  }

  async findTopAssistsForTeam(
    teamId: string,
    limit: number,
  ): Promise<GoalLeaderRow[]> {
    const result = await this.txHost.tx.goal.groupBy({
      by: ['assistId'],
      where: {
        teamId,
        assistId: { not: null },
      },
      _count: { assistId: true },
      orderBy: [{ _count: { assistId: 'desc' } }, { assistId: 'asc' }],
      take: limit,
    });

    return result.map((row) => ({
      playerId: row.assistId as string,
      teamId,
      count: row._count.assistId,
    }));
  }

  // Ids dos `count` times reais mais fortes do sistema por overall médio
  // do elenco (mesmo cálculo de averageOverallRating de findPaginated,
  // simplificado — só o id importa). Usada pela sobretaxa de time forte
  // (ver docs/regras-temporada/v1-transferencias.md, seção 9): jogador cujo
  // Player.teamId (time real/original, nunca o squad da fantasy league)
  // está nesse conjunto custa mais caro pra contratar. Recalculada a cada
  // troca — a força dos times muda conforme o scraper atualiza overalls,
  // então o recorte dos "10 mais fortes" não é fixo por temporada.
  async findTopStrongestTeamIds(count: number): Promise<Set<string>> {
    if (count <= 0) return new Set();

    const rows = await this.txHost.tx.$queryRaw<{ id: string }[]>`
      SELECT t.id
      FROM "Team" t
      LEFT JOIN "Player" p ON p."teamId" = t.id AND ${ONLY_STARTERS_OR_WHOLE_SQUAD}
      GROUP BY t.id
      ORDER BY AVG(p."latestOverallRating") DESC NULLS LAST
      LIMIT ${count}
    `;

    return new Set(rows.map((row) => row.id));
  }

  // Nacionalidade da liga do time (null se a liga não tem país cadastrado)
  // — usada pelo desconto de nacionalidade (ver negotiation-fee.utils.ts e
  // transfer-pricing.utils.ts): "o time do participante" nesse desconto é
  // sempre o Team real vinculado ao squad, nunca o squad em si.
  async findLeagueNationalityId(teamId: string): Promise<string | null> {
    const team = await this.txHost.tx.team.findUnique({
      where: { id: teamId },
      select: { league: { select: { countryId: true } } },
    });

    return team?.league.countryId ?? null;
  }
}
