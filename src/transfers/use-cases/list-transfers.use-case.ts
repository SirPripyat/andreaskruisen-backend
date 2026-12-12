import { Injectable, NotFoundException } from '@nestjs/common';
import { SeasonsRepository } from '../../seasons/seasons.repository';
import {
  ListTransfersRequestDTO,
  TransferPlayerMovementResponseDTO,
  TransferResponseDTO,
} from '../dto';
import { TransfersRepository } from '../transfers.repository';

@Injectable()
export class ListTransfersUseCase {
  constructor(
    private readonly transfersRepository: TransfersRepository,
    private readonly seasonsRepository: SeasonsRepository,
  ) {}

  async execute(
    seasonId: string,
    query: ListTransfersRequestDTO,
  ): Promise<TransferPlayerMovementResponseDTO[]> {
    const season = await this.seasonsRepository.findById(seasonId);
    if (!season) throw new NotFoundException('Temporada não encontrada');

    const transfers = await this.transfersRepository.findBySeason(seasonId, {
      teamId: query.teamId,
    });
    return transfers.map((transfer) => this.toMovement(transfer));
  }

  // Uma entrada por transferência, com todos os jogadores de cada lado —
  // até 2 numa troca multi-jogador (ver v1-transferencias.md), vazio de um
  // dos lados numa compra/venda pura de negociação direta.
  private toMovement(
    transfer: TransferResponseDTO,
  ): TransferPlayerMovementResponseDTO {
    return {
      transferId: transfer.id,
      fromTeam: transfer.outgoingTeam,
      toTeam: transfer.incomingTeam,
      outgoingPlayers: transfer.outgoingPlayers,
      incomingPlayers: transfer.incomingPlayers,
      requestedBy: transfer.requestedBy,
      date: transfer.createdAt,
      cost: transfer.cost,
      originType: transfer.originType,
    };
  }
}
