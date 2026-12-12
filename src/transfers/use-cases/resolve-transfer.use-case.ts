import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Squad } from '../../../generated/prisma/client';
import { AuthenticatedUser } from '../../auth/types';
import { OpenNegotiationWindow } from '../../negotiation-window/types';
import { GetOpenNegotiationWindowUseCase } from '../../negotiation-window/use-cases';
import { GetActiveRulesetUseCase } from '../../rulesets/use-cases';
import { SeasonsRepository } from '../../seasons/seasons.repository';
import { SquadsRepository } from '../../squads/squads.repository';
import { TeamsRepository } from '../../teams/teams.repository';
import { CreateTransferRequestDTO } from '../dto';
import { TransfersRepository } from '../transfers.repository';
import {
  TransferAssignment,
  TransferAssignmentWithPricingSnapshot,
} from '../types';
import { remainingCooldownWindows } from '../utils/transfer-cooldown.utils';
import {
  calculateTraditionalMarketTransferCost,
  TransferPricingConfig,
} from '../utils/transfer-pricing.utils';

export type ResolvedTransfer = {
  squad: Squad;
  // Até 2 jogadores de cada lado (troca multi-jogador, ver
  // v1-transferencias.md) — 1 no caso comum. Já com as regras extras
  // resolvidas (ver TransferAssignmentWithPricingSnapshot), prontos pra
  // CreateTransferUseCase gravar o snapshot junto com a troca.
  outgoing: TransferAssignmentWithPricingSnapshot[];
  incoming: TransferAssignmentWithPricingSnapshot[];
  cost: number;
  balance: number;
  useCoupon: boolean;
  couponBalance: number;
  feeEnabled: boolean;
  // Janela em que a troca está acontecendo — TransfersRepository.record
  // estampa esse id em PlayerTeamAssignment.arrivedInWindowId de quem
  // muda de time (ver transfer-cooldown.utils.ts).
  windowId: string;
};

// Validações e cálculo compartilhados entre criar uma transferência de
// verdade (CreateTransferUseCase) e só pedir uma prévia de custo
// (QuoteTransferUseCase) — as duas precisam resolver exatamente a mesma
// coisa, só uma delas escreve no final.
@Injectable()
export class ResolveTransferUseCase {
  constructor(
    private readonly transfersRepository: TransfersRepository,
    private readonly seasonsRepository: SeasonsRepository,
    private readonly squadsRepository: SquadsRepository,
    private readonly teamsRepository: TeamsRepository,
    private readonly getActiveRulesetUseCase: GetActiveRulesetUseCase,
    private readonly getOpenNegotiationWindowUseCase: GetOpenNegotiationWindowUseCase,
  ) {}

