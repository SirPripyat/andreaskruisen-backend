import { z } from 'zod';

export const ListTransfersSchema = z.object({
  teamId: z.uuid().optional(),
});

export type ListTransfersRequestDTO = z.infer<typeof ListTransfersSchema>;
