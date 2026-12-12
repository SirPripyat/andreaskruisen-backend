# Plano para o front — 3 regras novas de mercado/negociação

> Pra passar pro time de front. Cobre o que já está pronto no back (branch atual, ainda não commitado), o que muda de contrato de API, o que **não muda**, e o que falta decidir antes de construir UI em cima disso.

## Contexto

Implementamos 3 regras novas, válidas tanto no mercado tradicional (`POST/GET /transfers`) quanto em negociações diretas (`PATCH /negotiations/:id/accept`):

1. **Cooldown de transferência** — um jogador que chega a um time numa janela de negociação só pode ser negociado de novo depois que `X` outras janelas abrirem (contagem configurável por temporada, não é fixo).
2. **Sobretaxa por time forte** — jogador vindo de um dos `N` times reais com maior overall médio do sistema custa uma sobretaxa fixa extra.
3. **Desconto por nacionalidade** — jogador que entra com a mesma nacionalidade da liga do time que está contratando ganha um desconto percentual na taxa.

Detalhe completo das fórmulas: `docs/regras-temporada/v1-transferencias.md`, seção 9.

**O mais importante pro front**: as três regras são calculadas 100% no back. O campo `cost` (mercado) e o valor de taxa aplicado numa negociação aceita já saem com tudo incluso — **o front não precisa (e não deve) recalcular nada**, só exibir o que a API devolve.

## O que muda de contrato de API

### 1. Novo erro 409 — cooldown

`POST /transfers` e `PATCH /negotiations/:id/accept` agora podem devolver **409 Conflict** quando algum jogador envolvido ainda está em cooldown:

```json
{
  "statusCode": 409,
  "message": "Mbappé ainda está em cooldown: faltam 2 janela(s) abrir antes de poder negociá-lo de novo"
}
```

A mensagem já vem pronta em português, com o nome do jogador e quantas janelas faltam — pode ser exibida direto num toast/alerta sem o front precisar montar o texto. Esse erro é indistinguível dos outros 409 já existentes (saldo insuficiente, cupom indisponível, janela fechada) só pelo `statusCode` — **o front precisa olhar o `message`** para diferenciar e decidir o que mostrar (hoje nenhum desses erros tem um código/tipo estruturado, é só a string).

> Ponto aberto: se o time quiser tratar esse erro de forma diferente dos outros 409 (ex.: ícone de cadeado em vez de alerta genérico), ele vai precisar fazer isso por match de texto na mensagem, ou a gente adiciona um campo de erro estruturado no back — ver seção "Gaps" abaixo.

### 2. `GET /negotiation-window` — novo campo `sequence`

Cada janela no histórico (`history`) e a janela aberta (`open`) agora trazem `sequence`: a posição da janela dentro da temporada (1ª, 2ª, 3ª...).

```json
{
  "open": { "id": "...", "sequence": 4, "feeEnabled": true, "openedAt": "...", ... },
  "history": [
    { "id": "...", "sequence": 4, "feeEnabled": true, ... },
    { "id": "...", "sequence": 3, "feeEnabled": false, ... }
  ]
}
```

Útil se quiser mostrar "Janela #4" em vez de só a data. Não é obrigatório usar.

### 3. Nenhum campo existente mudou de nome ou foi removido

`QuoteTransferResponseDTO`, `TransferResponseDTO`, `NegotiationResponseDTO` continuam com exatamente os mesmos campos de antes (`cost`, `outgoingOverallSum`, `incomingOverallSum`, `feeEnabled`, `couponBalance`, etc.). As 3 regras novas só mudam o **valor** de `cost`/da taxa cobrada, nunca o formato da resposta.

## O que NÃO está exposto ainda (gaps — decidir antes de construir UI rica)

Hoje, antes de tentar uma troca, o front **não tem como saber de antemão**:

- Se um jogador específico do elenco está em cooldown (e faltam quantas janelas) — só descobre ao tentar a troca e receber o 409.
- Quanto do custo de uma cotação (`GET /transfers/quote`) é diferença de overall, quanto é taxa progressiva, quanto é sobretaxa de time forte e quanto foi descontado por nacionalidade — hoje só o `cost` total.
- Se um jogador específico conta como "de time forte" ou "bate nacionalidade com o meu time" — não tem flag em nenhum lugar (nem no roster, nem na cotação).

**Isso significa que, com o contrato atual, a melhor UX possível é reativa**: o usuário monta a troca, pede a cotação ou tenta criar, e só aí descobre que o custo ficou mais alto (sem saber exatamente por quê) ou que um jogador está bloqueado (pela mensagem de erro). Pra uma UX proativa (ex.: badge "🔒 2 janelas" no card do jogador, ou "💰 +20 por ser de time forte" na cotação), **precisa pedir ao back pra expor esses campos** — são extensões pequenas (os dados já existem internamente), mas não fazem parte do que foi implementado agora.

## Plano de ação sugerido

### Fase 1 — sem mudança de contrato pendente, pode começar já
- [ ] Tratar o novo 409 de cooldown nos fluxos de criar transferência (`POST /transfers`) e aceitar negociação (`PATCH /negotiations/:id/accept`) — hoje cai no mesmo tratamento genérico de erro 409, então só precisa confirmar que a mensagem aparece legível pro usuário.
- [ ] Validar que a tela de cotação (`GET /transfers/quote`) continua funcionando normalmente — o número pode vir mais alto do que antes para trocas envolvendo jogadores de times fortes, mesmo sem nenhuma mudança visual necessária.
- [ ] (Opcional) Exibir `sequence` da janela aberta, se fizer sentido na tela de negociações.

### Fase 2 — depende de decisão + trabalho adicional no back
- [ ] Decidir se vale exibir cooldown/sobretaxa/nacionalidade de forma proativa na UI (badges, tooltips) — se sim, abrir chamado pro back expor:
  - `arrivedInWindowSequence` (ou já calculado como "janelas restantes") por jogador do roster.
  - Breakdown do `cost` da cotação (overallDiffCost, progressiveFee, strongTeamSurcharge, nationalityDiscount).
  - Flags `isFromStrongTeam`/`nationalityMatches` por jogador na cotação.
- [ ] Decidir se o erro de cooldown precisa de um código estruturado (hoje é só texto em português).

## Valores vigentes pra teste/QA (ambiente local)

Esses números são **placeholders definidos pelo back, ainda não validados pelo grupo** — podem mudar antes de ir pra produção, não travar lógica de front neles:

| Regra | Valor atual |
|---|---|
| Cooldown | 1 janela |
| Times fortes considerados | 10 mais fortes do sistema |
| Sobretaxa por jogador de time forte | +20 moedas |
| Desconto por nacionalidade | 25% da taxa progressiva |

## Referências

- Regras de negócio completas: `docs/regras-temporada/v1-transferencias.md` (seção 9)
- Endpoints afetados: `src/transfers/transfers.controller.ts`, `src/negotiations/negotiations.controller.ts`, `src/negotiation-window/negotiation-window.controller.ts`
