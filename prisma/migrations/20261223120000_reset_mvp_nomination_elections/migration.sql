-- Eleições do Craque do Campeonato criadas com o clube do elenco atual (e
-- não o da época do torneio) e com o limite de clube bloqueando a vaga dos
-- técnicos. As que ainda estão em indicação são apagadas (cascade apaga
-- candidatos e indicações) e renascem com o cálculo certo na próxima
-- leitura. Em votação ou encerradas ficam como estão.
DELETE FROM "MvpElection" WHERE "stage" = 'NOMINATION';
