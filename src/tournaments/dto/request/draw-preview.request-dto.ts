import { z } from 'zod';
import {
  ConfederationQuotasSchema,
  sumConfederationQuotas,
} from '../../schemas';

// Prévia do sorteio de times pra tela de criação de torneio: mesmas regras
// do sorteio de CreateTournamentSchema, mas não grava nada.
export const DrawPreviewSchema = z
  .object({
    maxTeams: z.number().int().min(2),
    // Já escolhidos à mão; contam dentro da cota da confederação deles.
    teamIds: z.array(z.uuid()),
    confederationQuotas: ConfederationQuotasSchema.optional(),
  })
  .refine((data) => data.teamIds.length <= data.maxTeams, {
    message: 'A quantidade de times escolhidos não pode passar de maxTeams',
    path: ['teamIds'],
  })
  .refine(
    (data) =>
      !data.confederationQuotas ||
      sumConfederationQuotas(data.confederationQuotas) === data.maxTeams,
    {
      message: 'A soma das cotas por confederação deve ser igual a maxTeams',
      path: ['confederationQuotas'],
    },
  )
  .refine((data) => new Set(data.teamIds).size === data.teamIds.length, {
    message: 'Cada time só pode aparecer uma vez',
    path: ['teamIds'],
  });

export type DrawPreviewRequestDTO = z.infer<typeof DrawPreviewSchema>;
