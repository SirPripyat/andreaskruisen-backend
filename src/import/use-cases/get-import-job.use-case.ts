import { Injectable, NotFoundException } from '@nestjs/common';
import { ImportJobResponseDTO } from '../dto';
import { ImportRepository } from '../import.repository';

@Injectable()
export class GetImportJobUseCase {
  constructor(private readonly importRepository: ImportRepository) {}

  async execute(id: string): Promise<ImportJobResponseDTO> {
    const job = await this.importRepository.findJobById(id);
    if (!job) throw new NotFoundException('Import não encontrado');

    return job;
  }
}
