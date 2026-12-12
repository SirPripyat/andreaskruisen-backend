import { Module, OnModuleInit } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { LeaguesModule } from '../leagues/leagues.module';
import { NationalitiesModule } from '../nationalities/nationalities.module';
import { PlayersModule } from '../players/players.module';
import { SpecialitiesModule } from '../specialities/specialities.module';
import { TeamsModule } from '../teams/teams.module';
import { ImportController } from './import.controller';
import { ImportFacade } from './import.facade';
import { ImportRepository } from './import.repository';
import { FailInterruptedImportJobsUseCase } from './use-cases/fail-interrupted-import-jobs.use-case';
import { GetImportJobUseCase } from './use-cases/get-import-job.use-case';
import { ImportFcmPlayersUseCase } from './use-cases/import-fcm-players.use-case';
import { ImportPlayersUseCase } from './use-cases/import-players.use-case';
import { ImportTeamAliasesUseCase } from './use-cases/import-team-aliases.use-case';
import { ImportTeamCrestsUseCase } from './use-cases/import-team-crests.use-case';
import { ImportTeamFormationsUseCase } from './use-cases/import-team-formations.use-case';
import { ImportTeamLineupsUseCase } from './use-cases/import-team-lineups.use-case';
import { ListImportJobsUseCase } from './use-cases/list-import-jobs.use-case';
import { StartPlayerImportJobUseCase } from './use-cases/start-player-import-job.use-case';

@Module({
  imports: [
    AuthModule,
    PlayersModule,
    TeamsModule,
    LeaguesModule,
    NationalitiesModule,
    SpecialitiesModule,
  ],
  controllers: [ImportController],
  providers: [
    ImportFacade,
    ImportRepository,
    ImportPlayersUseCase,
    ImportFcmPlayersUseCase,
    StartPlayerImportJobUseCase,
    GetImportJobUseCase,
    ListImportJobsUseCase,
    FailInterruptedImportJobsUseCase,
    ImportTeamFormationsUseCase,
    ImportTeamLineupsUseCase,
    ImportTeamCrestsUseCase,
    ImportTeamAliasesUseCase,
  ],
})
export class ImportModule implements OnModuleInit {
  constructor(
    private readonly failInterruptedImportJobsUseCase: FailInterruptedImportJobsUseCase,
  ) {}

  async onModuleInit() {
    await this.failInterruptedImportJobsUseCase.execute();
  }
}