  async execute(
    seasonId: string,
    actingUser: AuthenticatedUser,
    dto: CreateTransferRequestDTO,
  ): Promise<ResolvedTransfer> {
    await this.ensureSeasonExists(seasonId);
    const window = await this.ensureNegotiationWindowOpen(seasonId);

    const {
      transferPricing,
      initialBalance,
      transferCooldown,
      strongTeams,
      nationalityDiscount,
    } = await this.getActiveRulesetUseCase.execute(seasonId);

    const outgoing = await this.getOutgoingAssignmentsOrThrow(
      seasonId,
      dto.outgoingPlayerIds,
    );
    this.ensureNoneLocked(outgoing, window.sequence, transferCooldown.windows);

    // Admin pode agir em nome de qualquer time (ver CLAUDE.md do backend) —
    // o squad que paga é sempre o do time de saída, não o do admin.
    // Participante só pode mexer no próprio squad.
    const squad =
      actingUser.role === 'ADMIN'
        ? await this.getSquadByTeamOrThrow(outgoing[0].team.id, seasonId)
        : await this.getOwnSquadOrThrow(actingUser.id, seasonId, outgoing);
    const incoming = await this.getIncomingAssignmentsOrThrow(
      seasonId,
      dto.incomingPlayerIds,
      outgoing,
    );

    const couponBalance = await this.transfersRepository.findSquadCouponBalance(
      squad.id,
    );
    this.ensureCouponAvailableIfRequested(dto.useCoupon, couponBalance);

    // squad.teamId é onde `incoming` aterrissa, incoming[0].team.id é onde
    // `outgoing` aterrissa (ver record()/swap(): outgoing e incoming
    // trocam de time entre si) — a nacionalidade que importa pra cada lado
    // é a do time de destino, não a do time de origem.
    const [
      strongTeamIds,
      squadTeamNationalityId,
      counterpartTeamNationalityId,
    ] = await Promise.all([
      this.teamsRepository.findTopStrongestTeamIds(strongTeams.count),
      this.teamsRepository.findLeagueNationalityId(squad.teamId),
      this.teamsRepository.findLeagueNationalityId(incoming[0].team.id),
    ]);

    const withSnapshot = (
      assignment: TransferAssignment,
      destinationNationalityId: string | null,
    ): TransferAssignmentWithPricingSnapshot => ({
      ...assignment,
      isFromStrongTeam: strongTeamIds.has(assignment.player.realTeamId),
      nationalityMatches:
        assignment.player.nationalityId === destinationNationalityId,
    });

    const outgoingWithSnapshot = outgoing.map((assignment) =>
      withSnapshot(assignment, counterpartTeamNationalityId),
    );
    const incomingWithSnapshot = incoming.map((assignment) =>
      withSnapshot(assignment, squadTeamNationalityId),
    );

    const pricingConfig: TransferPricingConfig = {
      ...transferPricing,
      strongTeamSurcharge: strongTeams.surcharge,
      nationalityDiscountPercentage: nationalityDiscount.percentage,
    };

    const cost = calculateTraditionalMarketTransferCost(
      {
        outgoingOveralls: outgoing.map(
          (assignment) => assignment.player.overall,
        ),
        incomingPlayers: incomingWithSnapshot.map((assignment) => ({
          overall: assignment.player.overall,
          isFromStrongTeam: assignment.isFromStrongTeam,
          nationalityMatches: assignment.nationalityMatches,
        })),
        useCoupon: dto.useCoupon,
        feeEnabled: window.feeEnabled,
      },
      pricingConfig,
      initialBalance.baseOverall,
    );

    const balance = await this.transfersRepository.findSquadBalance(squad.id);

    return {
      squad,
      outgoing: outgoingWithSnapshot,
      incoming: incomingWithSnapshot,
      cost,
      balance,
      useCoupon: dto.useCoupon,
      couponBalance,
      feeEnabled: window.feeEnabled,
      windowId: window.id,
    };
  }

  private async ensureSeasonExists(seasonId: string): Promise<void> {
    const season = await this.seasonsRepository.findById(seasonId);

    if (!season) throw new NotFoundException('Temporada não encontrada');
  }

  private async ensureNegotiationWindowOpen(
    seasonId: string,
  ): Promise<OpenNegotiationWindow> {
    const window = await this.getOpenNegotiationWindowUseCase.execute(seasonId);

    if (!window)
      throw new ConflictException(
        'Transferências só são permitidas com a janela de negociação aberta',
      );

    return window;
  }

  // Cooldown de transferência (ver transfer-cooldown.utils.ts): nenhum
  // jogador que está saindo pode ainda estar na janela de carência desde
  // que chegou a esse time.
  private ensureNoneLocked(
    outgoing: TransferAssignment[],
    currentWindowSequence: number,
    cooldownWindows: number,
  ): void {
    const locked = outgoing.find(
      (assignment) =>
        remainingCooldownWindows(
          assignment.arrivedInWindowSequence,
          currentWindowSequence,
          cooldownWindows,
        ) > 0,
    );

    if (!locked) return;

    const remaining = remainingCooldownWindows(
      locked.arrivedInWindowSequence,
      currentWindowSequence,
      cooldownWindows,
    );

    throw new ConflictException(
      `${locked.player.name} ainda está em cooldown: faltam ${remaining} janela(s) abrir antes de poder negociá-lo de novo`,
    );
  }

