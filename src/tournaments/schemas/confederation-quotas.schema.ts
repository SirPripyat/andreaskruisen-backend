import { z } from 'zod';
import { Confederation } from '../../../generated/prisma/enums';

// Quantos times de cada confederação o torneio precisa ter (ex.: { UEFA: 10,
// CONMEBOL: 4, CONCACAF: 2 }). Confederação ausente = nenhuma vaga. A soma
// precisa bater com maxTeams (ver CreateTournamentSchema); as vagas não
// preenchidas pelos times escolhidos à mão são sorteadas (ver
// fillTeamsByConfederationQuota).
export const ConfederationQuotasSchema = z.partialRecord(
  z.enum(Confederation),
  z.number().int().min(1),
);

export type ConfederationQuotas = z.infer<typeof ConfederationQuotasSchema>;

export const sumConfederationQuotas = (quotas: ConfederationQuotas): number =>
  Object.values(quotas).reduce<number>((sum, slots) => sum + (slots ?? 0), 0);
