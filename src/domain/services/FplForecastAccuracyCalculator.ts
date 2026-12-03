import {
  FplForecastAccuracyReport,
  FplGameweekAccuracy,
  FplGameweekForecastSnapshot,
  ForecastAccuracyMetrics,
} from '../entities/FplForecastAccuracy';

interface ErrorSample {
  forecast: number;
  actual: number;
}

export function calculateForecastAccuracy(
  snapshots: readonly FplGameweekForecastSnapshot[],
): FplForecastAccuracyReport {
  const seasonXBTLpSamples: ErrorSample[] = [];
  const seasonOfficialSamples: ErrorSample[] = [];
  const gameweeks = [...snapshots]
    .sort((left, right) => left.gameweekNumber - right.gameweekNumber)
    .map((snapshot): FplGameweekAccuracy => {
      const actualsByPlayerId = new Map(
        (snapshot.actuals ?? []).map((actual) => [actual.playerId, actual.points]),
      );
      const matchedForecasts = snapshot.forecasts.flatMap((forecast) => {
        const actual = actualsByPlayerId.get(forecast.playerId);
        return actual === undefined ? [] : [{ forecast, actual }];
      });
      const xBTLpSamples = matchedForecasts.map(({ forecast, actual }) => ({
        forecast: forecast.xBTLpPoints,
        actual,
      }));
      const officialSamples = matchedForecasts.flatMap(({ forecast, actual }) => (
        forecast.officialExpectedPoints === undefined
          ? []
          : [{ forecast: forecast.officialExpectedPoints, actual }]
      ));

      seasonXBTLpSamples.push(...xBTLpSamples);
      seasonOfficialSamples.push(...officialSamples);

      return {
        gameweekNumber: snapshot.gameweekNumber,
        capturedAt: snapshot.capturedAt,
        forecastCount: snapshot.forecasts.length,
        actualPlayerCount: snapshot.actuals?.length,
        finalizedAt: snapshot.finalizedAt,
        xBTLp: calculateMetrics(xBTLpSamples),
        official: calculateMetrics(officialSamples),
      };
    });

  return {
    gameweeks,
    season: {
      trackedGameweeks: snapshots.length,
      finalizedGameweeks: snapshots.filter((snapshot) => snapshot.actuals !== undefined).length,
      xBTLp: calculateMetrics(seasonXBTLpSamples),
      official: calculateMetrics(seasonOfficialSamples),
    },
  };
}

function calculateMetrics(samples: readonly ErrorSample[]): ForecastAccuracyMetrics | undefined {
  if (samples.length === 0) {
    return undefined;
  }
  const errors = samples.map(({ forecast, actual }) => forecast - actual);
  return {
    sampleSize: samples.length,
    meanAbsoluteError: roundToTwoDecimals(
      errors.reduce((total, error) => total + Math.abs(error), 0) / errors.length,
    ),
    meanSignedError: roundToTwoDecimals(
      errors.reduce((total, error) => total + error, 0) / errors.length,
    ),
  };
}

function roundToTwoDecimals(value: number): number {
  return Math.round(value * 100) / 100;
}
