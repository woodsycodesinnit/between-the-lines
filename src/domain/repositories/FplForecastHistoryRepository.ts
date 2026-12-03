import {
  FplGameweekForecastSnapshot,
  FplPlayerActual,
} from '../entities/FplForecastAccuracy';

export interface FplForecastHistoryRepository {
  saveSnapshot(snapshot: FplGameweekForecastSnapshot): Promise<boolean>;
  getSnapshots(): Promise<readonly FplGameweekForecastSnapshot[]>;
  saveActuals(
    gameweekNumber: number,
    actuals: readonly FplPlayerActual[],
    finalizedAt: string,
  ): Promise<void>;
}
