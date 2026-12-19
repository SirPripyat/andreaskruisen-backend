import { Injectable } from '@nestjs/common';
import { AuthenticatedUser } from '../auth/types';
import {
  CreateTransferRequestDTO,
  ListTransfersRequestDTO,
  QuoteTransferResponseDTO,
  TransferPlayerMovementResponseDTO,
  TransferResponseDTO,
} from './dto';
import {
  CreateTransferUseCase,
  ListTransfersUseCase,
  QuoteTransferUseCase,
} from './use-cases';

@Injectable()
export class TransfersFacade {
  constructor(
    private readonly createTransferUseCase: CreateTransferUseCase,
    private readonly listTransfersUseCase: ListTransfersUseCase,
    private readonly quoteTransferUseCase: QuoteTransferUseCase,
  ) {}

  create(
    seasonId: string,
    actingUser: AuthenticatedUser,
    dto: CreateTransferRequestDTO,
  ): Promise<TransferResponseDTO> {
    return this.createTransferUseCase.execute(seasonId, actingUser, dto);
  }

  quote(
    seasonId: string,
    actingUser: AuthenticatedUser,
    dto: CreateTransferRequestDTO,
  ): Promise<QuoteTransferResponseDTO> {
    return this.quoteTransferUseCase.execute(seasonId, actingUser, dto);
  }

  findBySeason(
    seasonId: string,
    query: ListTransfersRequestDTO,
  ): Promise<TransferPlayerMovementResponseDTO[]> {
    return this.listTransfersUseCase.execute(seasonId, query);
  }
}
