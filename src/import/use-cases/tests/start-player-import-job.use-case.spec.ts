import { BadRequestException, ConflictException } from '@nestjs/common';
import { ImportJobResponseDTO } from '../../dto';
import { ImportRepository } from '../../import.repository';
import { ParsedPlayersFile, PlayerImportSummary } from '../../types';
import { ImportFcmPlayersUseCase } from '../import-fcm-players.use-case';
import { ImportPlayersUseCase } from '../import-players.use-case';
import { StartPlayerImportJobUseCase } from '../start-player-import-job.use-case';

const CAPTURED_AT = new Date('2026-12-12T00:00:00Z');
const BUFFER = Buffer.from('[]');
const PARSED: ParsedPlayersFile = { players: [], invalidItems: [] };
const SUMMARY: PlayerImportSummary = {
  processed: 10,
  ratingsInserted: 3,
  skipped: 1,
  failed: [],
};
const JOB = { id: 'job-1', status: 'RUNNING' } as ImportJobResponseDTO;

const flushPromises = () => new Promise((resolve) => setImmediate(resolve));

const buildImporter = () => ({
  parse: jest.fn().mockReturnValue(PARSED),
  run: jest.fn().mockResolvedValue(SUMMARY),
});

const buildUseCase = () => {
  const importRepository = {
    findRunningJob: jest.fn().mockResolvedValue(null),
    createJob: jest.fn().mockResolvedValue(JOB),
    completeJob: jest.fn().mockResolvedValue(undefined),
    failJob: jest.fn().mockResolvedValue(undefined),
  };
  const importPlayersUseCase = buildImporter();
  const importFcmPlayersUseCase = buildImporter();

  const useCase = new StartPlayerImportJobUseCase(
    importRepository as unknown as ImportRepository,
    importPlayersUseCase as unknown as ImportPlayersUseCase,
    importFcmPlayersUseCase as unknown as ImportFcmPlayersUseCase,
  );

  return {
    useCase,
    importRepository,
    importPlayersUseCase,
    importFcmPlayersUseCase,
  };
};

describe('StartPlayerImportJobUseCase', () => {
  it('cria o job e responde antes do import terminar', async () => {
    const { useCase, importRepository, importPlayersUseCase } = buildUseCase();
    importPlayersUseCase.run.mockReturnValue(new Promise(() => {}));

    const job = await useCase.execute('PLAYERS', BUFFER, CAPTURED_AT, 'user-1');

    expect(job).toBe(JOB);
    expect(importRepository.createJob).toHaveBeenCalledWith(
      'PLAYERS',
      'user-1',
    );
    expect(importPlayersUseCase.run).toHaveBeenCalledWith(PARSED, CAPTURED_AT);
    expect(importRepository.completeJob).not.toHaveBeenCalled();
  });

  it('grava o resumo no job quando o import termina', async () => {
    const { useCase, importRepository } = buildUseCase();

    await useCase.execute('PLAYERS', BUFFER, CAPTURED_AT, 'user-1');
    await flushPromises();

    expect(importRepository.completeJob).toHaveBeenCalledWith('job-1', SUMMARY);
  });

  it('marca o job como FAILED quando o import quebra', async () => {
    const { useCase, importRepository, importPlayersUseCase } = buildUseCase();
    importPlayersUseCase.run.mockRejectedValue(new Error('conexão perdida'));

    await useCase.execute('PLAYERS', BUFFER, CAPTURED_AT, 'user-1');
    await flushPromises();

    expect(importRepository.failJob).toHaveBeenCalledWith(
      'job-1',
      'conexão perdida',
    );
    expect(importRepository.completeJob).not.toHaveBeenCalled();
  });

  it('usa o importador do FC Squad Mania para FCM_PLAYERS', async () => {
    const { useCase, importPlayersUseCase, importFcmPlayersUseCase } =
      buildUseCase();

    await useCase.execute('FCM_PLAYERS', BUFFER, CAPTURED_AT, 'user-1');

    expect(importFcmPlayersUseCase.run).toHaveBeenCalled();
    expect(importPlayersUseCase.run).not.toHaveBeenCalled();
  });

  it('rejeita com 400 sem criar job quando o JSON é inválido', async () => {
    const { useCase, importRepository, importPlayersUseCase } = buildUseCase();
    importPlayersUseCase.parse.mockImplementation(() => {
      throw new BadRequestException('Arquivo não é um JSON válido');
    });

    await expect(
      useCase.execute('PLAYERS', BUFFER, CAPTURED_AT, 'user-1'),
    ).rejects.toThrow(BadRequestException);
    expect(importRepository.createJob).not.toHaveBeenCalled();
  });

  it('rejeita com 409 quando já existe import em andamento', async () => {
    const { useCase, importRepository, importPlayersUseCase } = buildUseCase();
    importRepository.findRunningJob.mockResolvedValue(JOB);

    await expect(
      useCase.execute('PLAYERS', BUFFER, CAPTURED_AT, 'user-1'),
    ).rejects.toThrow(
      new ConflictException('Já existe um import de jogadores em andamento'),
    );
    expect(importRepository.createJob).not.toHaveBeenCalled();
    expect(importPlayersUseCase.run).not.toHaveBeenCalled();
  });
});
