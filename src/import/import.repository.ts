import { Injectable } from '@nestjs/common';
import { TransactionHost } from '@nestjs-cls/transactional';
import { TransactionalAdapterPrisma } from '@nestjs-cls/transactional-adapter-prisma';
import {
  ImportJob,
  ImportJobType,
  Prisma,
  PrismaClient,
} from '../../generated/prisma/client';
import { ImportJobResponseDTO } from './dto';
import { PlayerImportSummary } from './types';

const RECENT_JOBS_LIMIT = 20;

const toResponse = (job: ImportJob): ImportJobResponseDTO => ({
  ...job,
  summary: job.summary as PlayerImportSummary | null,
});

@Injectable()
export class ImportRepository {
  constructor(
    private readonly txHost: TransactionHost<
      TransactionalAdapterPrisma<PrismaClient>
    >,
  ) {}

  async createJob(
    type: ImportJobType,
    requestedById: string,
  ): Promise<ImportJobResponseDTO> {
    const job = await this.txHost.tx.importJob.create({
      data: { type, requestedById },
    });

    return toResponse(job);
  }

  async findRunningJob(): Promise<ImportJobResponseDTO | null> {
    const job = await this.txHost.tx.importJob.findFirst({
      where: { status: 'RUNNING' },
    });

    return job && toResponse(job);
  }

  async findJobById(id: string): Promise<ImportJobResponseDTO | null> {
    const job = await this.txHost.tx.importJob.findUnique({ where: { id } });

    return job && toResponse(job);
  }

  async findRecentJobs(): Promise<ImportJobResponseDTO[]> {
    const jobs = await this.txHost.tx.importJob.findMany({
      orderBy: { startedAt: 'desc' },
      take: RECENT_JOBS_LIMIT,
    });

    return jobs.map(toResponse);
  }

  async completeJob(id: string, summary: PlayerImportSummary): Promise<void> {
    await this.txHost.tx.importJob.update({
      where: { id },
      data: {
        status: 'COMPLETED',
        summary: summary as Prisma.InputJsonValue,
        finishedAt: new Date(),
      },
    });
  }

  async failJob(id: string, error: string): Promise<void> {
    await this.txHost.tx.importJob.update({
      where: { id },
      data: { status: 'FAILED', error, finishedAt: new Date() },
    });
  }

  failRunningJobs(error: string): Promise<Prisma.BatchPayload> {
    return this.txHost.tx.importJob.updateMany({
      where: { status: 'RUNNING' },
      data: { status: 'FAILED', error, finishedAt: new Date() },
    });
  }
}
