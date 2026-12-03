import {
  FplForecastAccuracyReport,
  FplGameweekForecastInput,
  ForecastCaptureStatus,
  ForecastAccuracyMetrics,
  FplGameweekAccuracy,
} from '../../domain/entities/FplForecastAccuracy';
import { FplForecastAccuracyClient } from '../../domain/repositories/FplForecastAccuracyClient';
import { fetchJson } from '../http/fetchJson';

export class ApiFplForecastAccuracyClient implements FplForecastAccuracyClient {
  constructor(private readonly apiBaseUrl: string | undefined) {}

  async captureForecast(input: FplGameweekForecastInput): Promise<ForecastCaptureStatus> {
    const payload = await fetchJson(
      this.getUrl('/api/accuracy/forecasts'),
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      },
    );
    if (!isRecord(payload) || !isForecastCaptureStatus(payload.status)) {
      throw new Error('The accuracy service returned an invalid capture response.');
    }
    return payload.status;
  }

  async getReport(): Promise<FplForecastAccuracyReport> {
    const payload = await fetchJson(this.getUrl('/api/accuracy/history'));
    if (!isAccuracyReport(payload)) {
      throw new Error('The accuracy service returned an invalid report.');
    }
    return payload;
  }

  private getUrl(path: string): URL {
    if (!this.apiBaseUrl) {
      throw new Error('Set VITE_API_BASE_URL to the local API server address.');
    }
    return new URL(path, this.apiBaseUrl);
  }
}

function isAccuracyReport(value: unknown): value is FplForecastAccuracyReport {
  return isRecord(value)
    && Array.isArray(value.gameweeks)
    && value.gameweeks.every(isGameweekAccuracy)
    && isRecord(value.season)
    && isCount(value.season.trackedGameweeks)
    && isCount(value.season.finalizedGameweeks)
    && isOptionalMetrics(value.season.xBTLp)
    && isOptionalMetrics(value.season.official);
}

function isGameweekAccuracy(value: unknown): value is FplGameweekAccuracy {
  return isRecord(value)
    && isCount(value.gameweekNumber)
    && typeof value.capturedAt === 'string'
    && isCount(value.forecastCount)
    && (value.actualPlayerCount === undefined || isCount(value.actualPlayerCount))
    && (value.finalizedAt === undefined || typeof value.finalizedAt === 'string')
    && isOptionalMetrics(value.xBTLp)
    && isOptionalMetrics(value.official);
}

function isOptionalMetrics(value: unknown): value is ForecastAccuracyMetrics | undefined {
  return value === undefined
    || (
      isRecord(value)
      && isCount(value.sampleSize)
      && isFiniteNumber(value.meanAbsoluteError)
      && isFiniteNumber(value.meanSignedError)
    );
}

function isForecastCaptureStatus(value: unknown): value is ForecastCaptureStatus {
  return value === 'captured' || value === 'already-captured' || value === 'deadline-passed';
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}
