import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ClsService } from 'nestjs-cls';
import {
  flushPendingTournamentPrizeEvents,
  TOURNAMENT_PRIZE_AWARDED_EVENT,
} from '../notifications/events';
import {
  CreateTournamentRequestDTO,
  CreateTournamentResponseDTO,
  DrawPreviewRequestDTO,
  DrawPreviewResponseDTO,
  FinishTournamentResponseDTO,
  GetHallOfFameCampaignsResponseDTO,
  GetHallOfFameChampionsResponseDTO,
  GetHallOfFamePlayersResponseDTO,
  GetHallOfFameRecordsResponseDTO,
  GetHallOfFameRequestDTO,
  GetHallOfFameResponseDTO,
  GetHallOfFameTitlesResponseDTO,
  GetSituationRequestDTO,
  GetTopAssistsResponseDTO,
  GetTopScorersResponseDTO,
  GetTournamentFixturesRequestDTO,
  GetTournamentFixturesResponseDTO,
  GetTournamentGroupRequestDTO,
  GetTournamentGroupResponseDTO,
  GetTournamentResponseDTO,
  GetTournamentSituationResponseDTO,
  ListMyTournamentsResponseDTO,
  ListTournamentsResponseDTO,
  UpdateTournamentRequestDTO,
  UpdateTournamentResponseDTO,
} from './dto';
import {
  AdvancePhaseUseCase,
  CreateTournamentUseCase,
  DrawPreviewUseCase,
  FinishTournamentUseCase,
  GetHallOfFameCampaignsUseCase,
  GetHallOfFameChampionsUseCase,
  GetHallOfFamePlayersUseCase,
  GetHallOfFameRecordsUseCase,
  GetHallOfFameTitlesUseCase,
  GetHallOfFameUseCase,
  GetTopAssistsUseCase,
  GetTopScorersUseCase,
  GetTournamentFixturesUseCase,
  GetTournamentGroupUseCase,
  GetTournamentSituationUseCase,
  GetTournamentUseCase,
  ListMyTournamentsUseCase,
  ListTournamentsUseCase,
  RemoveTournamentUseCase,
  UpdateTournamentUseCase,
} from './use-cases';

@Injectable()
export class TournamentsFacade {
  constructor(
    private readonly createTournamentUseCase: CreateTournamentUseCase,
    private readonly drawPreviewUseCase: DrawPreviewUseCase,
    private readonly listTournamentsUseCase: ListTournamentsUseCase,
    private readonly getTournamentUseCase: GetTournamentUseCase,
    private readonly getTournamentSituationUseCase: GetTournamentSituationUseCase,
    private readonly getTournamentGroupUseCase: GetTournamentGroupUseCase,
    private readonly getTournamentFixturesUseCase: GetTournamentFixturesUseCase,
    private readonly advancePhaseUseCase: AdvancePhaseUseCase,
    private readonly getTopScorersUseCase: GetTopScorersUseCase,
    private readonly getTopAssistsUseCase: GetTopAssistsUseCase,
    private readonly getHallOfFameUseCase: GetHallOfFameUseCase,
    private readonly getHallOfFameChampionsUseCase: GetHallOfFameChampionsUseCase,
    private readonly getHallOfFameTitlesUseCase: GetHallOfFameTitlesUseCase,
    private readonly getHallOfFamePlayersUseCase: GetHallOfFamePlayersUseCase,
    private readonly getHallOfFameRecordsUseCase: GetHallOfFameRecordsUseCase,
    private readonly getHallOfFameCampaignsUseCase: GetHallOfFameCampaignsUseCase,
    private readonly updateTournamentUseCase: UpdateTournamentUseCase,
    private readonly removeTournamentUseCase: RemoveTournamentUseCase,
    private readonly finishTournamentUseCase: FinishTournamentUseCase,
    private readonly listMyTournamentsUseCase: ListMyTournamentsUseCase,
    private readonly eventEmitter: EventEmitter2,
    private readonly cls: ClsService,
  ) {}

  create(
    seasonId: string,
    dto: CreateTournamentRequestDTO,
  ): Promise<CreateTournamentResponseDTO> {
    return this.createTournamentUseCase.execute(seasonId, dto);
  }

