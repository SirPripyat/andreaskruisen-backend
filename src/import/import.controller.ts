import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseFilePipe,
  Post,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ImportJobType, UserRole } from '../../generated/prisma/client';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  AuthenticatedRequest,
  SessionAuthGuard,
} from '../auth/session-auth.guard';
import { ZodValidationPipe } from '../commons/pipes/zod-validation.pipe';
import { MAX_IMPORT_FILE_SIZE } from './constants';
import {
  ImportJobResponseDTO,
  ImportPlayersRequestDTO,
  ImportPlayersSchema,
} from './dto';
import { ImportFacade } from './import.facade';
import { UploadedJsonFile } from './types';

const requiredJsonFilePipe = new ParseFilePipe({
  exceptionFactory: () =>
    new BadRequestException('Envie o arquivo JSON no campo "file"'),
});

@Controller('import')
@Roles(UserRole.ADMIN)
@UseGuards(SessionAuthGuard, RolesGuard)
export class ImportController {
  constructor(private readonly facade: ImportFacade) {}

  @Post('players')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMPORT_FILE_SIZE } }),
  )
  importPlayers(
    @UploadedFile(requiredJsonFilePipe) file: UploadedJsonFile,
    @Body(new ZodValidationPipe(ImportPlayersSchema))
    dto: ImportPlayersRequestDTO,
    @Req() request: AuthenticatedRequest,
  ): Promise<ImportJobResponseDTO> {
    return this.facade.startPlayerImport(
      ImportJobType.PLAYERS,
      file.buffer,
      dto.capturedAt ?? new Date(),
      request.user.id,
    );
  }

  @Post('fcm-players')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMPORT_FILE_SIZE } }),
  )
  importFcmPlayers(
    @UploadedFile(requiredJsonFilePipe) file: UploadedJsonFile,
    @Body(new ZodValidationPipe(ImportPlayersSchema))
    dto: ImportPlayersRequestDTO,
    @Req() request: AuthenticatedRequest,
  ): Promise<ImportJobResponseDTO> {
    return this.facade.startPlayerImport(
      ImportJobType.FCM_PLAYERS,
      file.buffer,
      dto.capturedAt ?? new Date(),
      request.user.id,
    );
  }

  @Get('jobs')
  listJobs(): Promise<ImportJobResponseDTO[]> {
    return this.facade.listImportJobs();
  }

  @Get('jobs/:id')
  findJob(@Param('id') id: string): Promise<ImportJobResponseDTO> {
    return this.facade.findImportJob(id);
  }

  @Post('team-formations')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMPORT_FILE_SIZE } }),
  )
  async importTeamFormations(
    @UploadedFile(requiredJsonFilePipe) file: UploadedJsonFile,
  ) {
    return this.facade.importTeamFormations(file.buffer);
  }

  @Post('team-lineups')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMPORT_FILE_SIZE } }),
  )
  async importTeamLineups(
    @UploadedFile(requiredJsonFilePipe) file: UploadedJsonFile,
  ) {
    return this.facade.importTeamLineups(file.buffer);
  }

  @Post('team-crests')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMPORT_FILE_SIZE } }),
  )
  async importTeamCrests(
    @UploadedFile(requiredJsonFilePipe) file: UploadedJsonFile,
  ) {
    return this.facade.importTeamCrests(file.buffer);
  }

  @Post('team-aliases')
  @HttpCode(HttpStatus.OK)
  @UseInterceptors(
    FileInterceptor('file', { limits: { fileSize: MAX_IMPORT_FILE_SIZE } }),
  )
  async importTeamAliases(
    @UploadedFile(requiredJsonFilePipe) file: UploadedJsonFile,
  ) {
    return this.facade.importTeamAliases(file.buffer);
  }
}
