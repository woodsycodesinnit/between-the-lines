# Between the Lines

A mobile-friendly, independent Fantasy Premier League picker for upcoming Gameweeks.

## Run locally

Copy `.env.example` to `.env`, then run the API proxy and web app in separate terminals:

```sh
npm run api
npm run dev
```

No API key or FPL account is required. The local Express service fetches the public FPL bootstrap and upcoming-fixtures endpoints and caches the result for one hour.

## Recommendations

The app's xBTLp model ranks players using a transparent heuristic. It blends season points per game (55%) with recent form (45%), then combines that baseline (70% of the score) with expected goal/assist returns, clean-sheet likelihood, and defensive contributions (30%). Estimated minutes and availability adjust the player contribution; FPL fixture difficulty and a small home adjustment are applied fixture by fixture. Double Gameweeks add the estimates for each fixture.

The displayed confidence is based on the number of starts and availability information. It is not a probability that a player will score points. Each pick also compares xBTLp with FPL's `ep_next` (xPts) estimate, but the official figure is never an input to xBTLp. Both projections are guidance rather than guarantees.

## xBTLp season accuracy

Before each Gameweek deadline, the app saves the first forecast for every player xBTLp scores, alongside FPL xPts where available. Once FPL marks that Gameweek finished, the app retrieves actual player points and reports mean absolute error (lower is better) and signed bias for xBTLp and FPL xPts. Bias is forecast minus actual, so positive values indicate overprediction; sample sizes are shown for each metric.

Tracking starts with the first pre-deadline forecast captured; earlier Gameweeks cannot be backfilled because their xBTLp predictions were not saved. Forecast history uses an `FplForecastHistoryRepository` interface with an in-memory implementation for now. It is shared by visitors using the same API process and resets when that process restarts; a persistent repository can replace it later.

## Your team draft

Build a local 15-player squad with position quotas (2 goalkeepers, 5 defenders, 5 midfielders and 3 forwards) and a maximum of three players from one club. Budget enforcement is optional and off by default; set any limit in the draft controls if you want to use one. The draft is saved in this browser only and is not connected to an FPL account or submitted to the official game.

The pitch starts with a 4-4-2 and empty shirt-shaped slots while you build. Once enough players are selected, it automatically forms the highest-projected legal starting XI from your squad and places the other picks on the bench. Once all 15 squad places are filled, xBTLp highlights its highest-projected starter as captain. Player rows compare xBTLp with FPL xPts and show upcoming fixtures. Top-three picks by position are highlighted in green for xBTLp, blue for FPL xPts, and teal when both agree. Team icons are original shirt-shaped illustrations using club colors, without official crests or exact kit artwork.

## Discussion board

The Gameweek board supports posts, comments, upvotes and New/Top sorting. Anyone can browse; posting, commenting and voting require one of the prototype demo logins:

| Username | Password |
| --- | --- |
| `manager1` | `fpldemo1` |
| `manager2` | `fpldemo2` |

The demo identity provider and discussion repository are in memory. Posts and votes are shared by visitors using the same API process and reset when it restarts; sessions also expire when the API restarts. These credentials and sessions are for local demonstration only, not production authentication. There are no moderation tools yet. Identity and discussion persistence use separate interfaces, so production identity and persistent content adapters can replace the demo implementations independently.

The source is FPL's public, undocumented API, which can change without notice. The app only covers Premier League Fantasy assets and the current/upcoming Gameweek. It is an independent fan project and is not affiliated with or endorsed by the Premier League or Fantasy Premier League.

The interface uses an original FPL-inspired colour palette and illustrated shirt icons. The Premier League's terms reserve rights to its logos, marks and site content, so official branding and player photos are not copied without permission or a suitable licence.

## Tests and build

```sh
npm test
npm run build
```

## Architecture

- `domain` contains FPL-specific player and Gameweek types, recommendation and lineup models, forecast-accuracy calculations, and repository contracts.
- `application` coordinates data retrieval and model scoring.
- `infrastructure` maps FPL API responses and implements the Gameweek, discussion-board, and identity API clients.
- `server` proxies public FPL data and exposes in-memory discussion, demo identity, and forecast-history adapters.
- `presentation` contains the responsive Gameweek picker, formation view, and discussion board.
- `composition` wires the application together.
