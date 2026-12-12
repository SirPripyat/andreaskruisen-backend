-- Suporte a 3 regras novas de mercado (ver docs/regras-temporada/v1-transferencias.md):
-- cooldown de X janelas pra reutilizar um jogador recém-chegado, sobretaxa
-- pra jogadores dos times reais mais fortes e desconto por nacionalidade.

-- AlterTable: NegotiationWindow ganha uma posição sequencial por season
-- (1ª, 2ª, 3ª...), usada como régua do cooldown (ver
-- transfer-cooldown.utils.ts) em vez de comparar openedAt direto.
ALTER TABLE "NegotiationWindow" ADD COLUMN "sequence" INTEGER;

-- Backfill: numera as janelas já existentes pela ordem de abertura dentro
-- de cada season.
WITH "numbered" AS (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "seasonId" ORDER BY "openedAt" ASC) AS "seq"
  FROM "NegotiationWindow"
)
UPDATE "NegotiationWindow" "w"
SET "sequence" = "numbered"."seq"
FROM "numbered"
WHERE "w"."id" = "numbered"."id";

ALTER TABLE "NegotiationWindow" ALTER COLUMN "sequence" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "NegotiationWindow_seasonId_sequence_key" ON "NegotiationWindow"("seasonId", "sequence");

-- AlterTable: PlayerTeamAssignment ganha a janela em que o jogador chegou
-- a esse time (ver TransfersRepository.record). NULL pra todo o histórico
-- existente = elenco inicial ou já atribuído antes dessa feature, nunca
-- trava por cooldown (comportamento idêntico ao de hoje).
ALTER TABLE "PlayerTeamAssignment" ADD COLUMN "arrivedInWindowId" UUID;

-- AddForeignKey
ALTER TABLE "PlayerTeamAssignment" ADD CONSTRAINT "PlayerTeamAssignment_arrivedInWindowId_fkey" FOREIGN KEY ("arrivedInWindowId") REFERENCES "NegotiationWindow"("id") ON DELETE SET NULL ON UPDATE CASCADE;
