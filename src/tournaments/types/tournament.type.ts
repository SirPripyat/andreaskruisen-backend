export type GeneratedGroupMatch = {
  groupLabel: string;
  round: number;
  homeTeamId: string;
  awayTeamId: string;
};

export type GeneratedKnockoutMatch = {
  homeTeamId: string;
  // null = bye (ver buildGroupStageQualifiersBracket) — o time da casa
  // avança sem jogar.
  awayTeamId: string | null;
};

// Overall de um jogador do elenco de um time na temporada (via
// PlayerTeamAssignment) — insumo de squadStrength pros potes da fase de liga.
export type SquadPlayerRating = {
  overall: number;
  isStarter: boolean;
};

// Restringe o sorteio aos mais fortes: com N vagas, sorteia só entre os
// N * factor candidatos de maior força (ver pickStrongestPool).
export type StrongestPool = {
  strengthByTeamId: ReadonlyMap<string, number>;
  factor: number;
};
