export interface FplPlayerForecast {
  playerId: string;
  xBTLpPoints: number;
  officialExpectedPoints?: number;
}

export interface FplGameweekForecastInput {
  gameweekNumber: number;
  forecasts: readonly FplPlayerForecast[];
}

export interface FplPlayerActual {
  playerId: string;
  points: number;
}

export interface FplGameweekForecastSnapshot extends FplGameweekForecastInput {
  capturedAt: string;
  actuals?: readonly FplPlayerActual[];
  finalizedAt?: string;
}

export interface ForecastAccuracyMetrics {
  sampleSize: number;
  meanAbsoluteError: number;
  meanSignedError: number;
}

export interface FplGameweekAccuracy {
  gameweekNumber: number;
  capturedAt: string;
  forecastCount: number;
  actualPlayerCount?: number;
  finalizedAt?: string;
  xBTLp?: ForecastAccuracyMetrics;
  official?: ForecastAccuracyMetrics;
}

export interface FplForecastAccuracyReport {
  gameweeks: readonly FplGameweekAccuracy[];
  season: {
    trackedGameweeks: number;
    finalizedGameweeks: number;
    xBTLp?: ForecastAccuracyMetrics;
    official?: ForecastAccuracyMetrics;
  };
}

export type ForecastCaptureStatus = 'captured' | 'already-captured' | 'deadline-passed';
