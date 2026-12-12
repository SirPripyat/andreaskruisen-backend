import {
  isPlayerTradeLocked,
  remainingCooldownWindows,
} from '../transfer-cooldown.utils';

describe('isPlayerTradeLocked', () => {
  it('nunca trava o elenco inicial (arrivedInWindowSequence null)', () => {
    expect(isPlayerTradeLocked(null, 1, 5)).toBe(false);
  });

  it('nunca trava quando o cooldown está desligado (0 janelas)', () => {
    expect(isPlayerTradeLocked(5, 5, 0)).toBe(false);
  });

  it('trava na própria janela de chegada', () => {
    // chegou na janela 5, cooldown de 2 -> ainda travado na janela 5
    expect(isPlayerTradeLocked(5, 5, 2)).toBe(true);
  });

  it('trava enquanto não abriu a quantidade de janelas configurada depois da chegada', () => {
    // chegou na 5, cooldown 2 -> janela 6 é a 1ª depois da chegada, ainda travado
    expect(isPlayerTradeLocked(5, 6, 2)).toBe(true);
  });

  it('libera quando abriu a quantidade de janelas configurada depois da chegada', () => {
    // chegou na 5, cooldown 2 -> janela 7 é a 2ª depois da chegada, libera
    expect(isPlayerTradeLocked(5, 7, 2)).toBe(false);
  });

  it('continua liberado em qualquer janela posterior', () => {
    expect(isPlayerTradeLocked(5, 10, 2)).toBe(false);
  });
});

describe('remainingCooldownWindows', () => {
  it('0 pro elenco inicial', () => {
    expect(remainingCooldownWindows(null, 1, 5)).toBe(0);
  });

  it('conta quantas janelas faltam abrir', () => {
    expect(remainingCooldownWindows(5, 5, 2)).toBe(2);
    expect(remainingCooldownWindows(5, 6, 2)).toBe(1);
    expect(remainingCooldownWindows(5, 7, 2)).toBe(0);
  });

  it('nunca fica negativo depois de liberado', () => {
    expect(remainingCooldownWindows(5, 10, 2)).toBe(0);
  });
});
