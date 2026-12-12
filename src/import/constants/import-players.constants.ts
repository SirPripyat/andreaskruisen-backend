export const NATIONAL_TEAMS_LEAGUE = 'International';

// Liga exclusiva do import via FC Squad Mania (ver ImportFcmPlayersUseCase):
// o SoFIFA não deve mais trazer esses jogadores, pra não sobrescrever a foto
// do mod com a da EA.
export const BRASILEIRAO_LEAGUE = 'Brasileirão Betano Série A';

// Jogadores gravados em paralelo. Baixo de propósito: a VM de prod tem 1 GB
// para Postgres + backend + Caddy, e com 25 o import a sobrecarregava a ponto
// do DNS interno do Docker falhar (EAI_AGAIN) e a API inteira dar 502.
export const IMPORT_BATCH_SIZE = 5;
