import {
  applyNationalityDiscount,
  calculateEffectiveOverallDiff,
  calculateStrongTeamSurcharge,
  ProgressiveFeeBand,
  progressiveFee,
} from '../../transfers/utils/transfer-pricing.utils';

// Jogador de um dos lados da troca, já com as regras extras resolvidas
// (ver docs/regras-temporada/v1-transferencias.md, seção 9) — igual ao que
// é snapshotado em TransferOutgoingPlayer/IncomingPlayer na hora do
// aceite, pra auditoria recalcular com os mesmos valores depois, sem
// depender de consultas ao time real (que mudam de força com o tempo).
//
// nationalityMatches é fixo pela estrutura da troca, não pela vantagem:
// outgoingPlayers sempre aterrissam no targetSquad, incomingPlayers sempre
// aterrissam no proposingSquad — então "a nacionalidade bate" já é
// resolvido comparando com o time de destino de cada array, antes mesmo de
// saber quem leva vantagem.
export type NegotiationTradedPlayer = {
  overall: number;
  isFromStrongTeam: boolean;
  nationalityMatches: boolean;
};

export type DirectNegotiationFeeInput = {
  proposingSquadId: string;
  targetSquadId: string;
  // Jogador(es) que saem do proposingSquad em direção ao targetSquad — 1
  // no caso comum, até 2 numa troca multi-jogador (ver
  // v1-transferencias.md).
  outgoingPlayers: NegotiationTradedPlayer[];
  // Jogador(es) que saem do targetSquad em direção ao proposingSquad.
  incomingPlayers: NegotiationTradedPlayer[];
};

export type DirectNegotiationFee = {
  squadId: string;
  amount: number;
};

// Vantagem líquida da troca em pontos de overall, do ponto de vista do
// proposingSquad: o que ele ganhou menos o que o targetSquad ganhou, cada
// lado medido pelo mesmo pareamento ordenado do mercado tradicional. Como
// o pareamento trava par ruim em 0, os dois lados podem ganhar algo numa
// troca de 2 por 2 — é a diferença entre os dois ganhos que diz quem levou
// vantagem, e por quanto.
const calculateAdvantage = (
  outgoingOveralls: number[],
  incomingOveralls: number[],
  baseOverall: number,
): number =>
  calculateEffectiveOverallDiff(
    outgoingOveralls,
    incomingOveralls,
    baseOverall,
  ) -
  calculateEffectiveOverallDiff(
    incomingOveralls,
    outgoingOveralls,
    baseOverall,
  );

// Lado que leva vantagem na troca paga a taxa (espelha
// calculateTraditionalMarketTransferCost, onde quem melhora o elenco é
// quem paga) — e são os jogadores que ELE recebeu que definem sobretaxa e
// desconto, nunca os que ele entregou. Quem recebeu o quê já está fixo
// pela estrutura (ver NegotiationTradedPlayer): proposing paga -> recebeu
// incomingPlayers; target paga -> recebeu outgoingPlayers.
const resolveAdvantagedSide = (
  input: DirectNegotiationFeeInput,
  advantage: number,
): { squadId: string; receivedPlayers: NegotiationTradedPlayer[] } =>
  advantage > 0
    ? {
        squadId: input.proposingSquadId,
        receivedPlayers: input.incomingPlayers,
      }
    : { squadId: input.targetSquadId, receivedPlayers: input.outgoingPlayers };

// Taxa de negociação (ver NegotiationWindow): só se aplica numa troca de
// jogadores (os dois lados preenchidos) quando a janela aberta tem
// feeEnabled = true — ver AcceptNegotiationUseCase. Reaproveita a mesma
// faixa progressiva do mercado tradicional (transferPricing do ruleset
// vigente) e as mesmas regras extras (sobretaxa de time forte, desconto de
// nacionalidade), aplicadas sobre os jogadores que o lado vencedor da
// troca recebeu.
export const calculateDirectNegotiationFee = (
  input: DirectNegotiationFeeInput,
  progressiveFeeBands: ProgressiveFeeBand[],
  baseOverall: number,
  strongTeamSurcharge: number,
  nationalityDiscountPercentage: number,
): DirectNegotiationFee => {
  const advantage = calculateAdvantage(
    input.outgoingPlayers.map((player) => player.overall),
    input.incomingPlayers.map((player) => player.overall),
    baseOverall,
  );

  const { squadId, receivedPlayers } = resolveAdvantagedSide(input, advantage);
  const baseFee = progressiveFee(Math.abs(advantage), progressiveFeeBands);

  const amount =
    applyNationalityDiscount(
      baseFee,
      receivedPlayers.map((player) => player.nationalityMatches),
      nationalityDiscountPercentage,
    ) +
    calculateStrongTeamSurcharge(
      receivedPlayers.map((player) => player.isFromStrongTeam),
      strongTeamSurcharge,
    );

  return { squadId, amount };
};
