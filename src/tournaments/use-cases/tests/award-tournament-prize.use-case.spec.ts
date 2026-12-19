import { TournamentsRepository } from '../../tournaments.repository';
import { AwardTournamentPrizeUseCase } from '../award-tournament-prize.use-case';

const buildUseCase = (recordedTotal: number) => {
  const tournamentsRepository = {
    getRecordedPrizeTotal: jest.fn().mockResolvedValue(recordedTotal),
    createPrizeTransaction: jest.fn().mockResolvedValue(undefined),
  } as unknown as TournamentsRepository;

  const useCase = new AwardTournamentPrizeUseCase(tournamentsRepository);

  return { useCase, tournamentsRepository };
};

describe('AwardTournamentPrizeUseCase', () => {
  it('lança a diferença quando o valor muda', async () => {
    const { useCase, tournamentsRepository } = buildUseCase(2);

    await useCase.execute({
      squadId: 'squad-1',
      type: 'PRIZE_PHASE',
      targetAmount: 5,
      phaseId: 'phase-1',
    });

    expect(tournamentsRepository.createPrizeTransaction).toHaveBeenCalledWith({
      squadId: 'squad-1',
      type: 'PRIZE_PHASE',
      amount: 3,
      matchId: undefined,
      phaseId: 'phase-1',
    });
  });

  it('não lança nada quando o valor já está correto', async () => {
    const { useCase, tournamentsRepository } = buildUseCase(5);

    await useCase.execute({
      squadId: 'squad-1',
      type: 'PRIZE_PHASE',
      targetAmount: 5,
      phaseId: 'phase-1',
    });

    expect(tournamentsRepository.createPrizeTransaction).not.toHaveBeenCalled();
  });
});
