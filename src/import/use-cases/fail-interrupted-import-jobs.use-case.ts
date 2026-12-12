import { Injectable, Logger } from '@nestjs/common';
import { ImportRepository } from '../import.repository';

// O import roda dentro do processo do backend: se ele reinicia no meio (deploy,
// crash), o job fica RUNNING para sempre e bloqueia novos imports. No boot
// nenhum import pode estar rodando de verdade, então todo RUNNING vira FAILED.
@Injectable()
export class FailInterruptedImportJobsUseCase {
  private readonly logger = new Logger(FailInterruptedImportJobsUseCase.name);

  constructor(private readonly importRepository: ImportRepository) {}

  async execute(): Promise<void> {
    const { count } = await this.importRepository.failRunningJobs(
      'Interrompido: o servidor reiniciou durante o import',
    );
    if (count > 0)
      this.logger.warn(
        `${count} import(s) interrompido(s) marcados como FAILED`,
      );
  }
}
