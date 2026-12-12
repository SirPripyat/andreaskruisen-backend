# Plano para o front: formato Champions e cotas por confederação

> Para passar ao time de front. Cobre o que já está pronto no back (branch atual, ainda não commitado), o que muda no contrato da API, o que **não muda** e as lacunas conhecidas.

## Contexto

Entraram duas coisas novas na criação de torneio:

1. **Novo formato `CHAMPIONS`**: modelo da Champions League, reduzido e **fixo** (sem opções de configuração):
   - 24 times divididos em 4 potes de 6 pela força do elenco na temporada. Os potes são montados pelo back e não aparecem na API.
   - **Fase de liga** com tabela única. Cada time joga 4 partidas, uma contra cada pote (incluindo o próprio), 2 em casa e 2 fora.
   - **1º ao 4º** vão direto às quartas. **5º ao 12º** jogam o **playoff** (5x12, 6x11, 7x10, 8x9). **13º ao 24º** são eliminados.
   - Quartas: 1º x (8/9), 4º x (5/12), 3º x (6/11), 2º x (7/10). O 1º e o 2º só podem se cruzar na final.
   - Tudo em **jogo único**, sem ida e volta. Empate no mata-mata vai para pênaltis, como já funciona hoje.
2. **Cotas por confederação (`confederationQuotas`)**: valem para **qualquer formato**. O usuário define quantos times de cada confederação o torneio terá, escolhe só alguns times à mão (ou nenhum), e o back **sorteia o resto**.

**O mais importante para o front**: sorteio, potes, tabela, chaveamento e prêmios são calculados 100% no back. O front só envia a configuração na criação e exibe o que a API devolve.

## O que muda no contrato da API

### 1. `POST /tournaments`: novo formato e novo campo opcional

A temporada continua vindo da sessão (`SeasonContextGuard`), sem mudança.

```jsonc
{
  "name": "Champions da Rodada 12",
  "format": "CHAMPIONS",          // novo valor
  "maxTeams": 24,                  // CHAMPIONS só aceita 24
  "teamIds": ["<uuid>", "<uuid>"], // com cotas, pode ter MENOS que maxTeams (inclusive [])
  "confederationQuotas": {         // novo, opcional, vale para qualquer formato
    "UEFA": 10,
    "CONMEBOL": 4,
    "CONCACAF": 1,
    "AFC": 1
  }
}
```

Regras de validação (400 com mensagem em português):

| Situação | Mensagem |
|---|---|
| `format: "CHAMPIONS"` com `maxTeams` diferente de 24 | `Número de times inválido para esse formato de torneio` |
| Sem `confederationQuotas`: `teamIds.length` diferente de `maxTeams` (igual a antes) | `A quantidade de times deve ser igual a maxTeams (ou no máximo maxTeams quando há cotas por confederação)` |
| Com `confederationQuotas`: `teamIds.length` maior que `maxTeams` | mesma mensagem acima |
| Soma das cotas diferente de `maxTeams` | `A soma das cotas por confederação deve ser igual a maxTeams` |
| Cota com valor 0, negativo ou não inteiro | erro de validação do Zod. Confederação sem vaga deve ser **omitida** do objeto, não enviada com `0`. |
| Times escolhidos à mão passam da cota da confederação deles | `Times escolhidos excedem a cota da confederação UEFA` |
| Time escolhido de liga sem país ou com país sem confederação | `Time escolhido sem confederação definida (liga sem país classificado)` |
| Não há times suficientes na confederação para completar a cota | `Não há times suficientes da confederação CONMEBOL para completar a cota` |

- **`groupStageConfig`** continua exclusivo do `GROUP_STAGE_KNOCKOUT`. Enviá-lo com `CHAMPIONS` dá 400.
- **Times escolhidos à mão contam dentro da cota.** Exemplo: com `UEFA: 10` e o Barcelona escolhido, o back sorteia mais 9 da UEFA.
- **Sorteio:** só entram times que **têm elenco na temporada atual**.
- **Resposta:** é o mesmo objeto `Tournament` de antes. Ele **não traz a lista de times sorteados**. Para mostrá-los, use os endpoints de leitura (situação, grupo ou dashboard) depois de criar.

**Valores de confederação** (enum fixo, pode ficar hardcoded no front):

| Valor | Rótulo sugerido |
|---|---|
| `UEFA` | Europa |
| `CONMEBOL` | América do Sul |
| `CONCACAF` | América do Norte, Central e Caribe |
| `CAF` | África |
| `AFC` | Ásia (inclui Austrália) |
| `OFC` | Oceania |

### 2. `GET /tournaments/hall-of-fame?format=...`

O query param `format` passa a aceitar `CHAMPIONS`.

### 3. `format` nas respostas

Todo lugar que devolve `format` (`GET /tournaments`, `GET /tournaments/mine`, `GET /tournaments/:id`, dashboard) pode trazer `"CHAMPIONS"`. **Se o front tiver um `switch` ou mapa de rótulos exaustivo sobre `format`, ele precisa do novo caso.** Sugestão de rótulo: "Champions (fase de liga + mata-mata)".

