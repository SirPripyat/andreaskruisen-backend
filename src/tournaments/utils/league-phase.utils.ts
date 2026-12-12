import {
  GeneratedGroupMatch,
  GeneratedKnockoutMatch,
  SquadPlayerRating,
} from '../types';
import { shuffle } from './shuffle.utils';

// Formato fixo do CHAMPIONS (modelo da Champions, reduzido pra
// caber num fim de semana): 24 times em 4 potes de 6 por força do elenco,
// cada time joga 4 partidas na fase de liga (1 adversário de cada pote,
// incluindo o próprio, 2 em casa e 2 fora). Tabela única:
// - 1º ao 4º: direto pras quartas (bye no playoff);
// - 5º ao 12º: playoff (5x12, 6x11, 7x10, 8x9);
// - 13º ao 24º: eliminados.
export const LEAGUE_PHASE = {
  teamsCount: 24,
  potsCount: 4,
  directQualifiers: 4,
  qualifiers: 12,
  groupLabel: 'A',
  phaseName: 'Fase de liga',
  playoffName: 'Playoff',
} as const;

// Força do elenco de um time na temporada: média de overall dos titulares
// (ou do elenco inteiro quando o time não tem titular definido — mesmo
// fallback de ONLY_STARTERS_OR_WHOLE_SQUAD no TeamsRepository). Time sem
// jogador nenhum vale 0 e cai no último pote.
export const squadStrength = (players: SquadPlayerRating[]): number => {
  const starters = players.filter((player) => player.isStarter);
  const considered = starters.length > 0 ? starters : players;
  if (considered.length === 0) return 0;

  const total = considered.reduce((sum, player) => sum + player.overall, 0);
  return total / considered.length;
};

// Divide os times em potes de força (pote 1 = os mais fortes). Embaralha
// antes de ordenar pra empate de força não favorecer sempre o mesmo time.
export const buildStrengthPots = (
  teamIds: string[],
  strengthByTeamId: ReadonlyMap<string, number>,
  potsCount: number,
): string[][] => {
  const potSize = teamIds.length / potsCount;
  const ranked = shuffle(teamIds).sort(
    (a, b) => (strengthByTeamId.get(b) ?? 0) - (strengthByTeamId.get(a) ?? 0),
  );

  return Array.from({ length: potsCount }, (_, pot) =>
    ranked.slice(pot * potSize, (pot + 1) * potSize),
  );
};

// Ordena os times de um pote com os de participantes na frente — usado pra
// parear participante com participante sempre que os potes permitirem, sem
// mexer em qual pote cada time está.
const ownedFirst = (
  pot: string[],
  ownedTeamIds: ReadonlySet<string>,
): string[] => [
  ...shuffle(pot.filter((teamId) => ownedTeamIds.has(teamId))),
  ...shuffle(pot.filter((teamId) => !ownedTeamIds.has(teamId))),
];

// Rodadas como pareamento de potes (1-fatoração do K4): em cada rodada de
// confronto entre potes, cada pote enfrenta exatamente um outro, então todo
// time joga uma vez por rodada. A última rodada é dentro do próprio pote.
const CROSS_POT_ROUNDS: [number, number][][] = [
  [
    [0, 1],
    [2, 3],
  ],
  [
    [0, 2],
    [1, 3],
  ],
  [
    [0, 3],
    [1, 2],
  ],
];

type Pairing = { teamA: string; teamB: string; round: number };

