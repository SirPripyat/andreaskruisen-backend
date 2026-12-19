import { SquadBalance } from '../../types';

// Mesmo formato do dashboard: `hasTeam: false` em vez de `null`, porque o
// Nest responde `null` com corpo vazio e o front não consegue diferenciar
// "sem time" de resposta quebrada.
export type GetCoinsResponseDTO =
  | { hasTeam: false }
  | ({ hasTeam: true } & SquadBalance);
