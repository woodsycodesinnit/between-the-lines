import {
  FplGameweekForecastSnapshot,
  FplPlayerActual,
} from '../../src/domain/entities/FplForecastAccuracy';
import { FplForecastHistoryRepository } from '../../src/domain/repositories/FplForecastHistoryRepository';

export class InMemoryFplForecastHistoryRepository implements FplForecastHistoryRepository {
  private readonly snapshots = new Map<number, FplGameweekForecastSnapshot>();

  async saveSnapshot(snapshot: FplGameweekForecastSnapshot): Promise<boolean> {
    if (this.snapshots.has(snapshot.gameweekNumber)) {
      return false;
    }
    this.snapshots.set(snapshot.gameweekNumber, cloneSnapshot(snapshot));
    return true;
  }

  async getSnapshots(): Promise<readonly FplGameweekForecastSnapshot[]> {
    return [...this.snapshots.values()].map(cloneSnapshot);
  }

  async saveActuals(
    gameweekNumber: number,
    actuals: readonly FplPlayerActual[],
    finalizedAt: string,
  ): Promise<void> {
    const snapshot = this.snapshots.get(gameweekNumber);
    if (!snapshot || snapshot.actuals !== undefined) {
      return;
    }
    this.snapshots.set(gameweekNumber, {
      ...snapshot,
      actuals: actuals.map((actual) => ({ ...actual })),
      finalizedAt,
    });
  }
}

function cloneSnapshot(snapshot: FplGameweekForecastSnapshot): FplGameweekForecastSnapshot {
  return {
    ...snapshot,
    forecasts: snapshot.forecasts.map((forecast) => ({ ...forecast })),
    actuals: snapshot.actuals?.map((actual) => ({ ...actual })),
  };
}
