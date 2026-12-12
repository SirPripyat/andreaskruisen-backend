import {
  calculateEffectiveOverallDiff,
  calculateTraditionalMarketTransferCost,
  IncomingTransferPlayer,
  TransferPricingConfig,
} from '../transfer-pricing.utils';

const PRICING: TransferPricingConfig = {
  coinsPerOverallPoint: 10,
  progressiveFeeBands: [
    { maxOverallDiff: 2, fee: 10 },
    { maxOverallDiff: 5, fee: 20 },
    { maxOverallDiff: 8, fee: 30 },
    { maxOverallDiff: null, fee: 50 },
  ],
  strongTeamSurcharge: 0,
  nationalityDiscountPercentage: 0,
};

const BASE_OVERALL = 79;

// Monta o(s) jogador(es) que entram sem nenhuma das regras extras (ver
// seção 9 do regulamento) — a maioria dos testes só quer a diferença de
// overall, não sobretaxa/desconto.
const incoming = (...overalls: number[]): IncomingTransferPlayer[] =>
  overalls.map((overall) => ({
    overall,
    isFromStrongTeam: false,
    nationalityMatches: false,
  }));

describe('calculateTraditionalMarketTransferCost', () => {
  it.each([
    [85, 86, 20],
    [85, 87, 30],
    [85, 88, 50],
    [85, 90, 70],
    [85, 91, 90],
    [85, 93, 110],
    [75, 90, 200],
    [90, 88, 10],
    [85, 85, 10],
  ])(
    'sem cupom, %i -> %i custa %i moedas',
    (outgoingOverall, incomingOverall, expectedCost) => {
      expect(
        calculateTraditionalMarketTransferCost(
          {
            outgoingOveralls: [outgoingOverall],
            incomingPlayers: incoming(incomingOverall),
            useCoupon: false,
            feeEnabled: true,
          },
          PRICING,
          BASE_OVERALL,
        ),
      ).toBe(expectedCost);
    },
  );

  it.each([
    [85, 88, 30],
    [75, 90, 150],
    [90, 88, 0],
  ])(
    'com cupom, %i -> %i custa %i moedas',
    (outgoingOverall, incomingOverall, expectedCost) => {
      expect(
        calculateTraditionalMarketTransferCost(
          {
            outgoingOveralls: [outgoingOverall],
            incomingPlayers: incoming(incomingOverall),
            useCoupon: true,
            feeEnabled: true,
          },
          PRICING,
          BASE_OVERALL,
        ),
      ).toBe(expectedCost);
    },
  );

  it.each([
    [85, 88, 30],
    [75, 90, 150],
    [90, 88, 0],
  ])(
    'com a janela sem taxa (feeEnabled: false), %i -> %i custa %i moedas (só a diferença)',
    (outgoingOverall, incomingOverall, expectedCost) => {
      expect(
        calculateTraditionalMarketTransferCost(
          {
            outgoingOveralls: [outgoingOverall],
            incomingPlayers: incoming(incomingOverall),
            useCoupon: false,
            feeEnabled: false,
          },
          PRICING,
          BASE_OVERALL,
        ),
      ).toBe(expectedCost);
    },
  );

  // Troca multi-jogador (ver v1-transferencias.md): o custo sai do
  // pareamento ordenado, não da soma dos overalls de cada lado — somar
  // fazia cada jogador extra entregue apagar a diferença de overall real,
  // e uma troca de 2 por 1 saía pela taxa mínima.
  describe('troca multi-jogador', () => {
    it('2 jogadores saem por 1 que entra: cobra o upgrade do par, o extra abaixo da base não dá desconto', () => {
      // par (90 contra 75) = 15, extra que sai 70 está abaixo da base (79)
      // -> 15 × 10 + taxa 50
      expect(
        calculateTraditionalMarketTransferCost(
          {
            outgoingOveralls: [75, 70],
            incomingPlayers: incoming(90),
            useCoupon: false,
            feeEnabled: true,
          },
          PRICING,
          BASE_OVERALL,
        ),
      ).toBe(200);
    });

    it('2 jogadores saem por 1 que entra: o par usa o melhor que sai, o extra é o pior', () => {
      // ordena cada lado: par (90 contra 85) = 5 e o extra que sai é o 75,
      // abaixo da base (79) -> 5 × 10 + taxa 20
      expect(
        calculateTraditionalMarketTransferCost(
          {
            outgoingOveralls: [75, 85],
            incomingPlayers: incoming(90),
            useCoupon: false,
            feeEnabled: true,
          },
          PRICING,
          BASE_OVERALL,
        ),
      ).toBe(70);
    });

    it('2 jogadores saem por 1 que entra: extra que sai acima da base abate o custo', () => {
      // par (95 contra 85) = 10, extra que sai 82 abate 82 - 79 = 3
      // -> diferença 7 -> 7 × 10 + taxa 30
      expect(
        calculateTraditionalMarketTransferCost(
          {
            outgoingOveralls: [85, 82],
            incomingPlayers: incoming(95),
            useCoupon: false,
            feeEnabled: true,
          },
          PRICING,
          BASE_OVERALL,
        ),
      ).toBe(100);
    });

    it('1 jogador sai por 2 que entram: par pior conta 0 e só o extra acima da base é cobrado', () => {
      // par (82 contra 90) = 0, extra que entra 80 custa 80 - 79 = 1
      // -> 1 × 10 + taxa 10
      expect(
        calculateTraditionalMarketTransferCost(
          {
            outgoingOveralls: [90],
            incomingPlayers: incoming(82, 80),
            useCoupon: false,
            feeEnabled: true,
          },
          PRICING,
          BASE_OVERALL,
        ),
      ).toBe(20);
    });

    it('1 jogador sai por 2 piores que entram: só a taxa mínima', () => {
      // par (55 contra 80) = 0, extra que entra 50 está abaixo da base
      expect(
        calculateTraditionalMarketTransferCost(
          {
            outgoingOveralls: [80],
            incomingPlayers: incoming(55, 50),
            useCoupon: false,
            feeEnabled: true,
          },
          PRICING,
          BASE_OVERALL,
        ),
      ).toBe(10);
    });

    it('2 por 2: cada par é cobrado por si, par ruim não subsidia par bom', () => {
      // par (95 contra 90) = 5, par (60 contra 70) = 0 -> 5 × 10 + taxa 20
      expect(
        calculateTraditionalMarketTransferCost(
          {
            outgoingOveralls: [90, 70],
            incomingPlayers: incoming(95, 60),
            useCoupon: false,
            feeEnabled: true,
          },
          PRICING,
          BASE_OVERALL,
        ),
      ).toBe(70);
    });
  });

  // Regras extras (ver docs/regras-temporada/v1-transferencias.md, seção
  // 9): sobretaxa de time forte e desconto de nacionalidade.
  describe('regras extras', () => {
    it('soma a sobretaxa por jogador que entra de um time forte', () => {
      // 85 -> 86: diferença 1, taxa 10 (até 2 pontos) + sobretaxa 20
      expect(
        calculateTraditionalMarketTransferCost(
          {
            outgoingOveralls: [85],
            incomingPlayers: [
              {
                overall: 86,
                isFromStrongTeam: true,
                nationalityMatches: false,
              },
            ],
            useCoupon: false,
            feeEnabled: true,
          },
          { ...PRICING, strongTeamSurcharge: 20 },
          BASE_OVERALL,
        ),
      ).toBe(40);
    });

    it('soma 1x a sobretaxa por jogador de time forte numa troca multi-jogador', () => {
      // sai 90, entram 82 (time forte) e 80 (não): diferença 1 (par 82x90=0,
      // extra 80 soma 1) -> 1×10 de diferença + taxa mínima 10 + 1x
      // sobretaxa 20
      expect(
        calculateTraditionalMarketTransferCost(
          {
            outgoingOveralls: [90],
            incomingPlayers: [
              {
                overall: 82,
                isFromStrongTeam: true,
                nationalityMatches: false,
              },
              {
                overall: 80,
                isFromStrongTeam: false,
                nationalityMatches: false,
              },
            ],
            useCoupon: false,
            feeEnabled: true,
          },
          { ...PRICING, strongTeamSurcharge: 20 },
          BASE_OVERALL,
        ),
      ).toBe(40);
    });

    it('desconta um % da taxa progressiva quando o jogador que entra bate nacionalidade', () => {
      // 85 -> 88: diferença 3, taxa 20 -> desconto de 50% = 10 -> taxa final 10
      expect(
        calculateTraditionalMarketTransferCost(
          {
            outgoingOveralls: [85],
            incomingPlayers: [
              {
                overall: 88,
                isFromStrongTeam: false,
                nationalityMatches: true,
              },
            ],
            useCoupon: false,
            feeEnabled: true,
          },
          { ...PRICING, nationalityDiscountPercentage: 50 },
          BASE_OVERALL,
        ),
      ).toBe(40);
    });

    it('desconto de nacionalidade é proporcional numa troca multi-jogador', () => {
      // sai 90, entram 82 (bate nacionalidade) e 80 (não): diferença 1,
      // taxa mínima 10, só metade dos jogadores bate -> desconto de
      // 50% × 50% = 25% de 10 = 2,5 -> arredonda pra 3 -> taxa 7
      expect(
        calculateTraditionalMarketTransferCost(
          {
            outgoingOveralls: [90],
            incomingPlayers: [
              {
                overall: 82,
                isFromStrongTeam: false,
                nationalityMatches: true,
              },
              {
                overall: 80,
                isFromStrongTeam: false,
                nationalityMatches: false,
              },
            ],
            useCoupon: false,
            feeEnabled: true,
          },
          { ...PRICING, nationalityDiscountPercentage: 50 },
          BASE_OVERALL,
        ),
      ).toBe(17);
    });

    it('cupom zera a taxa progressiva e a sobretaxa de time forte juntas', () => {
      expect(
        calculateTraditionalMarketTransferCost(
          {
            outgoingOveralls: [85],
            incomingPlayers: [
              {
                overall: 86,
                isFromStrongTeam: true,
                nationalityMatches: false,
              },
            ],
            useCoupon: true,
            feeEnabled: true,
          },
          { ...PRICING, strongTeamSurcharge: 20 },
          BASE_OVERALL,
        ),
      ).toBe(10);
    });
  });
});

describe('calculateEffectiveOverallDiff', () => {
  it('pareia por posto, não pela ordem recebida', () => {
    expect(
      calculateEffectiveOverallDiff([70, 90], [95, 75], BASE_OVERALL),
    ).toBe(calculateEffectiveOverallDiff([90, 70], [75, 95], BASE_OVERALL));
  });

  it('volta negativo quando o lado que entra é pior, pro chamador decidir', () => {
    // entra 82 por 90: par conta 0, e o 82 que sai sem par abate 82 - 79 = 3
    expect(calculateEffectiveOverallDiff([90, 82], [80], BASE_OVERALL)).toBe(
      -3,
    );
  });
});
