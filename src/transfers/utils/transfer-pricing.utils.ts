// Faixa da taxa progressiva do mercado tradicional (ver
// docs/regras-temporada/v1-transferencias.md, seção 1). maxOverallDiff
// null = sem teto, pega essa taxa pra qualquer diferença maior que todas
// as outras faixas (substitui Infinity, que não é um valor JSON válido —
// isso vem do ruleset da season, ver src/rulesets).
export type ProgressiveFeeBand = {
  maxOverallDiff: number | null;
  fee: number;
};

export type TransferPricingConfig = {
  coinsPerOverallPoint: number;
  // Array.find() pega a primeira faixa cuja diferença de overall cabe no
  // teto — por isso precisa estar ordenado do menor pro maior
  // maxOverallDiff, com a faixa `null` (sem teto) por último.
  progressiveFeeBands: ProgressiveFeeBand[];
  // Sobretaxa fixa por jogador que entra vindo de um dos times reais mais
  // fortes do sistema (ver calculateStrongTeamSurcharge) — 0 desliga a
  // regra (ruleset.strongTeams, ver ruleset-payload.schema.ts).
  strongTeamSurcharge: number;
  // Desconto percentual (0-100) sobre a taxa progressiva por jogador que
  // entra com a mesma nacionalidade da liga do time que está contratando
  // (ver applyNationalityDiscount) — 0 desliga a regra
  // (ruleset.nationalityDiscount).
  nationalityDiscountPercentage: number;
};

// Exportada também pra negotiation-fee.utils.ts (taxa de negociação, ver
// NegotiationWindow): reaproveita a mesma faixa progressiva do ruleset em
// vez de duplicar a lógica de banda.
export const progressiveFee = (
  overallDiff: number,
  progressiveFeeBands: ProgressiveFeeBand[],
): number => {
  const band = progressiveFeeBands.find(
    (band) =>
      band.maxOverallDiff === null || overallDiff <= band.maxOverallDiff,
  );

  return band.fee;
};

const sumAboveBase = (overalls: number[], baseOverall: number): number =>
  overalls.reduce(
    (total, overall) => total + Math.max(0, overall - baseOverall),
    0,
  );

// Diferença de overall que a troca realmente representa, por pareamento
// ordenado: cada lado é ordenado do maior overall pro menor e os jogadores
// são pareados por posto (melhor que entra contra melhor que sai, segundo
// contra segundo). Cada par cobra só o upgrade — par em que o jogador que
// entra é pior conta 0, pra um par ruim não subsidiar outro bom. O jogador
// sem par é medido contra o baseOverall da economia (mesma régua do saldo
// inicial, ver initial-balance.utils.ts): entrando, soma o que tem acima
// da base; saindo, desconta.
//
// Comparar a soma dos overalls dos dois lados (como era antes) não funciona
// com lados de tamanhos diferentes, porque mistura qualidade com
// quantidade: cada jogador extra entregue inflava a soma de saída em ~80
// pontos e apagava a diferença de overall real, deixando uma troca de 2
// por 1 sair pela taxa mínima.
//
// Pode voltar negativo (o lado que entra é pior) — quem calcula custo
// trava em 0, quem decide a taxa de negociação direta usa o sinal pra
// saber qual squad levou vantagem.
export const calculateEffectiveOverallDiff = (
  outgoingOveralls: number[],
  incomingOveralls: number[],
  baseOverall: number,
): number => {
  const outgoing = [...outgoingOveralls].sort((a, b) => b - a);
  const incoming = [...incomingOveralls].sort((a, b) => b - a);
  const pairs = Math.min(outgoing.length, incoming.length);

  const pairedUpgrade = incoming
    .slice(0, pairs)
    .reduce(
      (total, overall, index) => total + Math.max(0, overall - outgoing[index]),
      0,
    );

  return (
    pairedUpgrade +
    sumAboveBase(incoming.slice(pairs), baseOverall) -
    sumAboveBase(outgoing.slice(pairs), baseOverall)
  );
};

