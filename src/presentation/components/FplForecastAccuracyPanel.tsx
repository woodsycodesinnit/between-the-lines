import { useEffect, useState } from 'react';
import {
  ForecastAccuracyMetrics,
  FplForecastAccuracyReport,
  ForecastCaptureStatus,
} from '../../domain/entities/FplForecastAccuracy';
import { FplGameweekRecommendations } from '../../domain/entities/FplGameweek';
import { FplForecastAccuracyClient } from '../../domain/repositories/FplForecastAccuracyClient';

interface Props {
  client: FplForecastAccuracyClient;
  recommendations: FplGameweekRecommendations;
}

export function FplForecastAccuracyPanel({ client, recommendations }: Props) {
  const [report, setReport] = useState<FplForecastAccuracyReport>();
  const [captureStatus, setCaptureStatus] = useState<ForecastCaptureStatus>();
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setError(undefined);

    client.captureForecast({
      gameweekNumber: recommendations.gameweek.number,
      forecasts: recommendations.recommendations.map((recommendation) => ({
        playerId: recommendation.candidate.player.id,
        xBTLpPoints: recommendation.projectedPoints,
        officialExpectedPoints: recommendation.candidate.officialExpectedPoints,
      })),
    })
      .then((status) => {
        if (active) {
          setCaptureStatus(status);
        }
        return client.getReport();
      })
      .then((nextReport) => {
        if (active) {
          setReport(nextReport);
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error
            ? cause.message
            : 'Could not load xBTLp accuracy history.');
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [client, recommendations]);

  return (
    <section className="accuracy-section" aria-labelledby="accuracy-heading">
      <div className="accuracy-heading">
        <div>
          <p className="eyebrow">MODEL CHECK</p>
          <h2 id="accuracy-heading">Season accuracy</h2>
          <p className="picker-subtitle">
            xBTLp and FPL xPts are compared with actual points for every player forecast captured before a Gameweek deadline.
          </p>
        </div>
      </div>

      {captureStatus && (
        <p className="accuracy-capture-status" role="status">
          {captureStatusMessage(captureStatus, recommendations.gameweek.number)}
        </p>
      )}
      {error && <p className="accuracy-error" role="alert">{error}</p>}
      {isLoading && !report && <p className="accuracy-muted">Loading season accuracy…</p>}

      {report && (
        <>
          <div className="accuracy-summary">
            <AccuracyCard label="xBTLp MAE" metrics={report.season.xBTLp} />
            <AccuracyCard label="FPL xPts MAE" metrics={report.season.official} />
            <AccuracyCard
              label="xBTLp bias"
              metrics={report.season.xBTLp}
              showBias
            />
            <div className="accuracy-card">
              <span>Tracked</span>
              <strong>{report.season.finalizedGameweeks}/{report.season.trackedGameweeks} GWs</strong>
              <small>finalized</small>
            </div>
          </div>
          <p className="accuracy-method-note">
            MAE is average absolute error; lower is better. Bias is xBTLp minus actual points, so positive values mean overprediction.
            History is held in memory and resets when the API restarts.
          </p>

          {report.gameweeks.length > 0 ? (
            <div className="accuracy-table-wrap">
              <table className="accuracy-table">
                <thead>
                  <tr>
                    <th scope="col">GW</th>
                    <th scope="col">Players</th>
                    <th scope="col">xBTLp MAE</th>
                    <th scope="col">FPL xPts MAE</th>
                    <th scope="col">xBTLp bias</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {[...report.gameweeks].reverse().map((gameweek) => (
                    <tr key={gameweek.gameweekNumber}>
                      <th scope="row">GW{gameweek.gameweekNumber}</th>
                      <td>{gameweek.xBTLp?.sampleSize ?? gameweek.forecastCount}</td>
                      <td>{formatMetric(gameweek.xBTLp?.meanAbsoluteError)}</td>
                      <td>{formatMetric(gameweek.official?.meanAbsoluteError)}</td>
                      <td>{formatBias(gameweek.xBTLp?.meanSignedError)}</td>
                      <td>{gameweek.finalizedAt ? 'Final' : 'Awaiting results'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="accuracy-muted">
              The first forecast has not been captured yet. Load the picker before a Gameweek deadline to begin tracking.
            </p>
          )}
        </>
      )}
    </section>
  );
}

function AccuracyCard({
  label,
  metrics,
  showBias = false,
}: {
  label: string;
  metrics?: ForecastAccuracyMetrics;
  showBias?: boolean;
}) {
  return (
    <div className="accuracy-card">
      <span>{label}</span>
      <strong>
        {showBias
          ? formatBias(metrics?.meanSignedError)
          : formatMetric(metrics?.meanAbsoluteError)}
      </strong>
      <small>{metrics ? `${metrics.sampleSize} player-GWs` : 'No finalized results'}</small>
    </div>
  );
}

function captureStatusMessage(status: ForecastCaptureStatus, gameweekNumber: number): string {
  if (status === 'captured') {
    return `Forecast snapshot saved for GW${gameweekNumber}.`;
  }
  if (status === 'already-captured') {
    return `GW${gameweekNumber} forecast is locked from its first capture.`;
  }
  return `GW${gameweekNumber} had no saved forecast before its deadline and will not be included.`;
}

function formatMetric(value: number | undefined): string {
  return value === undefined ? '—' : `${value.toFixed(2)} pts`;
}

function formatBias(value: number | undefined): string {
  if (value === undefined) {
    return '—';
  }
  return `${value > 0 ? '+' : ''}${value.toFixed(2)} pts`;
}
