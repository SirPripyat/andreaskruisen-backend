import {
  calculateTraditionalMarketTransferCost,
  TransferPricingConfig,
} from '../../transfers/utils/transfer-pricing.utils';

export type SquadOveralls = {
  squadId: string;
  playerOveralls: number[];
};

export type InitialBalance = {
  squadId: string;
  initialBalance: number;
};

// Só coinsPerOverallPoint/progressiveFeeBands importam aqui — feeEnabled
// sempre false (ver calculateRawCost) já zera qualquer taxa, sobretaxa de
// time forte ou desconto de nacionalidade, então o saldo inicial nunca
// depende dessas 2 regras extras do ruleset (ver
// docs/regras-temporada/v1-transferencias.md, seção 9).
export type InitialBalancePricingConfig = Pick<
  TransferPricingConfig,
  'coinsPerOverallPoint' | 'progressiveFeeBands'
>;

// "Custo bruto" do elenco: soma, pra cada jogador acima da base, do mesmo
// cálculo de diferença de overall do mercado tradicional — com cupom, pra
// isolar só a diferença (ver docs/regras-temporada/saldo-inicial.md).
const calculateRawCost = (
  playerOveralls: number[],
  baseOverall: number,
  pricing: InitialBalancePricingConfig,
): number =>
  playerOveralls
    .filter((overall) => overall > baseOverall)
    .reduce(
      (total, overall) =>
        total +
        calculateTraditionalMarketTransferCost(
          {
            outgoingOveralls: [baseOverall],
            incomingPlayers: [
              { overall, isFromStrongTeam: false, nationalityMatches: false },
            ],
            useCoupon: true,
            feeEnabled: false,
          },
          {
            ...pricing,
            strongTeamSurcharge: 0,
            nationalityDiscountPercentage: 0,
          },
          baseOverall,
        ),
      0,
    );

// Equilibra o saldo inicial entre squads com elencos reais desiguais: quem
// tem o rawCost mais alto (elenco mais forte) começa com 0, os demais
// recebem a diferença até o teto.
export const calculateInitialBalances = (
  squads: SquadOveralls[],
  baseOverall: number,
  pricing: InitialBalancePricingConfig,
): InitialBalance[] => {
  const rawCosts = squads.map((squad) => ({
    squadId: squad.squadId,
    rawCost: calculateRawCost(squad.playerOveralls, baseOverall, pricing),
  }));

  const ceiling = Math.max(0, ...rawCosts.map(({ rawCost }) => rawCost));

  return rawCosts.map(({ squadId, rawCost }) => ({
    squadId,
    initialBalance: ceiling - rawCost,
  }));
};
