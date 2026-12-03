import { describe, expect, it, vi } from 'vitest';
import { PublicFplActualPointsProvider } from '../../server/accuracy/PublicFplActualPointsProvider';

describe('public FPL actual points provider', () => {
  it('loads live points only after FPL marks the Gameweek finished', async () => {
    let finished = false;
    let currentTime = new Date('2026-10-10T12:00:00.000Z');
    const fetcher = vi.fn(async (url: string | URL) => {
      if (String(url).includes('bootstrap-static')) {
        return new Response(JSON.stringify({
          events: [{
            id: 8,
            name: 'Gameweek 8',
            deadline_time: '2026-10-01T11:00:00.000Z',
            finished,
            is_next: false,
          }],
        }), { status: 200 });
      }
      return new Response(JSON.stringify({
        elements: [{ id: 42, stats: { total_points: 9 } }],
      }), { status: 200 });
    });
    const provider = new PublicFplActualPointsProvider(
      fetcher,
      () => currentTime,
    );

    await expect(provider.getFinalizedActuals(8)).resolves.toBeUndefined();
    expect(fetcher).toHaveBeenCalledTimes(1);

    finished = true;
    currentTime = new Date('2026-10-10T12:06:00.000Z');
    await expect(provider.getFinalizedActuals(8)).resolves.toEqual({
      actuals: [{ playerId: '42', points: 9 }],
      finalizedAt: '2026-10-10T12:06:00.000Z',
    });
    expect(fetcher).toHaveBeenCalledTimes(3);
  });
});
