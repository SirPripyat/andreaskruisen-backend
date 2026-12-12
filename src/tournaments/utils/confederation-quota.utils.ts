import { Confederation } from '../../../generated/prisma/client';
import { ConfederationQuotas } from '../schemas';
import { StrongestPool } from '../types';
import { shuffle } from './shuffle.utils';
import { pickStrongestPool } from './strongest-pool.utils';

export type QuotaFillResult = { teamIds: string[] } | { error: string };

// Completa a lista de times de um torneio até bater as cotas por
// confederação. Os times escolhidos à mão (chosenTeamIds) contam dentro da
// cota da confederação deles; as vagas que sobram em cada confederação são
// sorteadas entre os candidatos dela que ainda não estão no torneio.
// Função pura: quem chama resolve a confederação de cada time escolhido e
// os candidatos de cada confederação. Com strongestPool, as vagas de cada
// confederação são sorteadas só entre os mais fortes dela.
export const fillTeamsByConfederationQuota = (params: {
  quotas: ConfederationQuotas;
  chosenTeamIds: string[];
  confederationByTeamId: ReadonlyMap<string, Confederation | null>;
  candidatesByConfederation: ReadonlyMap<Confederation, string[]>;
  strongestPool?: StrongestPool;
}): QuotaFillResult => {
  const remaining = new Map<Confederation, number>(
    Object.entries(params.quotas) as [Confederation, number][],
  );

  for (const teamId of params.chosenTeamIds) {
    const confederation = params.confederationByTeamId.get(teamId) ?? null;

    if (!confederation)
      return {
        error:
          'Time escolhido sem confederação definida (liga sem país classificado)',
      };

    const slots = remaining.get(confederation) ?? 0;

    if (slots <= 0)
      return {
        error: `Times escolhidos excedem a cota da confederação ${confederation}`,
      };

    remaining.set(confederation, slots - 1);
  }

  const alreadyIn = new Set(params.chosenTeamIds);
  const picked: string[] = [];

  for (const [confederation, slots] of remaining) {
    if (slots === 0) continue;

    const available = (
      params.candidatesByConfederation.get(confederation) ?? []
    ).filter((teamId) => !alreadyIn.has(teamId));

    if (available.length < slots)
      return {
        error: `Não há times suficientes da confederação ${confederation} para completar a cota`,
      };

    picked.push(
      ...shuffle(
        pickStrongestPool(available, slots, params.strongestPool),
      ).slice(0, slots),
    );
  }

  return { teamIds: [...params.chosenTeamIds, ...picked] };
};
