import { RulesetPayloadSchema } from '../ruleset-payload.schema';

const VALID_PAYLOAD = {
  prizes: {
    matchResult: { win: 15, draw: 12, loss: 9 },
    groupPositionAmounts: [15, 12, 9, 7, 5, 3, 1],
    phaseAdvance: 10,
    champion: 20,
    runnerUp: 10,
  },
  transferPricing: {
    coinsPerOverallPoint: 10,
    progressiveFeeBands: [
      { maxOverallDiff: 2, fee: 10 },
      { maxOverallDiff: 5, fee: 20 },
      { maxOverallDiff: 8, fee: 30 },
      { maxOverallDiff: null, fee: 50 },
    ],
  },
  initialBalance: {
    baseOverall: 79,
  },
  coupon: {
    cap: 4,
  },
};

describe('RulesetPayloadSchema', () => {
  it('aceita um payload válido', () => {
    expect(RulesetPayloadSchema.safeParse(VALID_PAYLOAD).success).toBe(true);
  });

  it('rejeita matchResult.win negativo', () => {
    const result = RulesetPayloadSchema.safeParse({
      ...VALID_PAYLOAD,
      prizes: {
        ...VALID_PAYLOAD.prizes,
        matchResult: { win: -1, draw: 12, loss: 9 },
      },
    });
    expect(result.success).toBe(false);
  });

  it('rejeita groupPositionAmounts vazio', () => {
    const result = RulesetPayloadSchema.safeParse({
      ...VALID_PAYLOAD,
      prizes: { ...VALID_PAYLOAD.prizes, groupPositionAmounts: [] },
    });
    expect(result.success).toBe(false);
  });

  it('rejeita payload sem a seção prizes', () => {
    const { prizes, ...rest } = VALID_PAYLOAD;
    expect(RulesetPayloadSchema.safeParse(rest).success).toBe(false);
  });

  it('aceita progressiveFeeBands com maxOverallDiff null (sem teto)', () => {
    const result = RulesetPayloadSchema.safeParse(VALID_PAYLOAD);
    expect(result.success).toBe(true);
  });

  it('rejeita progressiveFeeBands vazio', () => {
    const result = RulesetPayloadSchema.safeParse({
      ...VALID_PAYLOAD,
      transferPricing: {
        ...VALID_PAYLOAD.transferPricing,
        progressiveFeeBands: [],
      },
    });
    expect(result.success).toBe(false);
  });

  it('rejeita initialBalance.baseOverall negativo', () => {
    const result = RulesetPayloadSchema.safeParse({
      ...VALID_PAYLOAD,
      initialBalance: { baseOverall: -1 },
    });
    expect(result.success).toBe(false);
  });

  it('rejeita coupon.cap negativo', () => {
    const result = RulesetPayloadSchema.safeParse({
      ...VALID_PAYLOAD,
      coupon: { cap: -1 },
    });
    expect(result.success).toBe(false);
  });

  // transferCooldown/strongTeams/nationalityDiscount não existiam em
  // ruleset nenhum antes dessa feature — têm que ter default, senão todo
  // ruleset salvo antes de hoje quebraria no GetActiveRulesetUseCase (ver
  // comentário no schema).
  it('preenche transferCooldown/strongTeams/nationalityDiscount com default quando ausentes (ruleset salvo antes da feature)', () => {
    const result = RulesetPayloadSchema.safeParse(VALID_PAYLOAD);

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.transferCooldown).toEqual({ windows: 0 });
    expect(result.data.strongTeams).toEqual({ count: 0, surcharge: 0 });
    expect(result.data.nationalityDiscount).toEqual({ percentage: 0 });
  });

  it('aceita valores explícitos pras 3 seções novas', () => {
    const result = RulesetPayloadSchema.safeParse({
      ...VALID_PAYLOAD,
      transferCooldown: { windows: 1 },
      strongTeams: { count: 10, surcharge: 20 },
      nationalityDiscount: { percentage: 25 },
    });

    expect(result.success).toBe(true);
  });

  it('rejeita transferCooldown.windows negativo', () => {
    const result = RulesetPayloadSchema.safeParse({
      ...VALID_PAYLOAD,
      transferCooldown: { windows: -1 },
    });
    expect(result.success).toBe(false);
  });

  it('rejeita strongTeams.count ou surcharge negativo', () => {
    expect(
      RulesetPayloadSchema.safeParse({
        ...VALID_PAYLOAD,
        strongTeams: { count: -1, surcharge: 20 },
      }).success,
    ).toBe(false);
    expect(
      RulesetPayloadSchema.safeParse({
        ...VALID_PAYLOAD,
        strongTeams: { count: 10, surcharge: -1 },
      }).success,
    ).toBe(false);
  });

  it('rejeita nationalityDiscount.percentage fora de 0-100', () => {
    expect(
      RulesetPayloadSchema.safeParse({
        ...VALID_PAYLOAD,
        nationalityDiscount: { percentage: -1 },
      }).success,
    ).toBe(false);
    expect(
      RulesetPayloadSchema.safeParse({
        ...VALID_PAYLOAD,
        nationalityDiscount: { percentage: 101 },
      }).success,
    ).toBe(false);
  });
});
