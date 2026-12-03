import { FplPlayerActual } from '../../src/domain/entities/FplForecastAccuracy';
import { FplEvent } from '../../src/infrastructure/fpl/FplPlayer';

export interface FplGameweekActualsProvider {
  getGameweekStatus(gameweekNumber: number): Promise<FplEvent | undefined>;
  getFinalizedActuals(gameweekNumber: number): Promise<{
    actuals: readonly FplPlayerActual[];
    finalizedAt: string;
  } | undefined>;
}

interface CachedBootstrap {
  expiresAt: number;
  events: readonly FplEvent[];
}

export class PublicFplActualPointsProvider implements FplGameweekActualsProvider {
  private cachedBootstrap?: CachedBootstrap;

  constructor(
    private readonly fetcher: (url: string | URL) => Promise<Response> = fetch,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async getGameweekStatus(gameweekNumber: number): Promise<FplEvent | undefined> {
    const events = await this.getEvents();
    return events.find((event) => event.id === gameweekNumber);
  }

  async getFinalizedActuals(gameweekNumber: number): Promise<{
    actuals: readonly FplPlayerActual[];
    finalizedAt: string;
  } | undefined> {
    const event = await this.getGameweekStatus(gameweekNumber);
    if (!event?.finished) {
      return undefined;
    }

    const response = await this.fetcher(
      `https://fantasy.premierleague.com/api/event/${gameweekNumber}/live/`,
    );
    if (!response.ok) {
      throw new Error(`Could not load finalized Gameweek ${gameweekNumber} points from FPL.`);
    }
    const payload: unknown = await response.json();
    if (!isLiveEventPayload(payload)) {
      throw new Error(`FPL returned invalid finalized points for Gameweek ${gameweekNumber}.`);
    }

    return {
      actuals: payload.elements.map((element) => ({
        playerId: String(element.id),
        points: element.stats.total_points,
      })),
      finalizedAt: this.now().toISOString(),
    };
  }

  private async getEvents(): Promise<readonly FplEvent[]> {
    if (this.cachedBootstrap && this.cachedBootstrap.expiresAt > this.now().getTime()) {
      return this.cachedBootstrap.events;
    }

    const response = await this.fetcher(
      'https://fantasy.premierleague.com/api/bootstrap-static/',
    );
    if (!response.ok) {
      throw new Error('Could not load Gameweek status from FPL.');
    }
    const payload: unknown = await response.json();
    if (!isFplEventsPayload(payload)) {
      throw new Error('FPL returned invalid Gameweek status data.');
    }

    this.cachedBootstrap = {
      expiresAt: this.now().getTime() + 5 * 60 * 1000,
      events: payload.events,
    };
    return payload.events;
  }
}

function isFplEventsPayload(value: unknown): value is { events: FplEvent[] } {
  return isRecord(value)
    && Array.isArray(value.events)
    && value.events.every(isFplEvent);
}

function isFplEvent(value: unknown): value is FplEvent {
  return isRecord(value)
    && typeof value.id === 'number'
    && typeof value.name === 'string'
    && typeof value.deadline_time === 'string'
    && typeof value.finished === 'boolean'
    && typeof value.is_next === 'boolean';
}

function isLiveEventPayload(
  value: unknown,
): value is { elements: Array<{ id: number; stats: { total_points: number } }> } {
  return isRecord(value)
    && Array.isArray(value.elements)
    && value.elements.every((element) => (
      isRecord(element)
      && typeof element.id === 'number'
      && isRecord(element.stats)
      && typeof element.stats.total_points === 'number'
      && Number.isFinite(element.stats.total_points)
    ));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
