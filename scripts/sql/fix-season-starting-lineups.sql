-- Corrige temporadas em que os times ficaram sem titulares.
--
-- Causa: seedPlayerAssignmentsFromRealTeams copia isStarter/lineupPosition do
-- TeamLineupSlot no momento em que a temporada é criada. Se a temporada foi
-- criada antes do import de escalações, todo PlayerTeamAssignment nasce no
-- banco (isStarter = false).
--
-- Só mexe em times que, na temporada, têm ZERO titulares (não toca em
-- escalação manual nem em time já corrigido), então pode rodar mais de uma vez.
--
-- Para cada time afetado:
--   1. Promove os titulares reais (TeamLineupSlot) que continuam no time.
--   2. Slots cujo titular real saiu numa troca são preenchidos pelo melhor
--      reserva, priorizando quem tem a posição do slot como principal.
-- Times sem nenhum TeamLineupSlot continuam com 0 titulares (rodar o import
-- de escalações antes e chamar a função de novo).

-- ---------------------------------------------------------------------------
-- 1) Diagnóstico
-- ---------------------------------------------------------------------------

-- Titulares por time de cada squad, por temporada
-- SELECT s.name AS temporada, t.name AS time,
--        count(*) FILTER (WHERE pta."isStarter") AS titulares,
--        (SELECT count(*) FROM "TeamLineupSlot" ls WHERE ls."teamId" = t.id) AS slots_reais
-- FROM "Squad" sq
-- JOIN "Season" s ON s.id = sq."seasonId"
-- JOIN "Team" t ON t.id = sq."teamId"
-- LEFT JOIN "PlayerTeamAssignment" pta
--        ON pta."seasonId" = sq."seasonId" AND pta."teamId" = sq."teamId"
-- GROUP BY s.name, t.id, t.name
-- ORDER BY s.name, t.name;

-- Total de linhas em TeamLineupSlot (0 = import de escalações nunca rodou)
-- SELECT count(*) FROM "TeamLineupSlot";

-- ---------------------------------------------------------------------------
-- 2) Função
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION fix_season_starting_lineups(p_season_id uuid)
RETURNS TABLE (
  time_id uuid,
  time_nome text,
  titulares_reais int,
  titulares_preenchidos int,
  total_titulares int
)
LANGUAGE plpgsql
AS $$
DECLARE
  v_team record;
  v_slot record;
  v_player uuid;
BEGIN
  FOR v_team IN
    SELECT pta."teamId" AS id, t.name
    FROM "PlayerTeamAssignment" pta
    JOIN "Team" t ON t.id = pta."teamId"
    WHERE pta."seasonId" = p_season_id
    GROUP BY pta."teamId", t.name
    HAVING NOT bool_or(pta."isStarter")
  LOOP
    UPDATE "PlayerTeamAssignment" pta
       SET "isStarter" = true,
           "lineupPosition" = ls.position
      FROM "TeamLineupSlot" ls
     WHERE pta."seasonId" = p_season_id
       AND pta."teamId" = v_team.id
       AND ls."teamId" = v_team.id
       AND ls."playerId" = pta."playerId";
    GET DIAGNOSTICS titulares_reais = ROW_COUNT;

    titulares_preenchidos := 0;

    FOR v_slot IN
      SELECT ls.position
      FROM "TeamLineupSlot" ls
      WHERE ls."teamId" = v_team.id
        AND NOT EXISTS (
          SELECT 1
          FROM "PlayerTeamAssignment" pta
          WHERE pta."seasonId" = p_season_id
            AND pta."teamId" = v_team.id
            AND pta."playerId" = ls."playerId"
        )
    LOOP
      SELECT pta."playerId" INTO v_player
      FROM "PlayerTeamAssignment" pta
      JOIN "Player" p ON p.id = pta."playerId"
      LEFT JOIN "PlayerPosition" pp
             ON pp."playerId" = p.id AND pp."isPrimary"
      WHERE pta."seasonId" = p_season_id
        AND pta."teamId" = v_team.id
        AND NOT pta."isStarter"
      ORDER BY (pp.position = v_slot.position) DESC NULLS LAST,
               p."latestOverallRating" DESC
      LIMIT 1;

      EXIT WHEN v_player IS NULL;

      UPDATE "PlayerTeamAssignment"
         SET "isStarter" = true,
             "lineupPosition" = v_slot.position
       WHERE "seasonId" = p_season_id
         AND "playerId" = v_player;

      titulares_preenchidos := titulares_preenchidos + 1;
    END LOOP;

    SELECT count(*) INTO total_titulares
    FROM "PlayerTeamAssignment" pta
    WHERE pta."seasonId" = p_season_id
      AND pta."teamId" = v_team.id
      AND pta."isStarter";

    time_id := v_team.id;
    time_nome := v_team.name;
    RETURN NEXT;
  END LOOP;
END;
$$;

-- ---------------------------------------------------------------------------
-- 3) Execução (conferir o resultado antes do COMMIT)
-- ---------------------------------------------------------------------------

-- BEGIN;
-- SELECT * FROM fix_season_starting_lineups('<season-id>')
-- ORDER BY total_titulares, time_nome;
-- -- tudo com total_titulares = 11? COMMIT; senão ROLLBACK;
-- COMMIT;
--
-- DROP FUNCTION fix_season_starting_lineups(uuid);