// Sobretaxa por craque (ver docs/regras-temporada/v1-transferencias.md,
// seção 9): soma um valor fixo por jogador que entra e pertence a um dos
// times reais mais fortes do sistema — não é coberta pelo desconto de
// nacionalidade (são taxas de natureza diferente: uma penaliza trazer um
// craque, a outra premia afinidade), mas é zerada pelo cupom junto com a
// taxa progressiva (ver calculateTraditionalMarketTransferCost).
export const calculateStrongTeamSurcharge = (
  isFromStrongTeamFlags: boolean[],
  surchargePerPlayer: number,
): number => isFromStrongTeamFlags.filter(Boolean).length * surchargePerPlayer;

// Desconto por afinidade (ver docs/regras-temporada/v1-transferencias.md,
// seção 9): reduz a taxa progressiva proporcionalmente à fração dos
// jogadores que entram com a mesma nacionalidade da liga do time que está
// contratando. Com 1 jogador de cada lado (caso comum) o desconto é tudo
// ou nada; numa troca multi-jogador, só a fração que combina conta.
// Nunca deixa a taxa negativa, e não se aplica à sobretaxa de time forte.
export const applyNationalityDiscount = (
  fee: number,
  nationalityMatchesFlags: boolean[],
  discountPercentage: number,
): number => {
  if (nationalityMatchesFlags.length === 0 || discountPercentage <= 0)
    return fee;

  const matchingFraction =
    nationalityMatchesFlags.filter(Boolean).length /
    nationalityMatchesFlags.length;

  const discount = Math.round(
    fee * matchingFraction * (discountPercentage / 100),
  );

  return Math.max(0, fee - discount);
};

export type IncomingTransferPlayer = {
  overall: number;
  // Player.teamId (time real/original, nunca o squad da fantasy league)
  // está entre os N times mais fortes do sistema no momento da troca —
  // ver TeamsRepository.findTopStrongestTeamIds.
  isFromStrongTeam: boolean;
  // Player.nationalityId bate com a nacionalidade da liga do time do squad
  // que está contratando — ver TeamsRepository.findLeagueNationalityId.
  nationalityMatches: boolean;
};

export type TraditionalMarketTransferPricingInput = {
  // Overall de cada jogador que sai — 1 no caso comum, até 2 numa troca
  // multi-jogador (ver v1-transferencias.md).
  outgoingOveralls: number[];
  // Jogador(es) que entram, com os sinalizadores das regras novas de
  // sobretaxa/desconto — mesma cardinalidade de outgoingOveralls (1 ou 2).
  incomingPlayers: IncomingTransferPlayer[];
  useCoupon: boolean;
  // Snapshot de NegotiationWindow.feeEnabled vigente (ver
  // GetOpenNegotiationWindowUseCase) — com a janela sem taxa, só o custo
  // base (diferença × coinsPerOverallPoint) é cobrado, sem sobretaxa nem
  // desconto (as duas são "taxa", não custo de diferença de overall).
  feeEnabled: boolean;
};

// Custo = (diferença de overall × coinsPerOverallPoint) + taxa. A taxa é
// (taxa progressiva − desconto de nacionalidade) + sobretaxa de time forte
// — tudo zerado de uma vez quando a janela não cobra taxa ou o cupom é
// usado (o cupom "elimina a taxa", não só a progressiva — ver seção 3 do
// regulamento). Diferença negativa ou nula (lado que entra não é melhor)
// ainda paga a taxa mínima quando feeEnabled — toda contratação está
// sujeita a ela.
export const calculateTraditionalMarketTransferCost = (
  input: TraditionalMarketTransferPricingInput,
  pricing: TransferPricingConfig,
  baseOverall: number,
): number => {
  const overallDiff = Math.max(
    0,
    calculateEffectiveOverallDiff(
      input.outgoingOveralls,
      input.incomingPlayers.map((player) => player.overall),
      baseOverall,
    ),
  );

  const fee =
    input.feeEnabled && !input.useCoupon
      ? applyNationalityDiscount(
          progressiveFee(overallDiff, pricing.progressiveFeeBands),
          input.incomingPlayers.map((player) => player.nationalityMatches),
          pricing.nationalityDiscountPercentage,
        ) +
        calculateStrongTeamSurcharge(
          input.incomingPlayers.map((player) => player.isFromStrongTeam),
          pricing.strongTeamSurcharge,
        )
      : 0;

  return overallDiff * pricing.coinsPerOverallPoint + fee;
};
