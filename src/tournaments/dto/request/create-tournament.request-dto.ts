import { z } from 'zod';
import {
  ConfederationQuotasSchema,
  GroupStageConfigSchema,
  sumConfederationQuotas,
} from '../../schemas';
import { isValidGroupStageSetup, isValidMaxTeams } from '../../utils';

export const CreateTournamentSchema = z
  .object({
    name: z.string().min(1),
    format: z.enum(['LEAGUE', 'KNOCKOUT', 'GROUP_STAGE_KNOCKOUT', 'CHAMPIONS']),
    maxTeams: z.number().int(),
    // Times escolhidos à mão. Sem confederationQuotas, é o elenco completo do
    // torneio (as partidas da primeira fase já são geradas na criação, ver
    // CreateTournamentUseCase); com cotas, pode ter menos que maxTeams e o
    // resto é sorteado respeitando as cotas.
    teamIds: z.array(z.uuid()),
    // Obrigatório só pra format = GROUP_STAGE_KNOCKOUT (ver refines abaixo).
    groupStageConfig: GroupStageConfigSchema.optional(),
    // Opcional, vale pra qualquer formato (ver ConfederationQuotasSchema).
    confederationQuotas: ConfederationQuotasSchema.optional(),
  })
  .refine(
    (data) =>
      data.format !== 'GROUP_STAGE_KNOCKOUT' ||
      data.groupStageConfig !== undefined,
    {
      message:
        'groupStageConfig é obrigatório para o formato GROUP_STAGE_KNOCKOUT',
      path: ['groupStageConfig'],
    },
  )
  .refine(
    (data) =>
      data.format === 'GROUP_STAGE_KNOCKOUT' ||
      data.groupStageConfig === undefined,
    {
      message: 'groupStageConfig só se aplica ao formato GROUP_STAGE_KNOCKOUT',
      path: ['groupStageConfig'],
    },
  )
  .refine(
    (data) =>
      data.format === 'GROUP_STAGE_KNOCKOUT' ||
      isValidMaxTeams(data.format, data.maxTeams),
    {
      message: 'Número de times inválido para esse formato de torneio',
      path: ['maxTeams'],
    },
  )
  .refine(
    (data) =>
      data.format !== 'GROUP_STAGE_KNOCKOUT' ||
      (data.groupStageConfig !== undefined &&
        isValidGroupStageSetup(data.maxTeams, data.groupStageConfig)),
    {
      message:
        'maxTeams incompatível com groupSize/qualifiersPerGroup: precisa ser múltiplo de groupSize e o total de classificados precisa ser pelo menos 2',
      path: ['maxTeams'],
    },
  )
  .refine(
    (data) =>
      data.confederationQuotas
        ? data.teamIds.length <= data.maxTeams
        : data.teamIds.length === data.maxTeams,
    {
      message:
        'A quantidade de times deve ser igual a maxTeams (ou no máximo maxTeams quando há cotas por confederação)',
      path: ['teamIds'],
    },
  )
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

export type CreateTournamentRequestDTO = z.infer<typeof CreateTournamentSchema>;
