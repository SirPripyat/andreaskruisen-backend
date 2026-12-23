import { z } from 'zod';

export const SubmitMvpBallotSchema = z.object({
  // Ordem do voto: [1º, 2º, 3º].
  candidateIds: z.array(z.uuid()).length(3),
});

export type SubmitMvpBallotRequestDTO = z.infer<typeof SubmitMvpBallotSchema>;
