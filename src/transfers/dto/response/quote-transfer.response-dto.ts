export type QuoteTransferResponseDTO = {
  cost: number;
  balance: number;
  sufficientBalance: boolean;
  // Soma dos overalls de cada lado, só informativa pro front mostrar os
  // dois lados da troca — 1 jogador no caso comum, até 2 numa troca
  // multi-jogador (ver v1-transferencias.md). O custo NÃO sai dessa soma:
  // é pareamento ordenado, ver calculateEffectiveOverallDiff.
  outgoingOverallSum: number;
  incomingOverallSum: number;
  couponBalance: number;
  useCoupon: boolean;
  // Janela de negociação aberta com taxa ligada (ver NegotiationWindow) —
  // front usa isso pra avisar que o custo inclui a faixa progressiva.
  feeEnabled: boolean;
};
