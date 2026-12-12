import { Injectable } from '@nestjs/common';
import { calculateDirectNegotiationFee } from '../../negotiations/utils/negotiation-fee.utils';
import { GetActiveRulesetUseCase } from '../../rulesets/use-cases';
import { AuditRepository } from '../audit.repository';
import { AuditFinding, DirectNegotiationForAudit } from '../types';
import { resolveDirectNegotiationAuditFinding } from '../utils';

// Negociação direta não tem fórmula de preço pro coinAmount — só dá pra
// checar consistência estrutural do ledger. A taxa de negociação (ver
// NegotiationWindow), quando existe, tem fórmula (mesma faixa progressiva
// do mercado tradicional) e é recalculada pelo ruleset vigente na época do
// aceite (negotiation.resolvedAt), nunca pelo atual — mesmo princípio de
// AuditTransfersUseCase.
@Injectable()
export class AuditDirectNegotiationsUseCase {
  constructor(
    private readonly auditRepository: AuditRepository,
    private readonly getActiveRulesetUseCase: GetActiveRulesetUseCase,
  ) {}

  async execute(seasonId: string): Promise<AuditFinding[]> {
    const negotiations =
      await this.auditRepository.findAcceptedNegotiationsForAudit(seasonId);
    const findings: AuditFinding[] = [];

    for (const negotiation of negotiations) {
      const expectedFee = await this.resolveExpectedFee(seasonId, negotiation);
      const finding = resolveDirectNegotiationAuditFinding(
        negotiation,
        expectedFee,
      );
      if (finding) findings.push(finding);
    }

    return findings;
  }

  // outgoingPlayers/incomingPlayers já trazem isFromStrongTeam/
  // nationalityMatches snapshotados na hora do aceite (ver
  // TransfersRepository.record) — nunca recalculados com a força atual
  // do time (ver docs/regras-temporada/v1-transferencias.md, seção 9).
  // squadId do retorno não importa aqui: AuditDirectNegotiationsUseCase
  // só confere o valor da taxa, não quem pagou.
  private async resolveExpectedFee(
    seasonId: string,
    negotiation: DirectNegotiationForAudit,
  ): Promise<number> {
    const { outgoingPlayers, incomingPlayers } = negotiation;

    if (
      !negotiation.feeEnabled ||
      outgoingPlayers.length === 0 ||
      incomingPlayers.length === 0
    )
      return 0;

    const {
      transferPricing,
      initialBalance,
      strongTeams,
      nationalityDiscount,
    } = await this.getActiveRulesetUseCase.execute(
      seasonId,
      negotiation.resolvedAt ?? undefined,
    );

    return calculateDirectNegotiationFee(
      {
        proposingSquadId: 'proposing',
        targetSquadId: 'target',
        outgoingPlayers,
        incomingPlayers,
      },
      transferPricing.progressiveFeeBands,
      initialBalance.baseOverall,
      strongTeams.surcharge,
      nationalityDiscount.percentage,
    ).amount;
  }
}
