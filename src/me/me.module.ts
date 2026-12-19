import { forwardRef, Module } from '@nestjs/common';
import { AuthModule } from 'src/auth/auth.module';
import { NegotiationsModule } from 'src/negotiations/negotiations.module';
import { SeasonsModule } from 'src/seasons/seasons.module';
import { SquadsModule } from 'src/squads/squads.module';
import { StorageModule } from 'src/storage/storage.module';
import { TeamsModule } from 'src/teams/teams.module';
import { TournamentsModule } from 'src/tournaments/tournaments.module';
import { TransfersModule } from 'src/transfers/transfers.module';
import { MeController } from './me.controller';
import { MeFacade } from './me.facade';
import { MeRepository } from './me.repository';
import {
  ConfirmAvatarUploadUseCase,
  GetAvatarUploadUrlUseCase,
  GetAvatarUrlUseCase,
  GetCoinsUseCase,
  GetDashboardUseCase,
  GetMeUseCase,
  GetMyActiveSeasonUseCase,
  SelectSeasonUseCase,
  UpdateMeUseCase,
} from './use-cases';

@Module({
  controllers: [MeController],
  exports: [MeRepository],
  imports: [
    forwardRef(() => AuthModule),
    SeasonsModule,
    StorageModule,
    SquadsModule,
    TournamentsModule,
    NegotiationsModule,
    TransfersModule,
    TeamsModule,
  ],
  providers: [
    MeRepository,
    MeFacade,
    GetMeUseCase,
    UpdateMeUseCase,
    SelectSeasonUseCase,
    GetMyActiveSeasonUseCase,
    GetAvatarUploadUrlUseCase,
    GetAvatarUrlUseCase,
    ConfirmAvatarUploadUseCase,
    GetDashboardUseCase,
    GetCoinsUseCase,
  ],
})
export class MeModule {}
