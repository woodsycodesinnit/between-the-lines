import { describe, expect, it } from 'vitest';
import { FplGameweekForecastSnapshot } from '../../src/domain/entities/FplForecastAccuracy';
import { calculateForecastAccuracy } from '../../src/domain/services/FplForecastAccuracyCalculator';

describe('forecast accuracy calculator', () => {
  it('compares saved forecasts with actuals and weights season metrics by player-gameweek', () => {
    const snapshots: FplGameweekForecastSnapshot[] = [
      {
        gameweekNumber: 1,
        capturedAt: '2026-08-01T10:00:00.000Z',
        forecasts: [
          { playerId: 'a', xBTLpPoints: 5, officialExpectedPoints: 7 },
          { playerId: 'b', xBTLpPoints: 8 },
        ],
        actuals: [
          { playerId: 'a', points: 8 },
          { playerId: 'b', points: 10 },
        ],
        finalizedAt: '2026-08-10T10:00:00.000Z',
      },
      {
        gameweekNumber: 2,
        capturedAt: '2026-08-10T10:00:00.000Z',
        forecasts: [{ playerId: 'a', xBTLpPoints: 15, officialExpectedPoints: 15 }],
        actuals: [{ playerId: 'a', points: 5 }],
        finalizedAt: '2026-08-19T10:00:00.000Z',
      },
      {
        gameweekNumber: 3,
        capturedAt: '2026-08-19T10:00:00.000Z',
        forecasts: [{ playerId: 'a', xBTLpPoints: 6, officialExpectedPoints: 6 }],
      },
    ];

    const report = calculateForecastAccuracy(snapshots);

    expect(report.gameweeks.map((gameweek) => gameweek.gameweekNumber)).toEqual([1, 2, 3]);
    expect(report.gameweeks[0].xBTLp).toEqual({
      sampleSize: 2,
      meanAbsoluteError: 2.5,
      meanSignedError: -2.5,
    });
    expect(report.gameweeks[0].official).toEqual({
      sampleSize: 1,
      meanAbsoluteError: 1,
      meanSignedError: -1,
    });
    expect(report.gameweeks[2].xBTLp).toBeUndefined();
    expect(report.season).toMatchObject({
      trackedGameweeks: 3,
      finalizedGameweeks: 2,
      xBTLp: {
        sampleSize: 3,
        meanAbsoluteError: 5,
        meanSignedError: 1.67,
      },
      official: {
        sampleSize: 2,
        meanAbsoluteError: 5.5,
        meanSignedError: 4.5,
      },
    });
  });
});
