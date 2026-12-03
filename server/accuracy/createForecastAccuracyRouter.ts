import { Router } from 'express';
import {
  FplForecastAccuracyReport,
  FplGameweekForecastInput,
  FplGameweekForecastSnapshot,
  FplPlayerForecast,
  FplPlayerActual,
  ForecastCaptureStatus,
} from '../../src/domain/entities/FplForecastAccuracy';
import { FplForecastHistoryRepository } from '../../src/domain/repositories/FplForecastHistoryRepository';
import { calculateForecastAccuracy } from '../../src/domain/services/FplForecastAccuracyCalculator';
import { FplGameweekActualsProvider } from './PublicFplActualPointsProvider';

export function createForecastAccuracyRouter(
  repository: FplForecastHistoryRepository,
  actualsProvider: FplGameweekActualsProvider,
  now: () => Date = () => new Date(),
): Router {
  const router = Router();

  router.post('/forecasts', async (request, response) => {
    const input = readForecastInput(request.body);
    if (!input) {
      response.status(400).json({ message: 'Provide a valid Gameweek and player forecast list.' });
      return;
    }

    const existing = (await repository.getSnapshots())
      .some((snapshot) => snapshot.gameweekNumber === input.gameweekNumber);
    if (existing) {
      response.json({ status: 'already-captured' satisfies ForecastCaptureStatus });
      return;
    }

    let event;
    try {
      event = await actualsProvider.getGameweekStatus(input.gameweekNumber);
    } catch (cause: unknown) {
      response.status(502).json({ message: errorMessage(cause, 'Could not verify the Gameweek deadline.') });
      return;
    }

    const deadline = event ? Date.parse(event.deadline_time) : Number.NaN;
    if (!event || event.finished || !Number.isFinite(deadline) || deadline <= now().getTime()) {
      response.json({ status: 'deadline-passed' satisfies ForecastCaptureStatus });
      return;
    }

    const snapshot: FplGameweekForecastSnapshot = {
      ...input,
      capturedAt: now().toISOString(),
    };
    const saved = await repository.saveSnapshot(snapshot);
    response.status(saved ? 201 : 200).json({
      status: saved ? 'captured' : 'already-captured',
    } satisfies { status: ForecastCaptureStatus });
  });

  router.get('/history', async (_request, response) => {
    const snapshots = await repository.getSnapshots();
    try {
      for (const snapshot of snapshots) {
        if (snapshot.actuals !== undefined) {
          continue;
        }
        const finalized = await actualsProvider.getFinalizedActuals(snapshot.gameweekNumber);
        if (finalized) {
          await repository.saveActuals(
            snapshot.gameweekNumber,
            finalized.actuals,
            finalized.finalizedAt,
          );
        }
      }
    } catch (cause: unknown) {
      response.status(502).json({ message: errorMessage(cause, 'Could not load finalized Gameweek points.') });
      return;
    }

    const report: FplForecastAccuracyReport = calculateForecastAccuracy(
      await repository.getSnapshots(),
    );
    response.json(report);
  });

  return router;
}

function readForecastInput(value: unknown): FplGameweekForecastInput | undefined {
  if (
    !isRecord(value)
    || !Number.isInteger(value.gameweekNumber)
    || typeof value.gameweekNumber !== 'number'
    || value.gameweekNumber < 1
    || value.gameweekNumber > 100
    || !Array.isArray(value.forecasts)
    || value.forecasts.length === 0
    || value.forecasts.length > 1000
  ) {
    return undefined;
  }

  const forecasts: FplPlayerForecast[] = [];
  const playerIds = new Set<string>();
  for (const candidate of value.forecasts) {
    if (
      !isRecord(candidate)
      || typeof candidate.playerId !== 'string'
      || candidate.playerId.length === 0
      || candidate.playerId.length > 32
      || playerIds.has(candidate.playerId)
      || !isValidPoints(candidate.xBTLpPoints)
      || (
        candidate.officialExpectedPoints !== undefined
        && !isValidPoints(candidate.officialExpectedPoints)
      )
    ) {
      return undefined;
    }
    playerIds.add(candidate.playerId);
    forecasts.push({
      playerId: candidate.playerId,
      xBTLpPoints: candidate.xBTLpPoints,
      officialExpectedPoints: candidate.officialExpectedPoints,
    });
  }

  return { gameweekNumber: value.gameweekNumber, forecasts };
}

function isValidPoints(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 1000;
}

function errorMessage(cause: unknown, fallback: string): string {
  return cause instanceof Error ? cause.message : fallback;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
