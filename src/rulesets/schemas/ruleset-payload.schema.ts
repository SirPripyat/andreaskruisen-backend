import { z } from 'zod';

// Tabela de prêmios de torneio (ver tournament-prizes.utils.ts).
// groupPositionAmounts: valor por posição final na fase de grupos/liga,
// índice 0 = 1º lugar. A última posição listada vale pra ela e pra todas
// as piores (ex.: [15,12,9,7,5,3,1] cobre o 7º lugar em diante com 1).
const RulesetPrizeTableSchema = z.object({
  matchResult: z.object({
    win: z.number().int().nonnegative(),
    draw: z.number().int().nonnegative(),
    loss: z.number().int().nonnegative(),
  }),
  groupPositionAmounts: z.array(z.number().int().nonnegative()).min(1),
  phaseAdvance: z.number().int().nonnegative(),
  champion: z.number().int().nonnegative(),
  runnerUp: z.number().int().nonnegative(),
});

// Preço da troca no mercado tradicional (ver transfer-pricing.utils.ts):
// custo = diferença de overall × coinsPerOverallPoint + taxa progressiva.
// maxOverallDiff null = sem teto, essa é a taxa pra qualquer diferença
// maior que todas as outras faixas (JSON não tem Infinity — ver
// transfer-pricing.utils.ts pra como isso é lido).
const ProgressiveFeeBandSchema = z.object({
  maxOverallDiff: z.number().int().positive().nullable(),
  fee: z.number().int().nonnegative(),
});

const TransferPricingSchema = z.object({
  coinsPerOverallPoint: z.number().int().nonnegative(),
  progressiveFeeBands: z.array(ProgressiveFeeBandSchema).min(1),
});

// Overall-base pro cálculo do saldo inicial (ver initial-balance.utils.ts).
const InitialBalanceSchema = z.object({
  baseOverall: z.number().int().nonnegative(),
});

// Teto de acúmulo de cupons de isenção de taxa por squad (ver
// transfer-coupon.utils.ts).
const CouponSchema = z.object({
  cap: z.number().int().nonnegative(),
});

// Cooldown de transferência (ver transfer-cooldown.utils.ts): um jogador
// que chegou a um time numa janela só pode ser negociado de novo depois
// que `windows` outras janelas tiverem aberto (a própria janela de chegada
// não conta). 0 = sem cooldown, qualquer jogador pode ser negociado de
// novo na janela seguinte. Default 0 preserva o comportamento de qualquer
// ruleset salvo antes dessa regra existir — ver nota sobre .default()
// abaixo.
const TransferCooldownSchema = z.object({
  windows: z.number().int().nonnegative(),
});

// Sobretaxa por contratar jogador de um dos `count` times reais mais
// fortes do sistema (por overall médio do elenco, ver
// TeamsRepository.findTopStrongestTeamIds) — soma `surcharge` moedas por
// jogador que entra nessas condições, além do custo normal. Default
// count=0 desliga a regra (nenhum time entra no recorte).
const StrongTeamsSchema = z.object({
  count: z.number().int().nonnegative(),
  surcharge: z.number().int().nonnegative(),
});

// Desconto percentual sobre a taxa progressiva quando o jogador que entra
// tem a mesma nacionalidade da liga do time do squad que está contratando
// (ver transfer-pricing.utils.ts, applyNationalityDiscount). Numa troca
// multi-jogador, o desconto é proporcional: só a fração dos jogadores que
// entram com nacionalidade compatível. Default 0 desliga a regra.
const NationalityDiscountSchema = z.object({
  percentage: z.number().int().min(0).max(100),
});

export const RulesetPayloadSchema = z.object({
  prizes: RulesetPrizeTableSchema,
  transferPricing: TransferPricingSchema,
  initialBalance: InitialBalanceSchema,
  coupon: CouponSchema,
  // .default(): essas 3 seções não existiam em ruleset nenhum antes dessa
  // feature (ver docs/regras-temporada/v1-transferencias.md). Sem default,
  // GetActiveRulesetUseCase.execute() quebraria pra toda season criada
  // antes de hoje, porque o payload salvo no banco não tem essas chaves.
  // Com o default em 0, o comportamento de qualquer season antiga continua
  // idêntico ao de antes (sem cooldown, sem sobretaxa, sem desconto) até
  // alguém versionar um novo ruleset pra ela com valores reais.
  transferCooldown: TransferCooldownSchema.default({ windows: 0 }),
  strongTeams: StrongTeamsSchema.default({ count: 0, surcharge: 0 }),
  nationalityDiscount: NationalityDiscountSchema.default({ percentage: 0 }),
});

export type RulesetPrizeTable = z.infer<typeof RulesetPrizeTableSchema>;

// Declarado à mão, não via z.infer: nullable() dentro de um z.object()
// gera `maxOverallDiff?: number` no tipo estático dessa versão do zod
// (some o `| null`) mesmo validando null certinho em runtime — só o tipo
// fica errado. Validação continua pelo TransferPricingSchema.
export type RulesetTransferPricing = {
  coinsPerOverallPoint: number;
  progressiveFeeBands: { maxOverallDiff: number | null; fee: number }[];
};

export type RulesetInitialBalance = z.infer<typeof InitialBalanceSchema>;
export type RulesetCoupon = z.infer<typeof CouponSchema>;
export type RulesetTransferCooldown = z.infer<typeof TransferCooldownSchema>;
export type RulesetStrongTeams = z.infer<typeof StrongTeamsSchema>;
export type RulesetNationalityDiscount = z.infer<
  typeof NationalityDiscountSchema
>;

export type RulesetPayload = {
  prizes: RulesetPrizeTable;
  transferPricing: RulesetTransferPricing;
  initialBalance: RulesetInitialBalance;
  coupon: RulesetCoupon;
  transferCooldown: RulesetTransferCooldown;
  strongTeams: RulesetStrongTeams;
  nationalityDiscount: RulesetNationalityDiscount;
};
