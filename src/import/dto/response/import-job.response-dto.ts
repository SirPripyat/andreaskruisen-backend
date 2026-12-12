import { ImportJob } from '../../../../generated/prisma/client';
import { PlayerImportSummary } from '../../types';

export type ImportJobResponseDTO = Omit<ImportJob, 'summary'> & {
  summary: PlayerImportSummary | null;
};
