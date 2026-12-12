import { ProgressiveFeeBand } from '../../../transfers/utils/transfer-pricing.utils';
import { calculateDirectNegotiationFee } from '../negotiation-fee.utils';

const BANDS: ProgressiveFeeBand[] = [
  { maxOverallDiff: 2, fee: 10 },
  { maxOverallDiff: 5, fee: 20 },
  { maxOverallDiff: 8, fee: 30 },
  { maxOverallDiff: null, fee: 50 },
];

const BASE_OVERALL = 79;
const NO_SURCHARGE = 0;
const NO_DISCOUNT = 0;

const player = (overall: number) => ({
  overall,
  isFromStrongTeam: false,
  nationalityMatches: false,
});

describe('calculateDirectNegotiationFee', () => {
  it('cobra do proposingSquad quando o incoming é melhor que o outgoing', () => {
    const fee = calculateDirectNegotiationFee(
      {
        proposingSquadId: 'proposing',
        targetSquadId: 'target',
        outgoingPlayers: [player(80)],
        incomingPlayers: [player(85)],
      },
      BANDS,
      BASE_OVERALL,
      NO_SURCHARGE,
      NO_DISCOUNT,
    );

    expect(fee).toEqual({ squadId: 'proposing', amount: 20 });
  });

  it('cobra do targetSquad quando o outgoing é melhor que o incoming', () => {
    const fee = calculateDirectNegotiationFee(
      {
        proposingSquadId: 'proposing',
        targetSquadId: 'target',
        outgoingPlayers: [player(90)],
        incomingPlayers: [player(85)],
      },
      BANDS,
      BASE_OVERALL,
      NO_SURCHARGE,
      NO_DISCOUNT,
    );

    expect(fee).toEqual({ squadId: 'target', amount: 20 });
  });

  it('overall igual ainda cobra a taxa mínima, do targetSquad', () => {
    const fee = calculateDirectNegotiationFee(
      {
        proposingSquadId: 'proposing',
        targetSquadId: 'target',
        outgoingPlayers: [player(85)],
        incomingPlayers: [player(85)],
      },
      BANDS,
      BASE_OVERALL,
      NO_SURCHARGE,
      NO_DISCOUNT,
    );

    expect(fee).toEqual({ squadId: 'target', amount: 10 });
  });

  // Troca multi-jogador (ver v1-transferencias.md): quem paga sai do
  // pareamento ordenado, não da soma dos overalls de cada lado.
  it('2 jogadores saem por 1 melhor que entra: paga quem ficou com o melhor jogador', () => {
    const fee = calculateDirectNegotiationFee(
      {
        proposingSquadId: 'proposing',
        targetSquadId: 'target',
        outgoingPlayers: [player(75), player(70)],
        incomingPlayers: [player(90)],
      },
      BANDS,
      BASE_OVERALL,
      NO_SURCHARGE,
      NO_DISCOUNT,
    );

    expect(fee).toEqual({ squadId: 'proposing', amount: 50 });
  });

  it('2 por 2 em que os dois lados melhoram: paga quem melhorou mais, pela diferença entre os ganhos', () => {
    // proposing ganha 5 no par (95 contra 90); target ganha 10 no par
    // (70 contra 60) -> vantagem líquida de 5 pro target
    const fee = calculateDirectNegotiationFee(
      {
        proposingSquadId: 'proposing',
        targetSquadId: 'target',
        outgoingPlayers: [player(90), player(70)],
        incomingPlayers: [player(95), player(60)],
      },
      BANDS,
      BASE_OVERALL,
      NO_SURCHARGE,
      NO_DISCOUNT,
    );

    expect(fee).toEqual({ squadId: 'target', amount: 20 });
  });

  // Regras extras (ver docs/regras-temporada/v1-transferencias.md, seção
  // 9): aplicadas sobre os jogadores que o lado PAGANTE recebeu, nunca
  // sobre os que ele entregou.
  it('soma sobretaxa de time forte só pelos jogadores que o lado pagante recebeu', () => {
    const fee = calculateDirectNegotiationFee(
      {
        proposingSquadId: 'proposing',
        targetSquadId: 'target',
        // proposing paga (recebe o melhor jogador) e recebe 1 jogador de
        // time forte -> soma 1x a sobretaxa.
        outgoingPlayers: [{ ...player(80), isFromStrongTeam: true }],
        incomingPlayers: [{ ...player(85), isFromStrongTeam: true }],
      },
      BANDS,
      BASE_OVERALL,
      30,
      NO_DISCOUNT,
    );

    // diff 5 -> taxa 20 + sobretaxa 30 (só do incoming, que é quem o
    // proposing recebeu)
    expect(fee).toEqual({ squadId: 'proposing', amount: 50 });
  });

  it('desconta nacionalidade só dos jogadores que o lado pagante recebeu', () => {
    const fee = calculateDirectNegotiationFee(
      {
        proposingSquadId: 'proposing',
        targetSquadId: 'target',
        outgoingPlayers: [{ ...player(80), nationalityMatches: true }],
        incomingPlayers: [{ ...player(85), nationalityMatches: true }],
      },
      BANDS,
      BASE_OVERALL,
      NO_SURCHARGE,
      50,
    );

    // diff 5 -> taxa 20, desconto de 50% só porque o incoming (recebido
    // pelo proposing, que paga) bate nacionalidade -> 10
    expect(fee).toEqual({ squadId: 'proposing', amount: 10 });
  });
});
