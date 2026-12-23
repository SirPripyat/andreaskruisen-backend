import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MvpElectionsController } from './mvp-elections.controller';
import { MvpElectionsFacade } from './mvp-elections.facade';
import { MvpElectionsRepository } from './mvp-elections.repository';
import {
  AdvanceMvpElectionUseCase,
  GetMvpElectionUseCase,
  GetOrCreateMvpElectionUseCase,
  SearchMvpCandidatesUseCase,
  SubmitMvpBallotUseCase,
  SubmitMvpNominationUseCase,
} from './use-cases';

@Module({
  imports: [AuthModule],
  controllers: [MvpElectionsController],
  providers: [
    MvpElectionsRepository,
    MvpElectionsFacade,
    GetOrCreateMvpElectionUseCase,
    AdvanceMvpElectionUseCase,
    GetMvpElectionUseCase,
    SearchMvpCandidatesUseCase,
    SubmitMvpNominationUseCase,
    SubmitMvpBallotUseCase,
  ],
  exports: [GetOrCreateMvpElectionUseCase],
})
export class MvpElectionsModule {}
