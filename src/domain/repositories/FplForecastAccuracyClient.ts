import {
  FplForecastAccuracyReport,
  FplGameweekForecastInput,
  ForecastCaptureStatus,
} from '../entities/FplForecastAccuracy';

export interface FplForecastAccuracyClient {
  captureForecast(input: FplGameweekForecastInput): Promise<ForecastCaptureStatus>;
  getReport(): Promise<FplForecastAccuracyReport>;
}
