-- Snapshot das regras extras de preço (sobretaxa de time forte e desconto
-- de nacionalidade — ver docs/regras-temporada/v1-transferencias.md, seção
-- 9) em cada jogador movido por uma transferência. Default false: toda
-- transferência existente nasceu antes dessa feature, e qualquer ruleset
-- salvo antes de hoje já tem strongTeams.count=0 e
-- nationalityDiscount.percentage=0 (ver RulesetPayloadSchema), então o
-- valor desses booleanos é matematicamente irrelevante pro histórico —
-- false é só o valor mais honesto (a regra não existia).

-- AlterTable
ALTER TABLE "TransferOutgoingPlayer" ADD COLUMN "isFromStrongTeam" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "TransferOutgoingPlayer" ADD COLUMN "nationalityMatches" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "TransferIncomingPlayer" ADD COLUMN "isFromStrongTeam" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "TransferIncomingPlayer" ADD COLUMN "nationalityMatches" BOOLEAN NOT NULL DEFAULT false;
