import { ConflictException, Injectable, Logger } from '@nestjs/common';
import { ImportJobType } from '../../../generated/prisma/client';
import { ImportJobResponseDTO } from '../dto';
import { ImportRepository } from '../import.repository';
import { ParsedPlayersFile } from '../types';
import { ImportFcmPlayersUseCase } from './import-fcm-players.use-case';
import { ImportPlayersUseCase } from './import-players.use-case';

// O import da base inteira passa de vários minutos, então a request só valida
// o JSON (400 na hora se estiver quebrado), cria o job e responde. O import
// roda depois, fora da request, e grava o resultado no próprio job.
@Injectable()
export class StartPlayerImportJobUseCase {
  private readonly logger = new Logger(StartPlayerImportJobUseCase.name);

  constructor(
    private readonly importRepository: ImportRepository,
    private readonly importPlayersUseCase: ImportPlayersUseCase,
    private readonly importFcmPlayersUseCase: ImportFcmPlayersUseCase,
  ) {}

  async execute(
    type: ImportJobType,
    fileBuffer: Buffer,
    capturedAt: Date,
    requestedById: string,
  ): Promise<ImportJobResponseDTO> {
    const importer = this.resolveImporter(type);
    const parsed = importer.parse(fileBuffer);

    const running = await this.importRepository.findRunningJob();
    if (running)
      throw new ConflictException(
        'Já existe um import de jogadores em andamento',
      );

    const job = await this.importRepository.createJob(type, requestedById);
    this.runInBackground(job.id, importer, parsed, capturedAt);

    return job;
  }

  private resolveImporter(type: ImportJobType): ImportPlayersUseCase {
    return type === 'FCM_PLAYERS'
      ? this.importFcmPlayersUseCase
      : this.importPlayersUseCase;
  }

  private runInBackground(
    jobId: string,
    importer: ImportPlayersUseCase,
    parsed: ParsedPlayersFile,
    capturedAt: Date,
  ): void {
    importer
      .run(parsed, capturedAt)
      .then((summary) => this.importRepository.completeJob(jobId, summary))
      .catch((error: unknown) => {
        const message =
          error instanceof Error ? error.message : 'erro desconhecido';
        this.logger.error(`Import job ${jobId} falhou: ${message}`);

        return this.importRepository.failJob(jobId, message);
      })
      .catch((error: unknown) =>
        this.logger.error(
          `Não foi possível gravar o resultado do import job ${jobId}: ${
            error instanceof Error ? error.message : 'erro desconhecido'
          }`,
        ),
      );
  }
}
