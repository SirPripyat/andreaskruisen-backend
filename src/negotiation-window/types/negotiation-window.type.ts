// Visão mínima usada como guard por transfers/negotiations (ver
// GetOpenNegotiationWindowUseCase) — só o que elas precisam pra decidir
// se a operação é permitida, se a faixa de taxa deve ser cobrada e (via
// sequence) se algum jogador envolvido ainda está em cooldown (ver
// transfer-cooldown.utils.ts).
export type OpenNegotiationWindow = {
  id: string;
  sequence: number;
  feeEnabled: boolean;
};