### 4. `qualifiersPerGroup` para CHAMPIONS

Em `TournamentSummary`, `qualifiersPerGroup` vem **`12`** para `CHAMPIONS`, já que os 12 primeiros seguem vivos. Se a tabela já pinta as N primeiras linhas como "classificadas" usando esse campo, funciona sem mudança.

## Como o torneio aparece nos endpoints de leitura (sem mudança de contrato)

O formato reaproveita as estruturas que já existem, então os componentes atuais de grupo e mata-mata devem funcionar:

| Fase (`phase.order`) | `phase.type` | `phase.name` | Como ler |
|---|---|---|---|
| 1 | `GROUP` | `Fase de liga` | Um único grupo, **`groupLabel: "A"`**, com os 24 times. 4 rodadas (`round` 1 a 4), 12 jogos por rodada. `GET /tournaments/:id/groups/A` e `/situation` devolvem a tabela normalmente. |
| 2 | `KNOCKOUT` | `Playoff` | **8 confrontos, 4 deles são bye** (`awayTeam: null`, já nascem jogados): os byes são o 1º, 2º, 3º e 4º. Os outros 4 são os jogos reais. A ordem dos confrontos segue o chaveamento. |
| 3 | `KNOCKOUT` | `Quartas de final` | 4 jogos |
| 4 | `KNOCKOUT` | `Semifinal` | 2 jogos |
| 5 | `KNOCKOUT` | `Final` | 1 jogo |

- **Avançar de fase:** igual a antes, `POST /tournaments/:id/phases/:phaseId/advance`, quando todos os jogos da fase atual tiverem resultado.
- **Encerrar:** igual a antes, `POST /tournaments/:id/finish`.

Pontos de UI que merecem atenção:

1. **A fase de liga não é round-robin.** Cada time joga só 4 dos 23 adversários. Uma tela que assuma "todo mundo contra todo mundo" (por exemplo, uma matriz de confrontos) vai ficar cheia de buracos.
2. **Tabela com três faixas.** O visual ideal destaca **1º–4º** (direto às quartas), **5º–12º** (playoff) e **13º–24º** (eliminados). Hoje a API só expõe o corte de 12 (`qualifiersPerGroup`). O corte de 4 não é exposto (ver lacunas).
3. **Byes no playoff.** Os 4 byes aparecem como confrontos com `awayTeam: null`. Na tela, faz mais sentido mostrá-los como "classificado direto" do que como jogo. Esse caso já existia no `GROUP_STAGE_KNOCKOUT` quando o número de classificados não fechava uma potência de 2.
4. **Prêmios.** Nada muda para o front. Um detalhe que pode aparecer no extrato: o top 4 recebe o prêmio de avanço de fase (`PRIZE_PHASE`) duas vezes, ao sair da fase de liga e ao "vencer" o bye. Quem vence o playoff jogando chega às quartas com o mesmo total.

## Tela de criação: sugestão de fluxo

1. Seleção de formato com a nova opção **Champions**. Ao escolher, travar `maxTeams = 24` e esconder a configuração de grupos.
2. Seção **"Cotas por região"** (opcional, para qualquer formato):
   - um campo numérico por confederação;
   - contador "X de `maxTeams` vagas distribuídas", com o botão de criar bloqueado enquanto a soma não bater;
   - omitir do payload as confederações com 0.
3. Seleção manual de times:
   - **sem cotas**, igual a hoje: precisa escolher exatamente `maxTeams`;
   - **com cotas**, pode escolher de 0 até `maxTeams`, e o texto de apoio explica que o resto será sorteado dentro das cotas.
4. Depois de criar, levar direto para a tela do torneio, já que os times sorteados só são conhecidos ali.

## Lacunas conhecidas (o back pode adicionar se o front precisar)

- **A confederação do time não é exposta em nenhum endpoint** (lista de times, busca, etc.). Por isso o front não consegue validar antes de enviar se os times escolhidos cabem nas cotas: o erro só vem como 400 na criação. Se for preciso, o back pode incluir `confederation` no retorno de times.
- **O corte "direto às quartas" (top 4) não é exposto.** Hoje o front teria que fixar as posições 1–4 / 5–12 / 13–24 quando `format === "CHAMPIONS"`. O back pode adicionar um campo (por exemplo `directQualifiers: 4`) no `TournamentSummary`.
- **Os potes não são expostos.** Se quiserem mostrar "Pote 1, Pote 2…" na tela do torneio, os potes precisariam ser persistidos. Hoje são calculados só no momento da criação.
- **A resposta da criação não lista os times sorteados.**
- **Erros só como texto.** Como nos outros endpoints, os 400 de cota não têm código estruturado, só `message`.

## O que NÃO muda

- Registro de placar, gols, assistências, pênaltis e simulação de partida.
- Endpoints de avanço de fase, encerramento, artilharia, assistências, dashboard e situação.
- Os formatos existentes (`LEAGUE`, `KNOCKOUT`, `GROUP_STAGE_KNOCKOUT`), exceto que agora também aceitam `confederationQuotas`.
