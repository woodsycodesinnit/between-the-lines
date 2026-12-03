import { FplGameweek } from '../entities/FplGameweek';

export interface FplGameweekRepository {
  getUpcomingGameweek(): Promise<FplGameweek>;
}
