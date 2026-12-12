import { PaginatedResult } from '../../../commons/pagination';
import { TeamMatchListItem } from '../../types';

export type ListTeamMatchesResponseDTO = PaginatedResult<TeamMatchListItem>;
