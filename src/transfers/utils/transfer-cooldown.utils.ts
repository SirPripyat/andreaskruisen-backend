// Cooldown de transferência (ver docs/regras-temporada/v1-transferencias.md,
// seção 9): um jogador que chegou a um time numa janela de negociação só
// pode ser negociado de novo depois que `windows` OUTRAS janelas tiverem
// aberto — a própria janela de chegada não entra na contagem. Ex.:
// windows=2, jogador chega na janela 5 -> trava nas janelas 5 e 6, libera
// na 7 (a 6ª e a 7ª são as 2 janelas que precisavam abrir depois da 5ª).
//
// arrivedInWindowSequence null = jogador nunca foi negociado nessa
// temporada (elenco inicial) — nunca trava, não importa o cooldown
// configurado.
export const isPlayerTradeLocked = (
  arrivedInWindowSequence: number | null,
  currentWindowSequence: number,
  cooldownWindows: number,
): boolean => {
  if (arrivedInWindowSequence === null) return false;
  if (cooldownWindows <= 0) return false;

  return currentWindowSequence - arrivedInWindowSequence < cooldownWindows;
};

// Quantas janelas ainda faltam abrir pro jogador liberar — só pra mensagem
// de erro ser útil (ver ResolveTransferUseCase/AcceptNegotiationUseCase).
// 0 quando já está liberado.
export const remainingCooldownWindows = (
  arrivedInWindowSequence: number | null,
  currentWindowSequence: number,
  cooldownWindows: number,
): number => {
  if (arrivedInWindowSequence === null) return 0;

  return Math.max(
    0,
    cooldownWindows - (currentWindowSequence - arrivedInWindowSequence),
  );
};
