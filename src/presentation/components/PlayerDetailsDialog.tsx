import { useEffect, useRef } from 'react';
import { FplRecommendation, FplRecommendationCandidate } from '../../domain/entities/FplGameweek';
import { ClubShirtIcon } from './ClubShirtIcon';

interface Props {
  candidate?: FplRecommendationCandidate;
  recommendation?: FplRecommendation;
  onClose: () => void;
}

export function PlayerDetailsDialog({ candidate, recommendation, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (candidate && !dialog.open) {
      dialog.showModal();
    } else if (!candidate && dialog.open) {
      dialog.close();
    }
  }, [candidate]);

  const performance = candidate?.player.performance;
  const modelProjection = recommendation?.projectedPoints;
  const projectionGap = modelProjection !== undefined && candidate?.officialExpectedPoints !== undefined
    ? modelProjection - candidate.officialExpectedPoints
    : undefined;

  return (
    <dialog
      ref={dialogRef}
      className="player-details-dialog"
      aria-labelledby={candidate ? `player-details-title-${candidate.player.id}` : undefined}
      onClose={onClose}
      onCancel={(event) => {
        event.preventDefault();
        event.currentTarget.close();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.currentTarget.close();
        }
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          event.currentTarget.close();
        }
      }}
    >
      {candidate && (
        <>
          <header className="player-details-header">
            <ClubShirtIcon
              className="player-details-shirt"
              teamShortName={candidate.teamShortName}
              teamName={candidate.player.team}
            />
            <div className="player-details-identity">
              <p className="eyebrow">{candidate.player.position} · {candidate.teamShortName}</p>
              <h2 id={`player-details-title-${candidate.player.id}`}>{candidate.player.fullName}</h2>
              <p>{availabilityLabel(candidate)} · £{candidate.price.toFixed(1)}m</p>
            </div>
            <button
              type="button"
              className="player-details-close"
              aria-label="Close player details"
              autoFocus
              onClick={() => dialogRef.current?.close()}
            >
              ×
            </button>
          </header>

          <section className="player-projection-summary" aria-label="Gameweek projections">
            <div>
              <span>xBTLp projection</span>
              <strong>{modelProjection === undefined ? '—' : `${modelProjection.toFixed(1)} pts`}</strong>
            </div>
            <div>
              <span>FPL xPts</span>
              <strong>
                {candidate.officialExpectedPoints === undefined
                  ? '—'
                  : `${candidate.officialExpectedPoints.toFixed(1)} pts`}
              </strong>
            </div>
            <div>
              <span>xBTLp gap</span>
              <strong>{formatGap(projectionGap)}</strong>
            </div>
            <div>
              <span>Confidence</span>
              <strong>{recommendation?.confidence ?? '—'}</strong>
            </div>
          </section>

          <section className="player-details-section" aria-labelledby="player-season-stats-heading">
            <h3 id="player-season-stats-heading">Season stats &amp; form</h3>
            <dl className="player-stat-grid">
              <Stat label="Form" value={formatNumber(performance?.form)} />
              <Stat label="Points per game" value={formatNumber(performance?.pointsPerGame)} />
              <Stat label="Starts" value={formatCount(candidate.starts)} />
              <Stat label="Finished GWs" value={formatCount(candidate.completedGameweeks)} />
              <Stat label="Minutes" value={formatCount(performance?.minutes)} />
              <Stat label="Goals" value={formatCount(performance?.goals)} />
              <Stat label="Assists" value={formatCount(performance?.assists)} />
              <Stat label="Clean sheets" value={formatCount(performance?.cleanSheets)} />
              <Stat label="xG / 90" value={formatNumber(performance?.expectedGoalsPer90)} />
              <Stat label="xA / 90" value={formatNumber(performance?.expectedAssistsPer90)} />
              <Stat label="xGI / 90" value={formatNumber(performance?.expectedGoalInvolvementsPer90)} />
              <Stat label="xGC / 90" value={formatNumber(performance?.expectedGoalsConcededPer90)} />
              <Stat label="Defensive contributions / 90" value={formatNumber(performance?.defensiveContributionsPer90)} />
            </dl>
          </section>

          <section className="player-details-section" aria-labelledby="player-fixtures-heading">
            <h3 id="player-fixtures-heading">Upcoming fixtures</h3>
            {candidate.fixtures.length > 0 ? (
              <ul className="player-fixture-list">
                {candidate.fixtures.map((fixture, index) => (
                  <li key={`${fixture.opponent}-${fixture.kickoffTime}-${index}`}>
                    <strong>{fixture.opponent}</strong>
                    <span>{fixture.isHome ? 'Home' : 'Away'} · FDR {fixture.difficulty}/5</span>
                    <time dateTime={fixture.kickoffTime}>{formatKickoff(fixture.kickoffTime)}</time>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="player-details-muted">No upcoming fixture data is available.</p>
            )}
          </section>

          {recommendation && recommendation.reasons.length > 0 && (
            <section className="player-details-section" aria-labelledby="player-reasons-heading">
              <h3 id="player-reasons-heading">Why xBTLp recommends them</h3>
              <ul className="player-reasons-list">
                {recommendation.reasons.map((reason) => <li key={reason}>{reason}</li>)}
              </ul>
              <p className="player-details-muted">
                Estimated value: {recommendation.valuePerMillion.toFixed(2)} points per £m. Projections are guidance, not guarantees.
              </p>
            </section>
          )}
        </>
      )}
    </dialog>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function availabilityLabel(candidate: FplRecommendationCandidate): string {
  if (candidate.status !== 'a') {
    const labels: Record<string, string> = {
      d: 'Doubtful',
      i: 'Injured',
      n: 'Not in squad',
      s: 'Suspended',
      u: 'Unavailable',
    };
    return labels[candidate.status] ?? 'Availability unknown';
  }
  if (candidate.chanceOfPlaying !== undefined && candidate.chanceOfPlaying < 100) {
    return `${candidate.chanceOfPlaying}% chance of playing`;
  }
  return 'Available';
}

function formatNumber(value: number | undefined): string {
  return value === undefined ? '—' : value.toFixed(1);
}

function formatCount(value: number | undefined): string {
  return value === undefined ? '—' : Math.round(value).toLocaleString('en-GB');
}

function formatGap(value: number | undefined): string {
  if (value === undefined) {
    return '—';
  }
  return `${value > 0 ? '+' : ''}${value.toFixed(1)} pts`;
}

function formatKickoff(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Kickoff TBC';
  }
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Europe/London',
    timeZoneName: 'short',
  }).format(date);
}
