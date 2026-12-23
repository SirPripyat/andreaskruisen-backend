import { z } from 'zod';

export const SubmitMvpNominationSchema = z.object({
  candidateId: z.uuid(),
});

export type SubmitMvpNominationRequestDTO = z.infer<
  typeof SubmitMvpNominationSchema
>;
