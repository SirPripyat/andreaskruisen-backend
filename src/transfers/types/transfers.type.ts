import { PositionCode } from '../../../generated/prisma/client';
import {
  TransferPlayerSummaryResponseDTO,
  TransferTeamSummaryResponseDTO,
} from '../dto/response';

export type TransferAssignment = {
  // overall à parte do resto do resumo do jogador: é o valor usado no
  // cálculo de preço, não necessariamente o que a API expõe pra listagem.
  // realTeamId/nationalityId vêm de Player (nunca mudam, são o
  // time/país reais do SoFIFA) — usados pela sobretaxa de time forte e
  // pelo desconto de nacionalidade (ver transfer-pricing.utils.ts), nunca
  // pelo cálculo de diferença de overall.
  player: TransferPlayerSummaryResponseDTO & {
    overall: number;
    realTeamId: string;
    nationalityId: string;
  };
  team: TransferTeamSummaryResponseDTO;
  position: PositionCode;
  // Posição (sequence) da janela em que esse jogador chegou ao time atual
  // — null se ainda não foi negociado nessa temporada (elenco inicial, ver
  // transfer-cooldown.utils.ts). Não faz parte do time atual nem é
  // persistido no Transfer; é só o insumo pra validar o cooldown antes de
  // deixar esse jogador saber de novo.
  arrivedInWindowSequence: number | null;
};

// TransferAssignment + as regras extras já resolvidas pro time de destino
// desse jogador (ver docs/regras-temporada/v1-transferencias.md, seção 9)
// — calculado uma vez em ResolveTransferUseCase/AcceptNegotiationUseCase e
// reaproveitado tanto pro cálculo do custo/taxa quanto pro snapshot
// gravado em TransferOutgoingPlayer/IncomingPlayer (ver
// TransfersRepository.record), pra auditoria nunca depender de recalcular
// a força do time com dados atuais.
export type TransferAssignmentWithPricingSnapshot = TransferAssignment & {
  isFromStrongTeam: boolean;
  nationalityMatches: boolean;
};
