import { StrongestPool } from '../types';
import { QuotaFillResult } from './confederation-quota.utils';
import { shuffle } from './shuffle.utils';
import { pickStrongestPool } from './strongest-pool.utils';

// Completa a lista de times de um torneio até maxTeams sem cota por
// confederação: as vagas que sobram são sorteadas entre todos os candidatos
// que ainda não estão no torneio. Contraparte de
// fillTeamsByConfederationQuota pro sorteio livre (inclusive no
// strongestPool).
export const fillTeamsFreely = (params: {
  maxTeams: number;
  chosenTeamIds: string[];
  candidateTeamIds: string[];
  strongestPool?: StrongestPool;
}): QuotaFillResult => {
  const slots = params.maxTeams - params.chosenTeamIds.length;
  const alreadyIn = new Set(params.chosenTeamIds);
  const available = params.candidateTeamIds.filter(
    (teamId) => !alreadyIn.has(teamId),
  );

  if (available.length < slots)
    return { error: 'Não há times suficientes para completar o torneio' };

  return {
    teamIds: [
      ...params.chosenTeamIds,
      ...shuffle(
        pickStrongestPool(available, slots, params.strongestPool),
      ).slice(0, slots),
    ],
  };
};
