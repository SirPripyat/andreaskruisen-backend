import { AuditDirectNegotiationsUseCase } from '../audit-direct-negotiations.use-case';
import { AuditSquadBalancesUseCase } from '../audit-squad-balances.use-case';
import { AuditTournamentPrizesUseCase } from '../audit-tournament-prizes.use-case';
import { AuditTransfersUseCase } from '../audit-transfers.use-case';
import { RunSeasonAuditUseCase } from '../run-season-audit.use-case';

const buildUseCase = (findings: unknown[]) => {
  const auditSquadBalancesUseCase = {
    execute: jest.fn().mockResolvedValue(findings),
  } as unknown as AuditSquadBalancesUseCase;
  const auditTransfersUseCase = {
    execute: jest.fn().mockResolvedValue([]),
  } as unknown as AuditTransfersUseCase;
  const auditDirectNegotiationsUseCase = {
    execute: jest.fn().mockResolvedValue([]),
  } as unknown as AuditDirectNegotiationsUseCase;
  const auditTournamentPrizesUseCase = {
    execute: jest.fn().mockResolvedValue([]),
  } as unknown as AuditTournamentPrizesUseCase;

  return new RunSeasonAuditUseCase(
    auditSquadBalancesUseCase,
    auditTransfersUseCase,
    auditDirectNegotiationsUseCase,
    auditTournamentPrizesUseCase,
  );
};

describe('RunSeasonAuditUseCase', () => {
  it('junta as divergências de todas as auditorias no relatório', async () => {
    const useCase = buildUseCase([{ issue: 'saldo negativo' }]);

    const report = await useCase.execute('season-1');

    expect(report.seasonId).toBe('season-1');
    expect(report.findings).toEqual([{ issue: 'saldo negativo' }]);
  });

  it('devolve relatório vazio quando não há divergência', async () => {
    const useCase = buildUseCase([]);

    const report = await useCase.execute('season-1');

    expect(report.findings).toEqual([]);
  });
});
