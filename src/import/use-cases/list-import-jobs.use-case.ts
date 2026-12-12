import { Injectable } from '@nestjs/common';
import { ImportJobResponseDTO } from '../dto';
import { ImportRepository } from '../import.repository';

@Injectable()
export class ListImportJobsUseCase {
  constructor(private readonly importRepository: ImportRepository) {}

  execute(): Promise<ImportJobResponseDTO[]> {
    return this.importRepository.findRecentJobs();
  }
}
