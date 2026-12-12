import { StrongestPool } from '../types';
import { shuffle } from './shuffle.utils';

// Sem pool, devolve os candidatos como estão (sorteio uniforme). Com pool,
// devolve só os slots * factor mais fortes. Embaralha antes de ordenar pra
// empate de força não favorecer sempre o mesmo time.
export const pickStrongestPool = (
  candidateTeamIds: string[],
  slots: number,
  pool?: StrongestPool,
): string[] => {
  if (!pool) return candidateTeamIds;

  return shuffle(candidateTeamIds)
    .sort(
      (a, b) =>
        (pool.strengthByTeamId.get(b) ?? 0) -
        (pool.strengthByTeamId.get(a) ?? 0),
    )
    .slice(0, slots * pool.factor);
};
