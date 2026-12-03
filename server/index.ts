import 'dotenv/config';
import express from 'express';
import { InMemoryDiscussionRepository } from './discussions/InMemoryDiscussionRepository';
import { createDiscussionRouter } from './discussions/createDiscussionRouter';
import { InMemoryDummyIdentityProvider } from './identity/InMemoryDummyIdentityProvider';
import { createIdentityRouter } from './identity/createIdentityRouter';
import { createForecastAccuracyRouter } from './accuracy/createForecastAccuracyRouter';
import { InMemoryFplForecastHistoryRepository } from './accuracy/InMemoryFplForecastHistoryRepository';
import { PublicFplActualPointsProvider } from './accuracy/PublicFplActualPointsProvider';

interface FplEvent {
  id: number;
  name: string;
  deadline_time: string;
  finished: boolean;
  is_next: boolean;
}

interface FplBootstrapPayload {
  elements: unknown[];
  teams: unknown[];
  element_types: unknown[];
  events: FplEvent[];
}

const app = express();
const port = Number(process.env.API_PORT || 3001);
const allowedOrigins = new Set(
  (process.env.API_ALLOWED_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim()),
);
const cache = new Map<string, { expiresAt: number; payload: unknown }>();
const cacheDurationMs = 60 * 60 * 1000;
const discussionRepository = new InMemoryDiscussionRepository();
const identityProvider = new InMemoryDummyIdentityProvider();
const forecastHistoryRepository = new InMemoryFplForecastHistoryRepository();
const actualPointsProvider = new PublicFplActualPointsProvider(fetchFpl);

app.use((request, response, next) => {
  const origin = request.get('origin');
  if (origin && !allowedOrigins.has(origin)) {
    response.status(403).json({ message: 'This web origin is not allowed.' });
    return;
  }
  if (origin) {
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Vary', 'Origin');
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
  if (request.method === 'OPTIONS') {
    response.sendStatus(204);
    return;
  }
  next();
});

app.use(express.json({ limit: '128kb' }));
app.use('/api/auth', createIdentityRouter(identityProvider));
app.use('/api/discussions', createDiscussionRouter(discussionRepository, identityProvider));
app.use('/api/accuracy', createForecastAccuracyRouter(forecastHistoryRepository, actualPointsProvider));

app.get('/health', (_request, response) => {
  response.json({ status: 'ok' });
});

app.get('/api/fpl/bootstrap-static', async (_request, response) => {
  const cached = getCached('fpl:bootstrap-static');
  if (cached) {
    response.json(cached);
    return;
  }

  try {
    const providerResponse = await fetchFpl('https://fantasy.premierleague.com/api/bootstrap-static/');
    const payload: unknown = await providerResponse.json();
    if (!providerResponse.ok || !isFplBootstrapPayload(payload)) {
      response.status(502).json({ message: 'Could not load current Fantasy Premier League data.' });
      return;
    }

    cachePayload('fpl:bootstrap-static', payload);
    response.json(payload);
  } catch {
    response.status(502).json({ message: 'Could not reach the Fantasy Premier League data source.' });
  }
});

app.get('/api/fpl/gameweek', async (_request, response) => {
  const cached = getCached('fpl:gameweek:current');
  if (cached) {
    response.json(cached);
    return;
  }

  try {
    const bootstrapResponse = await fetchFpl('https://fantasy.premierleague.com/api/bootstrap-static/');
    const bootstrapPayload: unknown = await bootstrapResponse.json();
    if (!bootstrapResponse.ok || !isFplBootstrapPayload(bootstrapPayload)) {
      response.status(502).json({ message: 'Could not load current Fantasy Premier League data.' });
      return;
    }

    const upcomingEvent = findUpcomingEvent(bootstrapPayload.events);
    if (!upcomingEvent) {
      response.status(503).json({ message: 'Fantasy Premier League has not published an upcoming Gameweek.' });
      return;
    }

    const fixturesUrl = new URL('https://fantasy.premierleague.com/api/fixtures/');
    fixturesUrl.searchParams.set('event', String(upcomingEvent.id));
    const fixturesResponse = await fetchFpl(fixturesUrl);
    const fixturesPayload: unknown = await fixturesResponse.json();
    if (!fixturesResponse.ok || !Array.isArray(fixturesPayload)) {
      response.status(502).json({ message: 'Could not load the upcoming Gameweek fixtures.' });
      return;
    }

    const payload = {
      ...bootstrapPayload,
      event: {
        id: upcomingEvent.id,
        name: upcomingEvent.name,
        deadline_time: upcomingEvent.deadline_time,
      },
      fixtures: fixturesPayload,
    };
    cachePayload('fpl:gameweek:current', payload);
    response.json(payload);
  } catch {
    response.status(502).json({ message: 'Could not reach the Fantasy Premier League data source.' });
  }
});

app.listen(port, '0.0.0.0', () => {
  console.log(`FPL recommendation API listening on port ${port}.`);
});

function fetchFpl(url: string | URL): Promise<Response> {
  return fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'BetweenTheLines/1.0' },
  });
}

function findUpcomingEvent(events: readonly FplEvent[]): FplEvent | undefined {
  const nextUnfinishedEvent = events
    .filter((event) => !event.finished && Date.parse(event.deadline_time) > Date.now())
    .sort((left, right) => Date.parse(left.deadline_time) - Date.parse(right.deadline_time))[0];

  return nextUnfinishedEvent ?? events.find((event) => event.is_next && !event.finished);
}

function getCached(key: string): unknown | undefined {
  const cached = cache.get(key);
  if (!cached || cached.expiresAt <= Date.now()) {
    return undefined;
  }
  return cached.payload;
}

function cachePayload(key: string, payload: unknown): void {
  cache.set(key, { expiresAt: Date.now() + cacheDurationMs, payload });
}

function isFplBootstrapPayload(payload: unknown): payload is FplBootstrapPayload {
  return typeof payload === 'object'
    && payload !== null
    && 'elements' in payload
    && Array.isArray(payload.elements)
    && 'teams' in payload
    && Array.isArray(payload.teams)
    && 'element_types' in payload
    && Array.isArray(payload.element_types)
    && 'events' in payload
    && Array.isArray(payload.events)
    && payload.events.every(isFplEvent);
}

function isFplEvent(value: unknown): value is FplEvent {
  return typeof value === 'object'
    && value !== null
    && 'id' in value
    && typeof value.id === 'number'
    && 'name' in value
    && typeof value.name === 'string'
    && 'deadline_time' in value
    && typeof value.deadline_time === 'string'
    && 'finished' in value
    && typeof value.finished === 'boolean'
    && 'is_next' in value
    && typeof value.is_next === 'boolean';
}
