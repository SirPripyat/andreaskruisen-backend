import { MvpCandidateRow, MvpRankingRow, MvpVoteRow } from '../types';

// Pontos por posição no voto (1º, 2º, 3º).
export const MVP_BALLOT_POINTS = [5, 3, 1] as const;
export const MVP_BALLOT_SIZE = MVP_BALLOT_POINTS.length;

type CandidateForRules = {
  id: string;
  teamId: string;
  indexRank: number;
  nomineeSource: 'INDEX' | 'COACHES' | null;
};

export const toRulesCandidate = (
  candidate: MvpCandidateRow,
): CandidateForRules => ({
  id: candidate.id,
  teamId: candidate.team.id,
  indexRank: candidate.indexRank,
  nomineeSource: candidate.nomineeSource,
});

// Motivo pelo qual um técnico não pode indicar esse candidato pra vaga dos
// técnicos, ou null se pode: fora do top 5 do índice e não do próprio
// elenco. O limite de 2 por clube vale só pras vagas do índice — quem perdeu
// a vaga por ele pode ser indicado pelos técnicos.
export const nominationBlockReason = (
  candidate: CandidateForRules,
  coachTeamId: string,
): string | null => {
  if (candidate.nomineeSource === 'INDEX')
    return 'Esse jogador já está entre os indicados pelo índice';
  if (candidate.teamId === coachTeamId)
    return 'Não vale indicar jogador do seu elenco';
  return null;
};

// Vaga dos técnicos: o mais indicado; empate vai pro maior índice (menor
// indexRank). null quando ninguém indicou.
export const resolveCoachNominee = (
  nominations: { candidateId: string }[],
  candidates: CandidateForRules[],
): string | null => {
  const counts = new Map<string, number>();
  for (const nomination of nominations)
    counts.set(
      nomination.candidateId,
      (counts.get(nomination.candidateId) ?? 0) + 1,
    );

  const rankById = new Map(
    candidates.map((candidate) => [candidate.id, candidate.indexRank]),
  );

  const [winner] = [...counts.entries()].sort(
    (a, b) =>
      b[1] - a[1] ||
      (rankById.get(a[0]) ?? Number.MAX_SAFE_INTEGER) -
        (rankById.get(b[0]) ?? Number.MAX_SAFE_INTEGER),
  );

  return winner?.[0] ?? null;
};

// Motivo pelo qual o voto é inválido, ou null: 3 indicados distintos, nenhum
// do próprio elenco.
export const ballotBlockReason = (
  candidateIds: string[],
  candidates: CandidateForRules[],
  coachTeamId: string,
): string | null => {
  if (new Set(candidateIds).size !== MVP_BALLOT_SIZE)
    return 'Escolha 3 indicados diferentes';

  const byId = new Map(
    candidates.map((candidate) => [candidate.id, candidate]),
  );
  for (const candidateId of candidateIds) {
    const candidate = byId.get(candidateId);
    if (!candidate?.nomineeSource) return 'Só vale votar em indicados';
    if (candidate.teamId === coachTeamId)
      return 'Não vale votar em jogador do seu elenco';
  }
  return null;
};

// Classificação final: pontos (5/3/1), desempate por votos em 1º, depois em
// 2º, depois o maior índice. Todo indicado aparece, mesmo com 0 pontos.
export const rankBallots = (
  nominees: CandidateForRules[],
  votes: MvpVoteRow[],
): MvpRankingRow[] => {
  const rows = new Map(
    nominees.map((nominee): [string, MvpRankingRow] => [
      nominee.id,
      {
        candidateId: nominee.id,
        points: 0,
        firstVotes: 0,
        secondVotes: 0,
        thirdVotes: 0,
      },
    ]),
  );

  for (const vote of votes) {
    const row = rows.get(vote.candidateId);
    if (!row) continue;
    row.points += MVP_BALLOT_POINTS[vote.rank - 1] ?? 0;
    if (vote.rank === 1) row.firstVotes++;
    if (vote.rank === 2) row.secondVotes++;
    if (vote.rank === 3) row.thirdVotes++;
  }

  const rankById = new Map(
    nominees.map((nominee) => [nominee.id, nominee.indexRank]),
  );

  return [...rows.values()].sort(
    (a, b) =>
      b.points - a.points ||
      b.firstVotes - a.firstVotes ||
      b.secondVotes - a.secondVotes ||
      (rankById.get(a.candidateId) ?? 0) - (rankById.get(b.candidateId) ?? 0),
  );
};
