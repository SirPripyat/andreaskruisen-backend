import { z } from 'zod';
import { PaginationSchema } from '../../../commons/pagination';

export const ListTeamMatchesSchema = PaginationSchema.extend({
  seasonId: z.uuid().optional(),
  tournamentId: z.uuid().optional(),
  status: z.enum(['played', 'pending']).optional(),
});

export type ListTeamMatchesRequestDTO = z.infer<typeof ListTeamMatchesSchema>;
