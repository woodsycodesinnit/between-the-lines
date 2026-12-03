import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { InMemoryFplForecastHistoryRepository } from '../../server/accuracy/InMemoryFplForecastHistoryRepository';
import { createForecastAccuracyRouter } from '../../server/accuracy/createForecastAccuracyRouter';
import { FplGameweekActualsProvider } from '../../server/accuracy/PublicFplActualPointsProvider';

describe('forecast accuracy routes', () => {
  let server: Server;
  let baseUrl: string;
  let finalizeGameweek: (finalized: boolean) => void;
  let advancePastDeadline: () => void;

  beforeEach(async () => {
    const app = express();
    let isFinalized = false;
    let currentTime = new Date('2026-08-01T10:00:00.000Z');
    finalizeGameweek = (finalized) => {
      isFinalized = finalized;
    };
    advancePastDeadline = () => {
      currentTime = new Date('2026-08-01T12:00:00.000Z');
    };
    const provider: FplGameweekActualsProvider = {
      async getGameweekStatus(gameweekNumber) {
        return {
          id: gameweekNumber,
          name: `Gameweek ${gameweekNumber}`,
          deadline_time: '2026-08-01T11:00:00.000Z',
          finished: isFinalized,
          is_next: true,
        };
      },
      async getFinalizedActuals() {
        return isFinalized
          ? {
            actuals: [{ playerId: 'player-1', points: 9 }],
            finalizedAt: '2026-08-10T10:00:00.000Z',
          }
          : undefined;
      },
    };
    app.use(express.json());
    app.use('/api/accuracy', createForecastAccuracyRouter(
      new InMemoryFplForecastHistoryRepository(),
      provider,
      () => currentTime,
    ));
    server = app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', resolve));
    const address = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
    });
  });

  it('captures forecasts once before the deadline and reconciles them after final scores', async () => {
    const body = JSON.stringify({
      gameweekNumber: 1,
      forecasts: [{ playerId: 'player-1', xBTLpPoints: 5, officialExpectedPoints: 6 }],
    });
    const captured = await fetch(`${baseUrl}/api/accuracy/forecasts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
    });
    expect(captured.status).toBe(201);
    expect(await captured.json()).toEqual({ status: 'captured' });

    const duplicate = await fetch(`${baseUrl}/api/accuracy/forecasts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gameweekNumber: 1,
        forecasts: [{ playerId: 'player-1', xBTLpPoints: 100 }],
      }),
    });
    expect(await duplicate.json()).toEqual({ status: 'already-captured' });

    const pendingReport = await fetch(`${baseUrl}/api/accuracy/history`);
    expect(await pendingReport.json()).toMatchObject({
      season: { trackedGameweeks: 1, finalizedGameweeks: 0 },
      gameweeks: [{ gameweekNumber: 1 }],
    });

    finalizeGameweek(true);
    const finalizedReport = await fetch(`${baseUrl}/api/accuracy/history`);
    expect(await finalizedReport.json()).toMatchObject({
      season: {
        trackedGameweeks: 1,
        finalizedGameweeks: 1,
        xBTLp: { sampleSize: 1, meanAbsoluteError: 4, meanSignedError: -4 },
        official: { sampleSize: 1, meanAbsoluteError: 3, meanSignedError: -3 },
      },
      gameweeks: [{
        gameweekNumber: 1,
        finalizedAt: '2026-08-10T10:00:00.000Z',
      }],
    });
  });

  it('does not capture a forecast after its deadline', async () => {
    finalizeGameweek(false);
    advancePastDeadline();
    const response = await fetch(`${baseUrl}/api/accuracy/forecasts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        gameweekNumber: 1,
        forecasts: [{ playerId: 'player-1', xBTLpPoints: 5 }],
      }),
    });

    expect(await response.json()).toEqual({ status: 'deadline-passed' });
  });
});