// Orienta (decide mando) cada confronto de forma que todo time jogue o mesmo
// número de vezes em casa e fora. Como todo time tem grau par (4 jogos),
// percorrer trilhas fechadas e orientar cada aresta no sentido do percurso
// deixa entrada = saída em todo vértice (orientação euleriana).
const orientBalanced = (pairings: Pairing[]): GeneratedGroupMatch[] => {
  const edgesByTeam = new Map<string, number[]>();
  pairings.forEach((pairing, index) => {
    for (const teamId of [pairing.teamA, pairing.teamB])
      edgesByTeam.set(teamId, [...(edgesByTeam.get(teamId) ?? []), index]);
  });
  for (const [teamId, edges] of edgesByTeam)
    edgesByTeam.set(teamId, shuffle(edges));

  const used = new Array<boolean>(pairings.length).fill(false);
  const oriented: GeneratedGroupMatch[] = [];

  const nextUnusedEdge = (teamId: string): number | undefined =>
    edgesByTeam.get(teamId)?.find((edge) => !used[edge]);

  for (const start of shuffle([...edgesByTeam.keys()])) {
    let current = start;
    let edge = nextUnusedEdge(current);

    while (edge !== undefined) {
      used[edge] = true;
      const pairing = pairings[edge];
      const next = pairing.teamA === current ? pairing.teamB : pairing.teamA;

      oriented.push({
        groupLabel: LEAGUE_PHASE.groupLabel,
        round: pairing.round,
        homeTeamId: current,
        awayTeamId: next,
      });

      current = next;
      edge = nextUnusedEdge(current);
    }
  }

  return oriented.sort((a, b) => a.round - b.round);
};

// Sorteia os confrontos da fase de liga a partir dos potes já montados
// (ver buildStrengthPots): cada time enfrenta exatamente 1 adversário de
// cada pote. Entre dois potes, os times de participantes são pareados entre
// si primeiro — então dois participantes em potes diferentes sempre se
// enfrentam, e no mesmo pote se enfrentam enquanto houver par.
export const drawLeaguePhaseMatches = (
  pots: string[][],
  ownedTeamIds: ReadonlySet<string>,
): GeneratedGroupMatch[] => {
  const rounds = shuffle([0, 1, 2, 3]);
  const pairings: Pairing[] = [];

  CROSS_POT_ROUNDS.forEach((potPairs, index) => {
    for (const [potA, potB] of potPairs) {
      const teamsA = ownedFirst(pots[potA], ownedTeamIds);
      const teamsB = ownedFirst(pots[potB], ownedTeamIds);

      teamsA.forEach((teamA, position) => {
        pairings.push({
          teamA,
          teamB: teamsB[position],
          round: rounds[index] + 1,
        });
      });
    }
  });

  for (const pot of pots) {
    const teams = ownedFirst(pot, ownedTeamIds);

    for (let i = 0; i < teams.length; i += 2)
      pairings.push({
        teamA: teams[i],
        teamB: teams[i + 1],
        round: rounds[3] + 1,
      });
  }

  return orientBalanced(pairings);
};

// Monta o playoff a partir da tabela final da fase de liga (rankedTeamIds[0]
// = líder). Os 4 primeiros recebem bye; os slots seguem a ordem do
// chaveamento (vencedores dos slots 2i/2i+1 se enfrentam na rodada seguinte,
// ver AdvancePhaseUseCase.advanceKnockoutRound), de modo que nas quartas fica
// 1º x (8x9), 4º x (5x12), 3º x (6x11), 2º x (7x10) — e 1º e 2º só podem se
// cruzar na final. O melhor colocado sempre manda o jogo.
export const buildLeaguePhaseQualifiersBracket = (
  rankedTeamIds: string[],
): GeneratedKnockoutMatch[] => {
  const seed = (position: number): string => rankedTeamIds[position - 1];
  const bye = (position: number): GeneratedKnockoutMatch => ({
    homeTeamId: seed(position),
    awayTeamId: null,
  });
  const tie = (home: number, away: number): GeneratedKnockoutMatch => ({
    homeTeamId: seed(home),
    awayTeamId: seed(away),
  });

  return [
    bye(1),
    tie(8, 9),
    bye(4),
    tie(5, 12),
    bye(3),
    tie(6, 11),
    bye(2),
    tie(7, 10),
  ];
};