  drawPreview(
    seasonId: string,
    dto: DrawPreviewRequestDTO,
  ): Promise<DrawPreviewResponseDTO> {
    return this.drawPreviewUseCase.execute(seasonId, dto);
  }

  findBySeason(seasonId: string): Promise<ListTournamentsResponseDTO> {
    return this.listTournamentsUseCase.execute(seasonId);
  }

  findMine(
    seasonId: string,
    userId: string,
  ): Promise<ListMyTournamentsResponseDTO> {
    return this.listMyTournamentsUseCase.execute(seasonId, userId);
  }

  getOne(id: string): Promise<GetTournamentResponseDTO> {
    return this.getTournamentUseCase.execute(id);
  }

  getSituation(
    id: string,
    query: GetSituationRequestDTO,
  ): Promise<GetTournamentSituationResponseDTO> {
    return this.getTournamentSituationUseCase.execute(id, query);
  }

  getGroup(
    id: string,
    groupLabel: string,
    query: GetTournamentGroupRequestDTO,
  ): Promise<GetTournamentGroupResponseDTO> {
    return this.getTournamentGroupUseCase.execute(id, groupLabel, query);
  }

  getFixtures(
    id: string,
    query: GetTournamentFixturesRequestDTO,
  ): Promise<GetTournamentFixturesResponseDTO> {
    return this.getTournamentFixturesUseCase.execute(id, query.onlyOwnedTeams);
  }

  async advancePhase(id: string, phaseId: string): Promise<void> {
    await this.advancePhaseUseCase.execute(id, phaseId);

    for (const event of flushPendingTournamentPrizeEvents(this.cls))
      this.eventEmitter.emit(TOURNAMENT_PRIZE_AWARDED_EVENT, event);
  }

  getTopScorers(id: string): Promise<GetTopScorersResponseDTO> {
    return this.getTopScorersUseCase.execute(id);
  }

  getTopAssists(id: string): Promise<GetTopAssistsResponseDTO> {
    return this.getTopAssistsUseCase.execute(id);
  }

  getHallOfFame(
    seasonId: string,
    query: GetHallOfFameRequestDTO,
  ): Promise<GetHallOfFameResponseDTO> {
    return this.getHallOfFameUseCase.execute(seasonId, query.format);
  }

  getHallOfFameChampions(
    seasonId: string,
    query: GetHallOfFameRequestDTO,
  ): Promise<GetHallOfFameChampionsResponseDTO> {
    return this.getHallOfFameChampionsUseCase.execute(seasonId, query.format);
  }

  getHallOfFameTitles(
    seasonId: string,
    query: GetHallOfFameRequestDTO,
  ): Promise<GetHallOfFameTitlesResponseDTO> {
    return this.getHallOfFameTitlesUseCase.execute(seasonId, query.format);
  }

  getHallOfFamePlayers(
    seasonId: string,
    query: GetHallOfFameRequestDTO,
  ): Promise<GetHallOfFamePlayersResponseDTO> {
    return this.getHallOfFamePlayersUseCase.execute(seasonId, query.format);
  }

  getHallOfFameRecords(
    seasonId: string,
    query: GetHallOfFameRequestDTO,
  ): Promise<GetHallOfFameRecordsResponseDTO> {
    return this.getHallOfFameRecordsUseCase.execute(seasonId, query.format);
  }

  getHallOfFameCampaigns(
    seasonId: string,
    query: GetHallOfFameRequestDTO,
  ): Promise<GetHallOfFameCampaignsResponseDTO> {
    return this.getHallOfFameCampaignsUseCase.execute(seasonId, query.format);
  }

  update(
    id: string,
    dto: UpdateTournamentRequestDTO,
  ): Promise<UpdateTournamentResponseDTO> {
    return this.updateTournamentUseCase.execute(id, dto);
  }

  remove(id: string): Promise<void> {
    return this.removeTournamentUseCase.execute(id);
  }

  finish(id: string): Promise<FinishTournamentResponseDTO> {
    return this.finishTournamentUseCase.execute(id);
  }
}
