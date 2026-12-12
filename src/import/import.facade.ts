import { Injectable } from '@nestjs/common';
import { ImportJobType } from '../../generated/prisma/client';
import {
  ImportJobResponseDTO,
  ImportTeamAliasesResponseDTO,
  ImportTeamCrestsResponseDTO,
  ImportTeamFormationsResponseDTO,
  ImportTeamLineupsResponseDTO,
} from './dto';
import {
  GetImportJobUseCase,
  ImportTeamAliasesUseCase,
  ImportTeamCrestsUseCase,
  ImportTeamFormationsUseCase,
  ImportTeamLineupsUseCase,
  ListImportJobsUseCase,
  StartPlayerImportJobUseCase,
} from './use-cases';

@Injectable()
export class ImportFacade {
  constructor(
    private readonly startPlayerImportJobUseCase: StartPlayerImportJobUseCase,
    private readonly getImportJobUseCase: GetImportJobUseCase,
    private readonly listImportJobsUseCase: ListImportJobsUseCase,
    private readonly importTeamFormationsUseCase: ImportTeamFormationsUseCase,
    private readonly importTeamLineupsUseCase: ImportTeamLineupsUseCase,
    private readonly importTeamCrestsUseCase: ImportTeamCrestsUseCase,
    private readonly importTeamAliasesUseCase: ImportTeamAliasesUseCase,
  ) {}

  startPlayerImport(
    type: ImportJobType,
    fileBuffer: Buffer,
    capturedAt: Date,
    requestedById: string,
  ): Promise<ImportJobResponseDTO> {
    return this.startPlayerImportJobUseCase.execute(
      type,
      fileBuffer,
      capturedAt,
      requestedById,
    );
  }

  findImportJob(id: string): Promise<ImportJobResponseDTO> {
    return this.getImportJobUseCase.execute(id);
  }

  listImportJobs(): Promise<ImportJobResponseDTO[]> {
    return this.listImportJobsUseCase.execute();
  }

  importTeamFormations(
    fileBuffer: Buffer,
  ): Promise<ImportTeamFormationsResponseDTO> {
    return this.importTeamFormationsUseCase.execute(fileBuffer);
  }

  importTeamLineups(fileBuffer: Buffer): Promise<ImportTeamLineupsResponseDTO> {
    return this.importTeamLineupsUseCase.execute(fileBuffer);
  }

  importTeamCrests(fileBuffer: Buffer): Promise<ImportTeamCrestsResponseDTO> {
    return this.importTeamCrestsUseCase.execute(fileBuffer);
  }

  importTeamAliases(fileBuffer: Buffer): Promise<ImportTeamAliasesResponseDTO> {
    return this.importTeamAliasesUseCase.execute(fileBuffer);
  }
}
