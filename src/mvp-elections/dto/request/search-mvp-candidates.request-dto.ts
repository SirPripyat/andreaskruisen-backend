import { z } from 'zod';

export const SearchMvpCandidatesSchema = z.object({
  search: z.string().max(80).optional().default(''),
});

export type SearchMvpCandidatesRequestDTO = z.infer<
  typeof SearchMvpCandidatesSchema
>;