  // Participante: squad é o próprio, e os jogadores de saída precisam
  // estar nesse squad (senão estaria tentando negociar time de outra
  // pessoa) — já vêm garantidos do mesmo time entre si (ver
  // ensureSameTeam em getOutgoingAssignmentsOrThrow).
  private async getOwnSquadOrThrow(
    userId: string,
    seasonId: string,
    outgoing: TransferAssignment[],
  ): Promise<Squad> {
    const squad = await this.squadsRepository.findByUserAndSeason(
      userId,
      seasonId,
    );

    if (!squad)
      throw new NotFoundException(
        'Você ainda não escolheu um time nessa temporada',
      );

    if (outgoing[0].team.id !== squad.teamId)
      throw new ForbiddenException('Esse jogador não está no seu time');

    return squad;
  }

  // Admin: squad é sempre o do time de saída escolhido, nunca o do admin.
  private async getSquadByTeamOrThrow(
    teamId: string,
    seasonId: string,
  ): Promise<Squad> {
    const squad = await this.squadsRepository.findByTeamAndSeason(
      teamId,
      seasonId,
    );

    if (!squad)
      throw new NotFoundException(
        'Esse time ainda não tem um squad nessa temporada',
      );

    return squad;
  }

  private async getOutgoingAssignmentsOrThrow(
    seasonId: string,
    playerIds: string[],
  ): Promise<TransferAssignment[]> {
    const outgoing = await this.findAssignmentsOrThrow(
      seasonId,
      playerIds,
      'Jogador que sai não encontrado nessa temporada',
    );

    this.ensureSameTeam(
      outgoing,
      'Os jogadores que saem precisam ser todos do mesmo time',
    );

    return outgoing;
  }

  private async getIncomingAssignmentsOrThrow(
    seasonId: string,
    playerIds: string[],
    outgoing: TransferAssignment[],
  ): Promise<TransferAssignment[]> {
    const incoming = await this.findAssignmentsOrThrow(
      seasonId,
      playerIds,
      'Jogador que entra não encontrado nessa temporada',
    );

    this.ensureSameTeam(
      incoming,
      'Os jogadores que entram precisam ser todos do mesmo time',
    );

    if (incoming[0].team.id === outgoing[0].team.id)
      throw new BadRequestException('Os jogadores já estão no mesmo time');

    return incoming;
  }

  private async findAssignmentsOrThrow(
    seasonId: string,
    playerIds: string[],
    notFoundMessage: string,
  ): Promise<TransferAssignment[]> {
    const assignments = await Promise.all(
      playerIds.map((playerId) =>
        this.transfersRepository.findAssignment(seasonId, playerId),
      ),
    );

    if (assignments.some((assignment) => !assignment))
      throw new NotFoundException(notFoundMessage);

    return assignments as TransferAssignment[];
  }

  // Troca multi-jogador (ver v1-transferencias.md) ainda é bilateral: os
  // jogadores de um mesmo lado precisam vir todos do mesmo time, senão não
  // tem como resolver pra qual squad cada um pertence.
  private ensureSameTeam(
    assignments: TransferAssignment[],
    message: string,
  ): void {
    const teamIds = new Set(
      assignments.map((assignment) => assignment.team.id),
    );

    if (teamIds.size > 1) throw new BadRequestException(message);
  }

  private ensureCouponAvailableIfRequested(
    useCoupon: boolean,
    couponBalance: number,
  ): void {
    if (!useCoupon) return;
    if (couponBalance > 0) return;

    throw new ConflictException(
      'Você não tem cupom de isenção de taxa disponível',
    );
  }
}
