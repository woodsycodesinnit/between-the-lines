import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AppDependencies } from '../../composition/AppDependencies';
import { FplGameweekRecommendations } from '../../domain/entities/FplGameweek';
import { DiscussionBoard } from '../components/DiscussionBoard';
import { FplManagerPicker } from '../components/FplManagerPicker';
import { FplForecastAccuracyPanel } from '../components/FplForecastAccuracyPanel';

interface Props {
  dependencies: AppDependencies;
}

export function GameweekRecommendationsScreen({ dependencies }: Props) {
  const [data, setData] = useState<FplGameweekRecommendations>();
  const [retryCount, setRetryCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string>();

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setErrorMessage(undefined);

    dependencies.getGameweekRecommendations.execute()
      .then((result) => {
        if (isMounted) {
          setData(result);
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setErrorMessage(error instanceof Error
            ? error.message
            : 'Gameweek recommendations could not be loaded.');
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [dependencies, retryCount]);

  return (
    <div className="app-shell">
      <header className="site-header">
        <Link className="brand" to="/gameweek" aria-label="Between the Lines home">
          <span className="brand-mark">B</span>
          <span className="brand-name">BETWEEN THE LINES</span>
        </Link>
        <nav className="header-tools" aria-label="Page links">
          <a className="header-discussion-link" href="#discussion">DISCUSSION</a>
          <span className="workspace-label">FPL TEAM PICKER</span>
        </nav>
      </header>

      <main className="page-content recommendations-page">
        <section className="gameweek-hero">
          <div className="gameweek-heading">
            <p className="eyebrow">FANTASY TEAM MANAGER</p>
            <h1>Pick your next Gameweek</h1>
            <p className="page-subtitle">
              Tinker with your 15-player squad. Our top positional picks stand out, with
              xBTLp and FPL xPts side by side.
            </p>
          </div>
          {data && (
            <div className="deadline-card">
              <span className="deadline-label">{data.gameweek.name}</span>
              <strong>GW{data.gameweek.number}</strong>
              <span>Deadline · {formatDeadline(data.gameweek.deadline)}</span>
            </div>
          )}
        </section>

        <details className="model-explanation">
          <summary>How xBTLp works</summary>
          <p>
            xBTLp blends season points per game with recent form, then combines that signal with
            expected goals and assists, clean-sheet rates, estimated minutes and availability.
            Fixture difficulty and home advantage adjust each upcoming fixture; double gameweeks
            are scored fixture by fixture.
          </p>
          <p className="model-caveat">
            FPL xPts is shown as an independent benchmark, never as an input to xBTLp.
            Its score is a heuristic, not a guarantee; confidence reflects starts and availability,
            not certainty of returns.
          </p>
        </details>

        {isLoading && !data && (
          <div className="state-panel" role="status">Loading the next Gameweek…</div>
        )}
        {!isLoading && errorMessage && (
          <div className="state-panel error-panel" role="alert">
            <strong>Gameweek picker unavailable</strong>
            <span>{errorMessage}</span>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setRetryCount((value) => value + 1)}
            >
              Try again
            </button>
          </div>
        )}
        {!isLoading && !errorMessage && data && data.recommendations.length === 0 && (
          <div className="state-panel">
            No available players with upcoming fixtures could be scored right now.
          </div>
        )}

        {data && !errorMessage && <FplManagerPicker data={data} />}
        {data && !errorMessage && data.recommendations.length > 0 && (
          <FplForecastAccuracyPanel
            client={dependencies.forecastAccuracyClient}
            recommendations={data}
          />
        )}
        <DiscussionBoard
          boardClient={dependencies.discussionBoardClient}
          identityProvider={dependencies.identityProvider}
        />
      </main>
    </div>
  );
}

function formatDeadline(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return 'Not published';
  }

  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  }).format(date);
}
