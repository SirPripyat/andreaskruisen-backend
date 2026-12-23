import { Confederation } from '../../../generated/prisma/client';
import { SortOrder } from '../../commons/pagination';

export type ClubSortField =
  | 'name'
  | 'averageOverallRating'
  | 'averageDefenseRating'
  | 'averageMidfieldRating'
  | 'averageAttackRating';

export type ClubsSort = {
  sortBy: ClubSortField;
  sortOrder: SortOrder;
};

export type ClubWithRatings = {
  id: string;
  name: string;
  crestUrl: string;
  formation: string | null;
  league: { id: string; name: string; logoUrl: string };
  // Confederação do país da liga — null quando a liga não tem país.
  confederation: Confederation | null;
  averageOverallRating: number | null;
  averageDefenseRating: number | null;
  averageMidfieldRating: number | null;
  averageAttackRating: number | null;
};

export type ClubRow = {
  id: string;
  name: string;
  crestUrl: string;
  formation: string | null;
  leagueId: string;
  leagueName: string;
  leagueLogo: string;
  confederation: Confederation | null;
  averageOverallRating: number | null;
  averageDefenseRating: number | null;
  averageMidfieldRating: number | null;
  averageAttackRating: number | null;
};
