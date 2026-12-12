import { TransferOriginType, User } from '../../../../generated/prisma/client';
import {
  TransferPlayerMovementSummaryResponseDTO,
  TransferTeamSummaryResponseDTO,
} from './transfer.response-dto';

export type TransferPlayerMovementResponseDTO = {
  transferId: string;
  fromTeam: TransferTeamSummaryResponseDTO;
  toTeam: TransferTeamSummaryResponseDTO;
  outgoingPlayers: TransferPlayerMovementSummaryResponseDTO[];
  incomingPlayers: TransferPlayerMovementSummaryResponseDTO[];
  requestedBy: Pick<User, 'id' | 'name'>;
  date: Date;
  cost: number;
  originType: TransferOriginType;
};
