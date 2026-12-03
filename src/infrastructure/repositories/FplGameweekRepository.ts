import { FplGameweek } from '../../domain/entities/FplGameweek';
import { FplGameweekRepository as FplGameweekRepositoryContract } from '../../domain/repositories/FplGameweekRepository';
import { fetchJson } from '../http/fetchJson';
import { FplGameweekResponse } from '../fpl/FplPlayer';
import { mapFplGameweek } from '../fpl/FplGameweekMapper';

export class FplGameweekRepository implements FplGameweekRepositoryContract {
  constructor(private readonly apiBaseUrl: string | undefined) {}

  async getUpcomingGameweek(): Promise<FplGameweek> {
    if (!this.apiBaseUrl) {
      throw new Error('Set VITE_API_BASE_URL to the local API server address.');
    }

    const url = new URL('/api/fpl/gameweek', this.apiBaseUrl);
    const payload = await fetchJson(url);
    if (!isFplGameweekResponse(payload)) {
      throw new Error('The Fantasy Premier League data source returned invalid Gameweek data.');
    }

    return mapFplGameweek(payload);
  }
}

function isFplGameweekResponse(value: unknown): value is FplGameweekResponse {
  return typeof value === 'object'
    && value !== null
    && 'event' in value
    && typeof value.event === 'object'
    && value.event !== null
    && 'id' in value.event
    && typeof value.event.id === 'number'
    && 'name' in value.event
    && typeof value.event.name === 'string'
    && 'deadline_time' in value.event
    && typeof value.event.deadline_time === 'string'
    && 'elements' in value
    && Array.isArray(value.elements)
    && 'teams' in value
    && Array.isArray(value.teams)
    && 'element_types' in value
    && Array.isArray(value.element_types)
    && 'events' in value
    && Array.isArray(value.events)
    && 'fixtures' in value
    && Array.isArray(value.fixtures);
}
