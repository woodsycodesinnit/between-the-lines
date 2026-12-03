import { describe, expect, it } from 'vitest';
import { InMemoryFplForecastHistoryRepository } from '../../server/accuracy/InMemoryFplForecastHistoryRepository';

describe('in-memory FPL forecast history repository', () => {
  it('keeps the first forecast per Gameweek and records final actuals once', async () => {
    const repository = new InMemoryFplForecastHistoryRepository();
    const snapshot = {
      gameweekNumber: 14,
      capturedAt: '2026-12-01T10:00:00.000Z',
      forecasts: [{ playerId: '42', xBTLpPoints: 5 }],
    };

    await expect(repository.saveSnapshot(snapshot)).resolves.toBe(true);
    await expect(repository.saveSnapshot({
      ...snapshot,
      forecasts: [{ playerId: '42', xBTLpPoints: 99 }],
    })).resolves.toBe(false);
    await repository.saveActuals(14, [{ playerId: '42', points: 8 }], '2026-12-08T10:00:00.000Z');
    await repository.saveActuals(14, [{ playerId: '42', points: 1 }], '2026-12-09T10:00:00.000Z');

    await expect(repository.getSnapshots()).resolves.toMatchObject([{
      forecasts: [{ playerId: '42', xBTLpPoints: 5 }],
      actuals: [{ playerId: '42', points: 8 }],
      finalizedAt: '2026-12-08T10:00:00.000Z',
    }]);
  });
});
